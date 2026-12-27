import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioSource, micProblem, reduceToBands, reduceToZones } from './audio-source';

describe('reduceToBands', () => {
	it('returns an empty array for a non-positive ring count', () => {
		const freq = new Uint8Array(1024).fill(128);
		expect(reduceToBands(freq, 0, 20, 20000, 48000, 2048, 1)).toEqual([]);
	});

	it('returns one value per ring, all within 0..1', () => {
		const freq = new Uint8Array(1024).fill(128);
		const bands = reduceToBands(freq, 4, 20, 20000, 48000, 2048, 1);

		expect(bands).toHaveLength(4);
		for (const value of bands) {
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThanOrEqual(1);
		}
		// 128/255 ≈ 0.502 with gain 1
		expect(bands[0]).toBeCloseTo(128 / 255, 2);
	});

	it('clamps at 1 when inputGain pushes a band over', () => {
		const freq = new Uint8Array(1024).fill(128);
		const bands = reduceToBands(freq, 2, 20, 20000, 48000, 2048, 4);
		expect(bands[0]).toBe(1);
	});

	it('puts energy in the matching log band (high bins → high band)', () => {
		const freq = new Uint8Array(1024).fill(0);
		for (let i = 800; i < 1024; i += 1) freq[i] = 200; // high-frequency bins
		const bands = reduceToBands(freq, 4, 20, 20000, 48000, 2048, 1);
		expect(bands[3]).toBeGreaterThan(bands[0]);
		expect(bands[0]).toBe(0);
	});
});

const config = {
	smoothing: 0.5,
	minHz: 20,
	maxHz: 20000,
	waveCrests: 3,
	waveAmplitudeGain: 0.3,
	wavePhaseSpeed: 2.2,
	inputGain: 1
};

class MockAnalyser {
	fftSize = 2048;
	smoothingTimeConstant = 0;
	frequencyBinCount = 1024;
	connect = vi.fn();
	disconnect = vi.fn();
	getByteFrequencyData(arr: Uint8Array) {
		arr.fill(100);
	}
	getByteTimeDomainData(arr: Uint8Array) {
		arr.fill(192); // deviation 64 from the 128 silence centre → level 0.5
	}
}

class MockSourceNode {
	connect = vi.fn();
	disconnect = vi.fn();
}

class MockAudioContext {
	sampleRate = 48000;
	destination = {};
	state = 'suspended';
	analyser = new MockAnalyser();
	resume = vi.fn(async () => {
		this.state = 'running';
	});
	createAnalyser = vi.fn(() => this.analyser);
	createMediaStreamSource = vi.fn(() => new MockSourceNode());
	createMediaElementSource = vi.fn(() => new MockSourceNode());
	decodeAudioData = vi.fn(async (_buf: ArrayBuffer) => {
		const fakeData = new Float32Array(2400);
		for (let i = 0; i < fakeData.length; i++) fakeData[i] = i % 2 === 0 ? 0.5 : -0.3;
		return {
			duration: 5.0,
			length: 2400,
			numberOfChannels: 1,
			sampleRate: 48000,
			getChannelData: () => fakeData
		} as unknown as AudioBuffer;
	});
}

describe('createAudioSource', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('returns [] before any source is started', () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.readBars()).toEqual([]);
	});

	it('createRecordingStream returns null when no audio context exists yet', () => {
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.createRecordingStream()).toBeNull();
	});

	it('reads ringCount values in 0..1 once the mic source is active', async () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal('navigator', {
			mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] })) }
		});

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('mic');

		const bars = source.readBars();
		expect(bars).toHaveLength(4);
		for (const value of bars) {
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThanOrEqual(1);
		}
	});

	it('returns 0 input level before any source is started, peak once active', async () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal('navigator', {
			mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] })) }
		});

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.readLevel()).toBe(0); // off → dead meter

		await source.setMode('mic');
		// Mock waveform sits at 192: |192-128|/128 = 0.5.
		expect(source.readLevel()).toBeCloseTo(0.5, 6);
	});

	it('does not crash when microphone permission is denied', async () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal('navigator', {
			mediaDevices: { getUserMedia: vi.fn(async () => Promise.reject(new Error('denied'))) }
		});

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await expect(source.setMode('mic')).rejects.toThrow();
		expect(source.readBars()).toEqual([]); // soft degradation
	});

	it('does not leave the analyser routed to destination after File → Mic (no feedback)', async () => {
		const contexts: MockAudioContext[] = [];
		// A function constructor that records each instance. Returning an object from
		// a constructor makes `new` yield that object — avoids aliasing `this`.
		function RecordingContext() {
			const ctx = new MockAudioContext();
			contexts.push(ctx);
			return ctx;
		}
		vi.stubGlobal('AudioContext', RecordingContext);
		vi.stubGlobal('navigator', {
			mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] })) }
		});
		vi.stubGlobal(
			'Audio',
			class {
				src = '';
				play = vi.fn();
				pause = vi.fn();
			}
		);

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });

		await source.setMode('file');
		const ctx = contexts[0];
		const analyser = ctx.analyser;
		// File mode connects the analyser to destination so the file is audible.
		expect(analyser.connect).toHaveBeenCalledWith(ctx.destination);

		await source.setMode('mic');
		// Switching to mic must tear that link down and must NOT reconnect the
		// analyser to destination — otherwise the live mic feeds back to the speakers.
		expect(analyser.disconnect).toHaveBeenCalled();
		expect(analyser.connect).toHaveBeenCalledTimes(1); // only the earlier file connection
	});
});

describe('loadFile — waveform decoding', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	function stubFileMode() {
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal(
			'Audio',
			class {
				src = '';
				currentTime = 0;
				duration = 10;
				play = vi.fn();
				pause = vi.fn();
			}
		);
		vi.stubGlobal('URL', {
			createObjectURL: vi.fn(() => 'blob:fake'),
			revokeObjectURL: vi.fn()
		});
	}

	it('returns empty state before any file is loaded', () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.getPeaks()).toEqual([]);
		expect(source.getDuration()).toBe(0);
		expect(source.getFileName()).toBeNull();
	});

	it('decodes file and returns 800 peaks after loadFile', async () => {
		stubFileMode();
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('file');
		await source.loadFile(new File([new Uint8Array(100)], 'bettona.mp3', { type: 'audio/mpeg' }));

		const peaks = source.getPeaks();
		expect(peaks).toHaveLength(800);
		for (const p of peaks) {
			expect(p.min).toBeLessThanOrEqual(p.max);
			expect(p.min).toBeGreaterThanOrEqual(-1);
			expect(p.max).toBeLessThanOrEqual(1);
		}
		expect(source.getDuration()).toBe(5.0);
		expect(source.getFileName()).toBe('bettona.mp3');
	});

	it('throws on decodeAudioData failure and clears waveform state', async () => {
		vi.stubGlobal(
			'AudioContext',
			class extends MockAudioContext {
				override decodeAudioData = vi.fn(async () => Promise.reject(new Error('decode error')));
			}
		);
		vi.stubGlobal(
			'Audio',
			class {
				src = '';
				play = vi.fn();
				pause = vi.fn();
			}
		);
		vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:fake'), revokeObjectURL: vi.fn() });

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('file');
		await expect(source.loadFile(new File([new Uint8Array(100)], 'bad.mp3'))).rejects.toThrow(
			'decode error'
		);

		expect(source.getPeaks()).toEqual([]);
		expect(source.getDuration()).toBe(0);
		expect(source.getFileName()).toBeNull();
	});

	it('clearFile resets all waveform state', async () => {
		stubFileMode();
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('file');
		await source.loadFile(new File([new Uint8Array(100)], 'test.mp3'));
		expect(source.getPeaks()).toHaveLength(800);

		source.clearFile();
		expect(source.getPeaks()).toEqual([]);
		expect(source.getDuration()).toBe(0);
		expect(source.getFileName()).toBeNull();
	});
});

describe('setRegion edge cases', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('setRegion swaps start and end when start > end', async () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal(
			'Audio',
			class {
				src = '';
				play = vi.fn();
				pause = vi.fn();
			}
		);
		vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:fake'), revokeObjectURL: vi.fn() });

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('file');
		await source.loadFile(new File([new Uint8Array(100)], 't.mp3'));

		source.setRegion(4.0, 1.0); // inverted
		const r = source.getRegion();
		expect(r.start).toBeLessThanOrEqual(r.end);
		expect(r.start).toBeCloseTo(1.0);
		expect(r.end).toBeCloseTo(4.0);
	});
});

describe('seek and getCurrentTime', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('getCurrentTime returns 0 when no audio element exists', () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.getCurrentTime()).toBe(0);
	});

	it('seek clamps to [0, duration] and writes audioEl.currentTime', async () => {
		let ct = 0;
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal(
			'Audio',
			class {
				src = '';
				get currentTime() {
					return ct;
				}
				set currentTime(v: number) {
					ct = v;
				}
				duration = 10;
				play = vi.fn();
				pause = vi.fn();
			}
		);
		vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:fake'), revokeObjectURL: vi.fn() });

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('file');
		await source.loadFile(new File([new Uint8Array(100)], 't.mp3'));

		source.seek(2.5);
		expect(source.getCurrentTime()).toBeCloseTo(2.5);

		source.seek(-1);
		expect(source.getCurrentTime()).toBe(0);

		source.seek(999); // past decoded duration of 5.0
		expect(source.getCurrentTime()).toBe(5.0);
	});
});

describe('region and loop', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('getRegion returns {start:0,end:0} by default', () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.getRegion()).toEqual({ start: 0, end: 0 });
	});

	it('isLoopRegion defaults false and toggles', () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		expect(source.isLoopRegion()).toBe(false);
		source.setLoopRegion(true);
		expect(source.isLoopRegion()).toBe(true);
		source.setLoopRegion(false);
		expect(source.isLoopRegion()).toBe(false);
	});

	it('setRegion clamps to [0, duration]', async () => {
		vi.stubGlobal('AudioContext', MockAudioContext);
		vi.stubGlobal(
			'Audio',
			class {
				src = '';
				play = vi.fn();
				pause = vi.fn();
			}
		);
		vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:fake'), revokeObjectURL: vi.fn() });

		const source = createAudioSource({ getRingCount: () => 4, getConfig: () => config });
		await source.setMode('file');
		await source.loadFile(new File([new Uint8Array(100)], 't.mp3')); // duration 5.0

		source.setRegion(1.0, 3.0);
		expect(source.getRegion()).toEqual({ start: 1.0, end: 3.0 });

		source.setRegion(-5, 999); // both clamped
		expect(source.getRegion()).toEqual({ start: 0, end: 5.0 });
	});
});

describe('reduceToZones', () => {
	it('returns zero bass/mid/treble when all bins are 0', () => {
		const freq = new Uint8Array(1024).fill(0);
		const zones = reduceToZones(freq, 48000, 2048, 1);
		expect(zones.bass).toBe(0);
		expect(zones.mid).toBe(0);
		expect(zones.treble).toBe(0);
	});

	it('returns values in 0..1 for uniform signal', () => {
		const freq = new Uint8Array(1024).fill(128);
		const zones = reduceToZones(freq, 48000, 2048, 1);
		expect(zones.bass).toBeGreaterThanOrEqual(0);
		expect(zones.bass).toBeLessThanOrEqual(1);
		expect(zones.mid).toBeGreaterThanOrEqual(0);
		expect(zones.mid).toBeLessThanOrEqual(1);
		expect(zones.treble).toBeGreaterThanOrEqual(0);
		expect(zones.treble).toBeLessThanOrEqual(1);
	});

	it('clamps to 1 when inputGain pushes over', () => {
		const freq = new Uint8Array(1024).fill(255);
		const zones = reduceToZones(freq, 48000, 2048, 4);
		expect(zones.bass).toBe(1);
		expect(zones.mid).toBe(1);
		expect(zones.treble).toBe(1);
	});

	it('puts energy in bass when only low bins are lit', () => {
		// Bass: ~20-300 Hz. At 48000/2048 ≈ 23.4 Hz/bin, bass spans bins 1..12.
		const freq = new Uint8Array(1024).fill(0);
		for (let i = 0; i < 13; i++) freq[i] = 200;
		const zones = reduceToZones(freq, 48000, 2048, 1);
		expect(zones.bass).toBeGreaterThan(0);
		expect(zones.treble).toBe(0);
	});
});

class MockAudio {
	src = '';
	currentTime = 0;
	paused = true;
	ended = false;
	play = vi.fn(async () => {
		this.paused = false;
		this.ended = false;
	});
	pause = vi.fn(() => {
		this.paused = true;
	});
}

function mockTrack() {
	return { stop: vi.fn(), onended: null as (() => void) | null };
}

describe('one source that survives Stop, a refusal and a broken file', () => {
	let ctx: MockAudioContext;
	let el: MockAudio;
	let fileNode: MockSourceNode;
	let track: ReturnType<typeof mockTrack>;
	let stream: MediaStream;
	let seconds: number;
	const getUserMedia = vi.fn<() => Promise<MediaStream>>();
	const onMicEnded = vi.fn();

	const streamOf = (t: ReturnType<typeof mockTrack>) =>
		({ getTracks: () => [t] }) as unknown as MediaStream;
	const song = (name = 'brano.mp3') => new File([new Uint8Array(100)], name);
	const make = () =>
		createAudioSource({ getRingCount: () => 4, getConfig: () => config, onMicEnded });

	async function withSong(duration: number) {
		seconds = duration;
		const source = make();
		await source.loadFile(song());
		return source;
	}

	beforeEach(() => {
		ctx = new MockAudioContext();
		el = new MockAudio();
		fileNode = new MockSourceNode();
		track = mockTrack();
		stream = streamOf(track);
		seconds = 5;
		ctx.createMediaElementSource = vi.fn(() => fileNode);
		ctx.decodeAudioData = vi.fn(
			async () =>
				({
					duration: seconds,
					getChannelData: () => new Float32Array(2400)
				}) as unknown as AudioBuffer
		);
		getUserMedia.mockReset().mockImplementation(async () => stream);
		onMicEnded.mockReset();
		// A constructor that returns an object makes `new` yield that object.
		vi.stubGlobal('AudioContext', function () {
			return ctx;
		});
		vi.stubGlobal('Audio', function () {
			return el;
		});
		vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
		let made = 0;
		vi.stubGlobal('URL', {
			createObjectURL: vi.fn(() => `blob:${++made}`),
			revokeObjectURL: vi.fn()
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('File → Demo → File keeps the same element node', async () => {
		const source = await withSong(5);
		await source.setMode('file');
		await source.setMode('off');
		await source.setMode('file');
		expect(ctx.createMediaElementSource).toHaveBeenCalledOnce();
		expect(fileNode.connect).toHaveBeenCalledTimes(2);
	});

	it('Stop keeps the microphone open', async () => {
		const source = make();
		await source.setMode('mic');
		source.stop();
		expect(track.stop).not.toHaveBeenCalled();
		expect(source.readBars()).toHaveLength(4);
	});

	it('Stop keeps the song connected and audible', async () => {
		const source = await withSong(5);
		await source.setMode('file');
		source.stop();
		expect(fileNode.disconnect).not.toHaveBeenCalled();
		expect(ctx.analyser.disconnect).not.toHaveBeenCalledWith(ctx.destination);
		expect(source.readBars()).toHaveLength(4);
	});

	it('a refused microphone leaves the source in use connected', async () => {
		const source = await withSong(5);
		await source.setMode('file');
		ctx.analyser.disconnect.mockClear();
		getUserMedia.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'));
		await expect(source.setMode('mic')).rejects.toThrow();
		expect(fileNode.disconnect).not.toHaveBeenCalled();
		expect(ctx.analyser.disconnect).not.toHaveBeenCalled();
		expect(source.readBars()).toHaveLength(4);
	});

	it('a microphone the audio graph rejects is closed, and the source in use stays', async () => {
		const source = await withSong(5);
		await source.setMode('file');
		ctx.createMediaStreamSource.mockImplementationOnce(() => {
			throw new DOMException('sample rate', 'NotSupportedError');
		});
		await expect(source.setMode('mic')).rejects.toThrow();
		expect(track.stop).toHaveBeenCalledOnce();
		expect(fileNode.disconnect).not.toHaveBeenCalled();
	});

	it('a late permission does not replace a later choice', async () => {
		const answer = Promise.withResolvers<MediaStream>();
		getUserMedia.mockReturnValueOnce(answer.promise);
		const source = make();
		const mic = source.setMode('mic');
		await source.setMode('off');
		answer.resolve(stream);
		expect(await mic).toBe(false);
		expect(track.stop).toHaveBeenCalledOnce();
		expect(source.readBars()).toEqual([]);
	});

	it('choosing the source in use again drops the open request, and reconnects nothing', async () => {
		const source = await withSong(5);
		await source.setMode('file');
		const answer = Promise.withResolvers<MediaStream>();
		getUserMedia.mockReturnValueOnce(answer.promise);
		const mic = source.setMode('mic');
		expect(await source.setMode('file')).toBe(true);
		answer.resolve(stream);
		expect(await mic).toBe(false);
		expect(track.stop).toHaveBeenCalledOnce();
		expect(fileNode.disconnect).not.toHaveBeenCalled();

		track.stop.mockClear();
		await source.setMode('mic');
		getUserMedia.mockClear();
		expect(await source.setMode('mic')).toBe(true);
		expect(getUserMedia).not.toHaveBeenCalled();
		expect(track.stop).not.toHaveBeenCalled();
	});

	it('a late refusal does not disturb a later choice', async () => {
		const answer = Promise.withResolvers<MediaStream>();
		getUserMedia.mockReturnValueOnce(answer.promise);
		const source = make();
		const mic = source.setMode('mic');
		expect(await source.setMode('off')).toBe(true);
		answer.reject(new DOMException('no', 'NotAllowedError'));
		expect(await mic).toBe(false);
	});

	it('choosing a source does not wait for a context that needs a click', async () => {
		ctx.resume = vi.fn(() => new Promise<void>(() => {}));
		const source = make();
		expect(await source.setMode('mic')).toBe(true);
		expect(await source.setMode('file')).toBe(true);
	});

	it('says when the microphone goes away', async () => {
		const source = make();
		await source.setMode('mic');
		track.onended?.();
		expect(onMicEnded).toHaveBeenCalledOnce();
		expect(source.readBars()).toEqual([]);
	});

	it('closing the microphone ourselves is not going away', async () => {
		const source = make();
		await source.setMode('mic');
		await source.setMode('off');
		expect(track.stop).toHaveBeenCalledOnce();
		track.onended?.();
		expect(onMicEnded).not.toHaveBeenCalled();
	});

	it('a file that does not decode leaves the song in use', async () => {
		const source = await withSong(5);
		source.setRegion(1, 3);
		const peaks = source.getPeaks();
		ctx.decodeAudioData.mockRejectedValueOnce(new Error('decode error'));
		await expect(source.loadFile(song('rotto.mp3'))).rejects.toThrow('decode error');
		expect(source.getFileName()).toBe('brano.mp3');
		expect(source.getDuration()).toBe(5);
		expect(source.getPeaks()).toBe(peaks);
		expect(source.getRegion()).toEqual({ start: 1, end: 3 });
		expect(el.src).toBe('blob:1');
		expect(URL.revokeObjectURL).not.toHaveBeenCalled();
	});

	it('a slow file does not replace one chosen after it, nor come back after Remove', async () => {
		const source = await withSong(5);
		const slow = Promise.withResolvers<AudioBuffer>();
		ctx.decodeAudioData.mockReturnValueOnce(slow.promise);
		const first = source.loadFile(song('lento.mp3'));
		await source.loadFile(song('rapido.mp3'));
		slow.resolve({ duration: 9, getChannelData: () => new Float32Array(10) } as never);
		await first;
		expect(source.getFileName()).toBe('rapido.mp3');
		expect(source.getDuration()).toBe(5);

		const late = Promise.withResolvers<AudioBuffer>();
		ctx.decodeAudioData.mockReturnValueOnce(late.promise);
		const removed = source.loadFile(song('tardi.mp3'));
		source.clearFile();
		late.resolve({ duration: 9, getChannelData: () => new Float32Array(10) } as never);
		await removed;
		expect(source.getFileName()).toBeNull();
		expect(source.getDuration()).toBe(0);
	});

	it('a new song has its whole length as region', async () => {
		const source = await withSong(5);
		expect(source.getRegion()).toEqual({ start: 0, end: 5 });
		expect(source.isLoopRegion()).toBe(false);

		source.setRegion(1, 3);
		source.setLoopRegion(true);
		seconds = 8;
		await source.loadFile(song('altro.mp3'));
		expect(source.getRegion()).toEqual({ start: 0, end: 8 });
		expect(source.isLoopRegion()).toBe(false);
	});

	it('a song that was playing goes on with the new one', async () => {
		const source = await withSong(5);
		await source.play();
		el.play.mockClear();
		await source.loadFile(song('altro.mp3'));
		await vi.waitFor(() => expect(el.play).toHaveBeenCalledOnce());

		source.pause();
		el.play.mockClear();
		await source.loadFile(song('terzo.mp3'));
		await Promise.resolve();
		expect(el.play).not.toHaveBeenCalled();
	});

	it('play without a song does nothing', async () => {
		const source = make();
		await source.setMode('file');
		await source.play();
		expect(el.play).not.toHaveBeenCalled();
	});

	it('plays only the region', async () => {
		const source = await withSong(5);
		source.setRegion(1, 3);
		el.currentTime = 0;
		await source.play();
		expect(el.currentTime).toBe(1);

		el.currentTime = 2.9;
		source.keepInRegion();
		expect(el.paused).toBe(false);

		el.currentTime = 3;
		source.keepInRegion();
		expect(el.paused).toBe(true);
		expect(source.hasEnded()).toBe(true);

		await source.play();
		expect(el.currentTime).toBe(1);
		expect(el.paused).toBe(false);
		expect(source.hasEnded()).toBe(false);

		source.setLoopRegion(true);
		el.currentTime = 3;
		source.keepInRegion();
		expect(el.currentTime).toBe(1);
		expect(el.paused).toBe(false);
		expect(source.hasEnded()).toBe(false);

		source.seek(4);
		expect(el.currentTime).toBe(3);
		source.seek(0);
		expect(el.currentTime).toBe(1);

		el.currentTime = 2;
		source.stop();
		expect(el.paused).toBe(true);
		expect(el.currentTime).toBe(1);
	});

	it('Pausa, then Play, goes on from the same point', async () => {
		const source = await withSong(5);
		await source.play();
		el.currentTime = 2;
		source.pause();
		await source.play();
		expect(el.currentTime).toBe(2);
	});

	it('a song at its own end counts as the end of the region', async () => {
		const source = await withSong(5);
		await source.play();
		el.currentTime = 4.99;
		el.ended = true;
		el.paused = true;
		source.keepInRegion();
		expect(source.hasEnded()).toBe(true);

		await source.play();
		source.setLoopRegion(true);
		el.currentTime = 4.99;
		el.ended = true;
		el.paused = true;
		source.keepInRegion();
		expect(el.currentTime).toBe(0);
		await vi.waitFor(() => expect(el.paused).toBe(false));
	});

	it('a paused song is not started by the region', async () => {
		const source = await withSong(5);
		await source.play();
		source.setLoopRegion(true);
		source.pause();
		el.currentTime = 5;
		el.play.mockClear();
		source.keepInRegion();
		expect(el.currentTime).toBe(5);
		expect(el.play).not.toHaveBeenCalled();
	});

	it('stop, seek and a new song forget the end', async () => {
		const source = await withSong(5);
		const end = async () => {
			await source.play();
			el.currentTime = 5;
			source.keepInRegion();
			expect(source.hasEnded()).toBe(true);
		};
		await end();
		source.stop();
		expect(source.hasEnded()).toBe(false);
		await end();
		source.seek(2);
		expect(source.hasEnded()).toBe(false);
		await end();
		await source.loadFile(song('altro.mp3'));
		expect(source.hasEnded()).toBe(false);
	});

	it('moving back a song that ended during playback plays it again', async () => {
		const source = await withSong(5);
		await source.play();
		el.currentTime = 5;
		source.keepInRegion();
		source.seek(2);
		await vi.waitFor(() => expect(el.paused).toBe(false));
		expect(el.currentTime).toBe(2);
	});

	it('the playhead follows the region: resting at its start, or left before it', async () => {
		const source = await withSong(5);
		source.setRegion(1, 3);
		expect(el.currentTime).toBe(1);
		source.setRegion(0.5, 3);
		expect(el.currentTime).toBe(0.5);
		el.currentTime = 2;
		source.setRegion(1, 3);
		expect(el.currentTime).toBe(2);
		source.setRegion(2.5, 3);
		expect(el.currentTime).toBe(2.5);
	});

	it('a region is never empty', async () => {
		const source = await withSong(5);
		source.setRegion(2, 2);
		expect(source.getRegion()).toEqual({ start: 2, end: 2.1 });
		source.setRegion(5, 5);
		expect(source.getRegion()).toEqual({ start: 4.9, end: 5 });
	});

	it('an interrupted play is not an error', async () => {
		const source = await withSong(5);
		el.play.mockRejectedValueOnce(new DOMException('pause', 'AbortError'));
		await expect(source.play()).resolves.toBeUndefined();
		// The browser asks for a click first.
		el.play.mockRejectedValueOnce(new DOMException('click', 'NotAllowedError'));
		await expect(source.play()).resolves.toBeUndefined();
		el.play.mockRejectedValueOnce(new DOMException('format', 'NotSupportedError'));
		await expect(source.play()).rejects.toThrow('format');
	});

	it('Pausa right after Play leaves the song silent', async () => {
		const source = await withSong(5);
		const resumed = Promise.withResolvers<void>();
		ctx.resume = vi.fn(() => resumed.promise);
		const playing = source.play();
		source.pause();
		resumed.resolve();
		await playing;
		expect(el.play).not.toHaveBeenCalled();
	});
});

describe('micProblem', () => {
	it.each([
		['NotAllowedError', 'denied'],
		['SecurityError', 'denied'],
		['NotFoundError', 'missing'],
		['OverconstrainedError', 'missing'],
		['NotReadableError', 'failed']
	])('%s → %s', (name, problem) => {
		expect(micProblem(new DOMException('x', name))).toBe(problem);
	});

	it('anything else is a microphone that does not start', () => {
		expect(micProblem(new Error('x'))).toBe('failed');
		expect(micProblem(undefined)).toBe('failed');
	});
});
