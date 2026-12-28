import type { AudioBarsConfig } from './types';

function clamp01(value: number): number {
	return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

export type WaveformPeak = { min: number; max: number };

const PEAK_BUCKETS = 800;

function calculatePeaks(audioBuffer: AudioBuffer, bucketCount: number): WaveformPeak[] {
	const data = audioBuffer.getChannelData(0);
	const total = data.length;
	const peaks: WaveformPeak[] = [];
	for (let b = 0; b < bucketCount; b++) {
		const start = Math.floor((b / bucketCount) * total);
		const end = Math.floor(((b + 1) / bucketCount) * total);
		let min = Infinity;
		let max = -Infinity;
		for (let i = start; i < end; i++) {
			if (data[i] < min) min = data[i];
			if (data[i] > max) max = data[i];
		}
		peaks.push({ min: min === Infinity ? 0 : min, max: max === -Infinity ? 0 : max });
	}
	return peaks;
}

/**
 * Reduces a frequency-magnitude spectrum (analyser.getByteFrequencyData output) to
 * `ringCount` log-spaced bands between minHz and maxHz, each normalized to 0..1 and
 * scaled by inputGain. Log spacing reads voice/ambience better than linear. Pure —
 * no Web Audio references — so it is unit-testable on its own.
 */
export function reduceToBands(
	freq: Uint8Array,
	ringCount: number,
	minHz: number,
	maxHz: number,
	sampleRate: number,
	fftSize: number,
	inputGain: number
): number[] {
	if (ringCount <= 0) return [];

	const binHz = sampleRate / fftSize;
	const safeMin = Math.max(1, minHz);
	const safeMax = Math.max(safeMin + 1, maxHz);
	const ratio = safeMax / safeMin;

	const bands: number[] = [];
	for (let b = 0; b < ringCount; b += 1) {
		const loHz = safeMin * Math.pow(ratio, b / ringCount);
		const hiHz = safeMin * Math.pow(ratio, (b + 1) / ringCount);

		let loBin = Math.floor(loHz / binHz);
		let hiBin = Math.ceil(hiHz / binHz);
		loBin = Math.max(0, Math.min(loBin, freq.length - 1));
		hiBin = Math.max(loBin + 1, Math.min(hiBin, freq.length));

		let sum = 0;
		let count = 0;
		for (let i = loBin; i < hiBin; i += 1) {
			sum += freq[i];
			count += 1;
		}
		const avg = count > 0 ? sum / count : 0;
		bands.push(clamp01((avg / 255) * inputGain));
	}
	return bands;
}

/**
 * Reduces a frequency-magnitude spectrum to three perceptual bands (bass/mid/treble),
 * each normalized to 0..1 and scaled by inputGain. Fixed Hz splits: bass 20-300,
 * mid 300-2000, treble 2000-20000. Pure — no Web Audio references — unit-testable.
 */
export function reduceToZones(
	freq: Uint8Array,
	sampleRate: number,
	fftSize: number,
	inputGain: number
): { bass: number; mid: number; treble: number } {
	const binHz = sampleRate / fftSize;

	function bandAvg(loHz: number, hiHz: number): number {
		const loBin = Math.max(0, Math.floor(loHz / binHz));
		const hiBin = Math.min(freq.length, Math.ceil(hiHz / binHz));
		if (loBin >= hiBin) return 0;
		let sum = 0;
		for (let i = loBin; i < hiBin; i++) sum += freq[i];
		return clamp01((sum / (hiBin - loBin) / 255) * inputGain);
	}

	return {
		bass: bandAvg(20, 300),
		mid: bandAvg(300, 2000),
		treble: bandAvg(2000, 20000)
	};
}

export type AudioSourceMode = 'mic' | 'file' | 'off';

/** Why the microphone could not be opened: refused, not there, or not starting. */
export type MicProblem = 'denied' | 'missing' | 'failed';

function errorName(error: unknown): string {
	return error instanceof Error || error instanceof DOMException ? error.name : '';
}

export function micProblem(error: unknown): MicProblem {
	switch (errorName(error)) {
		case 'NotAllowedError':
		case 'SecurityError':
			return 'denied';
		case 'NotFoundError':
		case 'OverconstrainedError':
			return 'missing';
		default:
			return 'failed';
	}
}

export type AudioSource = {
	/**
	 * Connects a source. True when applied, false when a later call replaced it (a
	 * permission can be answered after the person chose something else). A microphone that
	 * cannot be opened throws, and the source in use stays connected.
	 */
	setMode(mode: AudioSourceMode): Promise<boolean>;
	/** Decodes, then swaps the song: if it throws, the song in use is untouched. */
	loadFile(file: File): Promise<void>;
	clearFile(): void;
	/** Plays the song, if there is one, inside its region. */
	play(): Promise<void>;
	pause(): void;
	/** Pauses and goes back to the region's start. The source stays connected. */
	stop(): void;
	/**
	 * For every frame of playback: at the region's end the song begins again (repeat on)
	 * or pauses and counts as ended.
	 */
	keepInRegion(): void;
	/** The song reached the end of its region, and was not moved or started since. */
	hasEnded(): boolean;
	readBars(): number[];
	/**
	 * Raw input level 0..1 (peak amplitude of the time-domain waveform). Independent
	 * of the band reduction, smoothing and inputGain that feed `readBars`, so a moving
	 * meter while the flower is still pinpoints the fault as mapping/gain, and a dead
	 * meter pinpoints the source/graph.
	 */
	readLevel(): number;
	readZones(): { bass: number; mid: number; treble: number };
	getPeaks(): WaveformPeak[];
	getDuration(): number;
	getFileName(): string | null;
	getCurrentTime(): number;
	seek(t: number): void;
	setRegion(start: number, end: number): void;
	getRegion(): { start: number; end: number };
	setLoopRegion(enabled: boolean): void;
	isLoopRegion(): boolean;
	/**
	 * Taps the live analyser into a fresh MediaStreamAudioDestinationNode and returns its
	 * stream, for muxing into a video export. Returns null when no audio graph exists yet
	 * (mode 'off', or before any source started). Call `dispose()` to unhook the tap.
	 */
	createRecordingStream(): { stream: MediaStream; dispose: () => void } | null;
};

type CreateAudioSourceDeps = {
	getRingCount: () => number;
	getConfig: () => AudioBarsConfig;
	/** The microphone went away by itself: unplugged, or its permission removed. */
	onMicEnded?: () => void;
};

/** The shortest region, in seconds: an empty one would end as soon as it starts. */
const MIN_REGION_SEC = 0.1;

/**
 * Owns one AudioContext + one AnalyserNode and feeds the same `readBars(): number[]`
 * contract as the dev fallback. The mic is never routed to `destination` (feedback);
 * the file IS routed to `destination` so it stays audible while tuning. The context is
 * created lazily and `resume()`d from a user gesture by the caller. Where the API is
 * missing or the permission is denied, `setMode` rejects and the caller tells the person;
 * with nothing connected, `readBars()` is `[]`.
 */
export function createAudioSource(deps: CreateAudioSourceDeps): AudioSource {
	let audioContext: AudioContext | null = null;
	let analyser: AnalyserNode | null = null;
	let buffer: Uint8Array<ArrayBuffer> | null = null;
	let timeBuffer: Uint8Array<ArrayBuffer> | null = null;

	let mode: AudioSourceMode = 'off';
	// The last source and the last song asked for: slower answers to older requests are dropped.
	let modeRequest = 0;
	let loadRequest = 0;
	let micStream: MediaStream | null = null;
	let micNode: MediaStreamAudioSourceNode | null = null;

	let audioEl: HTMLAudioElement | null = null;
	// The element's one node, for its whole life: the browser refuses to make a second one.
	let fileNode: MediaElementAudioSourceNode | null = null;
	let objectUrl: string | null = null;
	// Between play and pause, also when the song has ended meanwhile.
	let wantsPlay = false;
	let ended = false;

	let peaks: WaveformPeak[] = [];
	let fileDuration = 0;
	let fileName: string | null = null;
	let region = { start: 0, end: 0 };
	let loopRegion = false;

	function ensureContext(): AudioContext {
		if (!audioContext) {
			const Ctor = globalThis.AudioContext;
			if (!Ctor) throw new Error('Web Audio API is not available');
			audioContext = new Ctor();
			analyser = audioContext.createAnalyser();
			analyser.fftSize = 2048;
			buffer = new Uint8Array(analyser.frequencyBinCount);
			timeBuffer = new Uint8Array(analyser.fftSize);
		}
		return audioContext;
	}

	function detachSources(): void {
		micNode?.disconnect();
		micNode = null;
		for (const track of micStream?.getTracks() ?? []) {
			track.onended = null;
			track.stop();
		}
		micStream = null;
		if (mode === 'file') fileNode?.disconnect();
		// Tear down the analyser→destination link too. File mode connects it for
		// audibility; without this, a later mic source would be routed to the
		// speakers (feedback). The analyser still analyses its input with no output.
		analyser?.disconnect();
		mode = 'off';
	}

	async function openMic(ctx: AudioContext, request: number): Promise<boolean> {
		const mediaDevices = globalThis.navigator?.mediaDevices;
		if (!mediaDevices?.getUserMedia) throw new Error('getUserMedia is not available');

		let stream: MediaStream;
		try {
			stream = await mediaDevices.getUserMedia({ audio: true });
		} catch (e) {
			if (request !== modeRequest) return false;
			throw e;
		}
		const close = () => stream.getTracks().forEach((track) => track.stop());
		if (request !== modeRequest) {
			close();
			return false;
		}

		let node: MediaStreamAudioSourceNode;
		try {
			node = ctx.createMediaStreamSource(stream);
		} catch (e) {
			close();
			throw e;
		}

		detachSources();
		micStream = stream;
		micNode = node;
		micNode.connect(analyser as AnalyserNode); // NOT connected to destination
		for (const track of stream.getTracks()) {
			track.onended = () => {
				detachSources();
				deps.onMicEnded?.();
			};
		}
		mode = 'mic';
		return true;
	}

	async function setMode(next: AudioSourceMode): Promise<boolean> {
		const request = ++modeRequest;
		if (next === mode) return true; // in use already: only an open request is dropped
		if (next === 'off') {
			detachSources();
			return true;
		}

		const ctx = ensureContext();
		// Not awaited: before the first click on the page it does not settle. `play` waits.
		void ctx.resume();
		if (next === 'mic') return openMic(ctx, request);

		detachSources();
		if (!audioEl) audioEl = new Audio();
		if (!fileNode) fileNode = ctx.createMediaElementSource(audioEl);
		fileNode.connect(analyser as AnalyserNode);
		(analyser as AnalyserNode).connect(ctx.destination); // audible while tuning
		mode = 'file';
		return true;
	}

	async function loadFile(file: File): Promise<void> {
		const request = ++loadRequest;
		const ctx = ensureContext();
		const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
		if (request !== loadRequest) return;

		if (!audioEl) audioEl = new Audio();
		const previousUrl = objectUrl;
		objectUrl = URL.createObjectURL(file);
		audioEl.src = objectUrl;
		if (previousUrl) URL.revokeObjectURL(previousUrl);

		peaks = calculatePeaks(decoded, PEAK_BUCKETS);
		fileDuration = decoded.duration;
		fileName = file.name;
		region = { start: 0, end: fileDuration };
		loopRegion = false;
		ended = false;
		// A new `src` pauses the element.
		if (wantsPlay) play().catch(console.error);
	}

	function clearFile(): void {
		loadRequest += 1;
		wantsPlay = false;
		ended = false;
		if (objectUrl) {
			URL.revokeObjectURL(objectUrl);
			objectUrl = null;
		}
		if (audioEl) {
			audioEl.pause();
			audioEl.src = '';
		}
		peaks = [];
		fileDuration = 0;
		fileName = null;
		region = { start: 0, end: 0 };
		loopRegion = false;
	}

	function getPeaks(): WaveformPeak[] {
		return peaks;
	}

	function getDuration(): number {
		return fileDuration;
	}

	function getFileName(): string | null {
		return fileName;
	}

	function getCurrentTime(): number {
		return audioEl?.currentTime ?? 0;
	}

	function seek(t: number): void {
		if (!audioEl || fileName === null) return;
		audioEl.currentTime = Math.max(region.start, Math.min(t, region.end));
		if (!ended) return;
		ended = false;
		// Still in playback: moved back from its end, the song goes on.
		if (wantsPlay) play().catch(console.error);
	}

	function setRegion(start: number, end: number): void {
		const clamp = (t: number) => Math.max(0, Math.min(t, fileDuration));
		const from = clamp(Math.min(start, end));
		const to = Math.max(clamp(Math.max(start, end)), clamp(from + MIN_REGION_SEC));
		const restingUntil = region.start + 0.001; // the element rounds its time
		region = { start: Math.min(from, Math.max(0, to - MIN_REGION_SEC)), end: to };

		// Play begins at the region's start: a song resting there moves with it, and one left
		// before it is brought in.
		if (!audioEl) return;
		if (audioEl.currentTime <= restingUntil || audioEl.currentTime < region.start) {
			audioEl.currentTime = region.start;
		}
	}

	function getRegion(): { start: number; end: number } {
		return { ...region };
	}

	function setLoopRegion(enabled: boolean): void {
		loopRegion = enabled;
	}

	function isLoopRegion(): boolean {
		return loopRegion;
	}

	async function play(): Promise<void> {
		if (!audioEl || fileName === null) return;
		wantsPlay = true;
		const { currentTime } = audioEl;
		if (ended || currentTime < region.start || currentTime >= region.end) {
			audioEl.currentTime = region.start;
		}
		ended = false;
		if (audioContext) await audioContext.resume();
		if (!wantsPlay) return; // paused, or removed, while the context was starting
		try {
			await audioEl.play();
		} catch (e) {
			// Interrupted by a pause or by a new song, or the browser wants a click first.
			if (!['AbortError', 'NotAllowedError'].includes(errorName(e))) throw e;
		}
	}

	function pause(): void {
		wantsPlay = false;
		audioEl?.pause();
	}

	function stop(): void {
		pause();
		ended = false;
		if (audioEl) audioEl.currentTime = region.start;
	}

	function keepInRegion(): void {
		if (!audioEl || !wantsPlay) return;
		if (!ended && !audioEl.ended && audioEl.currentTime < region.end) return;
		if (loopRegion) {
			ended = false;
			audioEl.currentTime = region.start;
			if (audioEl.paused) play().catch(console.error);
		} else if (!ended) {
			ended = true;
			audioEl.pause();
		}
	}

	function hasEnded(): boolean {
		return ended;
	}

	function readBars(): number[] {
		if (mode === 'off' || !analyser || !buffer || !audioContext) return [];

		const cfg = deps.getConfig();
		analyser.smoothingTimeConstant = cfg.smoothing;
		analyser.getByteFrequencyData(buffer);
		return reduceToBands(
			buffer,
			deps.getRingCount(),
			cfg.minHz,
			cfg.maxHz,
			audioContext.sampleRate,
			analyser.fftSize,
			cfg.inputGain
		);
	}

	function readLevel(): number {
		if (mode === 'off' || !analyser || !timeBuffer) return 0;
		analyser.getByteTimeDomainData(timeBuffer);
		// Time-domain bytes centre on 128 (silence); peak deviation / 128 → 0..1.
		let peak = 0;
		for (let i = 0; i < timeBuffer.length; i += 1) {
			const dev = Math.abs(timeBuffer[i] - 128);
			if (dev > peak) peak = dev;
		}
		return clamp01(peak / 128);
	}

	function readZones(): { bass: number; mid: number; treble: number } {
		if (mode === 'off' || !analyser || !buffer || !audioContext) {
			return { bass: 0, mid: 0, treble: 0 };
		}
		const cfg = deps.getConfig();
		analyser.smoothingTimeConstant = cfg.smoothing;
		analyser.getByteFrequencyData(buffer);
		return reduceToZones(buffer, audioContext.sampleRate, analyser.fftSize, cfg.inputGain);
	}

	function createRecordingStream(): { stream: MediaStream; dispose: () => void } | null {
		if (!audioContext || !analyser) return null;
		const dest = audioContext.createMediaStreamDestination();
		analyser.connect(dest);
		return {
			stream: dest.stream,
			dispose: () => {
				try {
					analyser?.disconnect(dest);
				} catch {
					// Already off: the source went away, or changed, meanwhile.
				}
			}
		};
	}

	return {
		setMode,
		loadFile,
		clearFile,
		play,
		pause,
		stop,
		keepInRegion,
		hasEnded,
		readBars,
		readLevel,
		readZones,
		getPeaks,
		getDuration,
		getFileName,
		getCurrentTime,
		seek,
		setRegion,
		getRegion,
		setLoopRegion,
		isLoopRegion,
		createRecordingStream
	};
}
