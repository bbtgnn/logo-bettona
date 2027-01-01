import { untrack } from 'svelte';
import {
	composition,
	removeRingMorphTarget,
	removeRingFromComposition,
	setRingMorphT,
	setRingWave,
	setRingZoneDrive,
	updateRing
} from './composition';
import { createAudioBarsDriver } from './animation-drivers/audio-bars-driver';
import { createAudioZonesDriver } from './animation-drivers/audio-zones-driver';
import { createDataSeriesDriver } from './animation-drivers/data-series-driver';
import { createAnimationRuntime } from './animation-drivers/runtime';
import { createFallbackBars } from './animation-drivers/fallback-bars';
import { createAudioSource, micProblem, type MicProblem } from './animation-drivers/audio-source';
import { demoZones } from './animation-drivers/demo-zones';
import type {
	AnimationDriverType,
	AudioBarsConfig,
	DataSeriesConfig
} from './animation-drivers/types';
import type { VideoFormat } from '$lib/export/video-recorder';
import type { AudioZonesConfig, ZoneIntensity } from '$lib/types';
import { createArrivalCurve, setRingCurve, type RingCurveError } from './curve-links';
import { restoreCitedCurves } from './curve-recovery.svelte';
import { keyframes } from './keyframes.svelte';
import { kaleidoscope } from './kaleidoscope.svelte';
import { KALEIDO_PARAMS } from './kaleidoscope-params';
import { layout } from './layout.svelte';
import {
	asLoaded,
	createPersisted,
	flushPersistedWrites,
	holdWritesWhile
} from './persisted.svelte';
import { ringLabel } from './ring-label';
import { suspendHistoryWhile, withoutHistory } from './history.svelte';
import {
	DEFAULT_ANIMATION_STATE,
	historyAnimationState,
	normalizeAnimationState,
	MAX_DURATION_SEC,
	sanitizeDurationSec,
	sanitizeFps,
	serializeAnimationState
} from './animation-persistence';
import {
	buildAudioBarsParams,
	buildAudioZonesParams,
	buildRingWaveParams,
	buildRingMorphParams,
	PARAM_GROUPS,
	type AnimatableParam,
	type ParamGroup
} from './animatable-params';
import { m } from '$lib/paraglide/messages';

export type AnimationLayer = 'morph' | 'audioBars' | 'audioZones' | 'dataSeries';
export type AnimationLayers = Record<AnimationLayer, boolean>;

// What each layer IS — the single source for the behaviours that used to be scattered
// string special-cases across setLayerEnabled / syncActiveDrivers:
//  - 'driver' → registers + activates a runtime driver (today: the effects that follow the audio)
//  - 'drawn'  → not a driver; its flag only decides what is drawn (see morphStatus)
//  - 'inert'  → placeholder, never runs (dataSeries — the UI shows it as unavailable)
export type LayerKind = 'driver' | 'drawn' | 'inert';

const LAYER_KIND: Record<AnimationLayer, LayerKind> = {
	morph: 'drawn',
	audioBars: 'driver',
	audioZones: 'driver',
	dataSeries: 'inert'
};

const ALL_LAYERS = Object.keys(LAYER_KIND) as AnimationLayer[];
// Driver layers are the only ones the runtime activates. The cast is sound: a
// 'driver'-kind layer is by construction a runtime AnimationDriverType.
const DRIVER_LAYERS = ALL_LAYERS.filter((l) => LAYER_KIND[l] === 'driver') as AnimationDriverType[];

// Narrowing predicate: a 'driver'-kind layer is a runtime AnimationDriverType, so
// guarding on this lets `runtime.setActive(layer, …)` type-check without a cast.
function isDriverLayer(layer: AnimationLayer): layer is AnimationDriverType {
	return LAYER_KIND[layer] === 'driver';
}

export type AnimationState = {
	layers: AnimationLayers;
	/** The morph is drawn also while an audio effect is on, instead of being held back. */
	combineMorph: boolean;
	isPlaying: boolean;
	isPaused: boolean;
	progress: number;
	audioBars: AudioBarsConfig;
	audioZones: AudioZonesConfig;
	audioSource: 'demo' | 'mic' | 'file';
	/** The song's name, saved: after a reload the page asks for that file again. */
	audioFileName: string | null;
	/** The source works: the microphone is open, or a song is loaded. Always for Demo. */
	audioReady: boolean;
	dataSeries: DataSeriesConfig;
	durationSec: number;
	fps: number;
	loop: boolean;
	alternate: boolean;
	/** The one asked for: a browser may not record it (see `chosenVideoFormat`). */
	videoFormat: VideoFormat;
	elapsedMs: number;
};

// Saved between visits (see animation-persistence.ts for what is kept). Not synced
// across tabs: playback and the audio source belong to each tab, and a remote write
// would switch the source without going through setAudioSource. Undo leaves the audio
// source alone (historyAnimationState).
export const animationState = createPersisted<AnimationState>({
	key: 'bettona-animation',
	version: 1,
	initial: DEFAULT_ANIMATION_STATE,
	normalize: normalizeAnimationState,
	serialize: serializeAnimationState,
	undoable: historyAnimationState,
	crossTab: false
});

// Playback writes saved fields every frame (keyframed kaleidoscope/audio params, ring
// morph and wave config): every persisted store waits until playback stops, then
// writes once.
holdWritesWhile(() => animationState.isPlaying);
// For the same reason playback is not undoable: the history records nothing while it
// runs, and what it changed becomes the baseline once it stops, without a step.
suspendHistoryWhile(() => animationState.isPlaying);

// A curve linked during playback is in no step and not saved yet: another tab's write can
// remove it. It is put back when playback ends, however it ends, or when the page is hidden
// or closed, which saves the held changes while the animation is still playing.
if (typeof window !== 'undefined') {
	const restore = () => withoutHistory(restoreCitedCurves);
	$effect.root(() => {
		$effect(() => {
			if (!animationState.isPlaying) untrack(restore);
		});
	});
	const restoreAndSave = () => {
		if (!animationState.isPlaying) return;
		restore();
		flushPersistedWrites();
	};
	window.addEventListener('pagehide', restoreAndSave);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') restoreAndSave();
	});
}

let frameRequestId: number | null = null;
let lastTickNowMs: number | null = null;
let logicalElapsedMs = 0;
let wasOpenEnded = false;

const runtime = createAnimationRuntime({
	applyRingT: (index, t) => setRingMorphT(index, t)
});

const fallbackBars = createFallbackBars({
	getRingCount: () => composition.rings.length
});

const audioSource = createAudioSource({
	getRingCount: () => composition.rings.length,
	getConfig: () => animationState.audioBars,
	onMicEnded: () => (animationState.audioReady = false)
});

function songIsSource(): boolean {
	return animationState.audioSource === 'file' && animationState.audioReady;
}

function audioEffectOn(): boolean {
	return DRIVER_LAYERS.some((l) => animationState.layers[l]);
}

/** An audio effect is on and shows: the kaleidoscope may leave the audio out. */
export function audioShows(): boolean {
	return audioEffectOn() && (layout.mode !== 'kaleidoscope' || kaleidoscope.followAudio);
}

export type MorphStatus = 'off' | 'suspended' | 'on';

/**
 * Whether Animazione draws the morph: an audio effect that shows holds it back, unless the
 * two are combined. The canvas and the Morph card both ask here, so they cannot disagree.
 * The keyframes run in any case: only the drawing changes.
 */
export function morphStatus(): MorphStatus {
	if (!animationState.layers.morph) return 'off';
	return audioShows() && !animationState.combineMorph ? 'suspended' : 'on';
}

export function setCombineMorph(on: boolean): void {
	animationState.combineMorph = on;
}

// The one Play: the song plays while the timeline plays. Playback starts and ends in many
// ways (buttons, space bar, end of the timeline, notices, another section): all of them go
// through `isPlaying`, so none can leave the music on.
if (typeof window !== 'undefined') {
	$effect.root(() => {
		const songPlays = $derived(animationState.isPlaying && songIsSource());
		$effect(() => {
			if (songPlays) audioSource.play().catch(console.error);
			else audioSource.pause();
		});
	});
}

runtime.registerDriver(
	'audioBars',
	createAudioBarsDriver({
		getConfig: () => animationState.audioBars,
		getRingCount: () => composition.rings.length,
		getRing: (index) => composition.rings[index],
		readBars: () =>
			animationState.audioSource === 'demo' ? fallbackBars.readBars() : audioSource.readBars(),
		applyRingWave: (index, wave) => setRingWave(index, wave)
	})
);

runtime.registerDriver(
	'audioZones',
	createAudioZonesDriver({
		getDefaultIntensity: () => animationState.audioZones.defaultIntensity,
		getRingCount: () => composition.rings.length,
		getRing: (index) => composition.rings[index],
		readZones: () =>
			animationState.audioSource === 'demo'
				? demoZones(performance.now())
				: audioSource.readZones(),
		applyRingZoneDrive: (index, drive) => setRingZoneDrive(index, drive)
	})
);

runtime.registerDriver(
	'dataSeries',
	createDataSeriesDriver({
		getConfig: () => animationState.dataSeries
	})
);

function clamp01(value: number): number {
	return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

// Every blend back to where its keyframes begin: a trimmed track has no value before that.
// A blend without keyframes is not playback's: it stays as the person set it.
function resetMorphT() {
	composition.rings.forEach((ring, index) => {
		if (ring.arrivalCurveId == null) return;
		const id = `ring.${ring.id}.morphT`;
		const start = keyframes.sampleParam(id, keyframes.tracks[id]?.inPoint ?? 0);
		if (start !== null) setRingMorphT(index, start);
	});
}

function cleanupCurrentAnimation() {
	if (frameRequestId !== null) {
		cancelAnimationFrame(frameRequestId);
		frameRequestId = null;
	}
}

// Mirror the runtime's active set onto the current layer flags. Only driver layers
// are activated; drawn (morph) and inert (dataSeries) layers never are.
function syncActiveDrivers(): void {
	for (const l of DRIVER_LAYERS) runtime.setActive(l, animationState.layers[l]);
}

function stopInternal(resetProgress = true) {
	audioSource.stop();
	cleanupCurrentAnimation();
	for (const l of DRIVER_LAYERS) runtime.setActive(l, false);
	if (resetProgress) {
		resetMorphT();
		scrubTo(0);
	}
	lastTickNowMs = null;
	setElapsed(0);
	animationState.isPlaying = false;
	animationState.isPaused = false;
}

// Audio registries. Labels are getter objects so each param's `label` resolves the
// current locale lazily (the {#key currentLocale()} root re-render re-reads them on
// a language switch), mirroring KALEIDO_PARAMS.
const AUDIO_BARS_PARAMS = buildAudioBarsParams({
	getConfig: () => animationState.audioBars,
	setConfig: setAudioBarsConfig,
	labels: {
		get effect() {
			return m.animate_layer_audio_bars();
		},
		get inputGain() {
			return m.animate_input_gain();
		},
		get waveCrests() {
			return m.animate_wave_crests();
		},
		get waveAmplitudeGain() {
			return m.animate_amplitude_gain();
		},
		get wavePhaseSpeed() {
			return m.animate_phase_speed();
		},
		get smoothing() {
			return m.animate_smoothing();
		}
	}
});

const AUDIO_ZONES_PARAMS = buildAudioZonesParams({
	getIntensity: () => animationState.audioZones.defaultIntensity,
	setIntensity: setAudioZonesDefaultIntensity,
	labels: {
		get effect() {
			return m.animate_layer_audio_zones();
		},
		get bass() {
			return m.animate_zone_bass();
		},
		get mid() {
			return m.animate_zone_mid();
		},
		get treble() {
			return m.animate_zone_treble();
		}
	}
});

// The static audio registries, surfaced for the section UIs so each slider can carry
// a ⏱ stopwatch via AnimatableSlider (same param objects the apply-loop walks).
export function getAudioBarsParams(): AnimatableParam[] {
	return AUDIO_BARS_PARAMS;
}
export function getAudioZonesParams(): AnimatableParam[] {
	return AUDIO_ZONES_PARAMS;
}

/** The morph blend of a ring, for its slider; null while it has no arrival shape. */
export function getRingMorphParam(index: number): AnimatableParam | null {
	return findParam(`ring.${composition.rings[index]?.id}.morphT`);
}

/**
 * Every keyframable param across all registries, resolved against live state.
 * Per-ring wave params are rebuilt each call from `composition.rings` so they
 * track ring add/remove without stale indices.
 */
export function getAllAnimatableParams(): AnimatableParam[] {
	const globalDefault = {
		crests: animationState.audioBars.waveCrests,
		amplitudeGain: animationState.audioBars.waveAmplitudeGain,
		phaseSpeed: animationState.audioBars.wavePhaseSpeed
	};
	return [
		...buildRingMorphParams(composition.rings, {
			setMorphT: setRingMorphT,
			ringLabel,
			labels: { morph: m.animate_morph_blend() }
		}),
		...KALEIDO_PARAMS,
		...AUDIO_BARS_PARAMS,
		...AUDIO_ZONES_PARAMS,
		...buildRingWaveParams(composition.rings, {
			updateRing,
			globalDefault: () => globalDefault,
			ringLabel,
			labels: {
				crests: m.animate_wave_crests(),
				amplitude: m.animate_amplitude_gain(),
				phase: m.animate_phase_speed()
			}
		})
	];
}

export function findParam(id: string): AnimatableParam | null {
	return getAllAnimatableParams().find((p) => p.id === id) ?? null;
}

/** Why what a param changes does not show now: no shape to arrive at, its effect is off, … */
export type HiddenReason = 'no-arrival' | 'effect-off' | 'morph-held' | 'audio-left-out' | 'layout';

export type AnimatableGroup = {
	id: ParamGroup;
	params: AnimatableParam[];
	hidden: HiddenReason | null;
};

function hiddenReason(group: ParamGroup): HiddenReason | null {
	const { layers } = animationState;
	if (group === 'kaleidoscope') return layout.mode === 'kaleidoscope' ? null : 'layout';
	if (group === 'morph') {
		if (composition.rings.every((ring) => ring.arrivalCurveId == null)) return 'no-arrival';
		const status = morphStatus();
		return status === 'on' ? null : status === 'off' ? 'effect-off' : 'morph-held';
	}
	if (!layers[group === 'audioZones' ? 'audioZones' : 'audioBars']) return 'effect-off';
	return audioShows() ? null : 'audio-left-out';
}

/** Every keyframable param by group, in the order of the timeline. */
export function animatableGroups(): AnimatableGroup[] {
	const all = getAllAnimatableParams();
	return PARAM_GROUPS.map((id) => ({
		id,
		params: all.filter((p) => p.group === id),
		hidden: hiddenReason(id)
	})).filter((group) => group.id !== 'ringWave' || group.params.length > 0);
}

/**
 * Why Play would move nothing, if so: there is nothing that does, or one keyframe, which is a
 * value that stays. A song is something to play by itself.
 */
export function playProblem(): 'nothing' | 'one-keyframe' | null {
	if (audioShows() || songIsSource()) return null;
	const counts = animatableGroups()
		.filter((group) => group.hidden === null)
		.flatMap((group) => group.params.map((p) => keyframes.tracks[p.id]))
		.map((t) => (t?.enabled ? t.keyframes.length : 0));
	const most = Math.max(0, ...counts);
	if (most > 1) return null;
	return most === 1 ? 'one-keyframe' : 'nothing';
}

/**
 * A keyframe of `param` at `time`, on the curve it has; the id of the one that is already
 * there, if any. An empty track takes the param as it is now.
 */
export function addKeyframeAt(param: AnimatableParam, time: number): string {
	const id = keyframes.addKeyframeOnCurve(param.id, time, param.get());
	const kf = keyframes.tracks[param.id].keyframes.find((k) => k.id === id);
	if (kf && param.snap) kf.value = param.snap(kf.value);
	refreshPreview();
	return id;
}

/**
 * Puts a param in the timeline. A track without keyframes gets its first one, where the
 * playhead is, and its id is returned; one that has keyframes only goes on again.
 */
export function animateParam(param: AnimatableParam): string | null {
	const isEmpty = !keyframes.tracks[param.id]?.keyframes.length;
	keyframes.setTrackEnabled(param.id, true);
	if (isEmpty) return addKeyframeAt(param, animationState.progress);
	refreshPreview();
	return null;
}

/**
 * What every slider of a param does, in any section: an animated one gets the value as a
 * keyframe at the playhead, or its track would take the change back at the next frame.
 */
export function changeParam(param: AnimatableParam, value: number): void {
	if (!keyframes.tracks[param.id]?.enabled) {
		param.set(value);
		return;
	}
	keyframes.upsertKeyframeAtTime(param.id, animationState.progress, value);
	// Where the track is cut it drives nothing: without this the slider would seem dead.
	if (keyframes.sampleParam(param.id, animationState.progress) === null) param.set(value);
	refreshPreview();
}

/**
 * Applies every armed keyframe track at the given normalized progress. Walks every
 * registry (kaleidoscope + audio + per-ring wave). A disabled/empty track returns
 * null and leaves the static slider value in place. Discrete params (sectors/repeat)
 * are rounded/clamped by their setters.
 */
export function applyKeyframes(progress: number): void {
	for (const p of getAllAnimatableParams()) {
		const v = keyframes.sampleParam(p.id, progress);
		if (v !== null) p.set(v);
	}
}

/**
 * Move the playhead to a normalized position and drive the preview to it. This is the
 * scrubbing entry point; tick() does the same continuously while playing. Playback goes on
 * from there. Neither the playhead nor the values its keyframes apply are undo steps.
 */
export function scrubTo(progress: number): void {
	withoutHistory(() => {
		animationState.progress = clamp01(progress);
		countFromPlayhead();
		applyKeyframes(animationState.progress);
	});
}

/**
 * Re-drive the kaleidoscope preview from the current playhead after a keyframe edit.
 * No-op while playing — tick() already applies every frame. Owns the "only when paused"
 * rule so the keyframe-editing UI never has to repeat it. Unlike scrubTo it records
 * history: the values it re-applies join the keyframe edit's undo step.
 */
export function refreshPreview(): void {
	if (animationState.isPlaying) return;
	applyKeyframes(animationState.progress);
}

const durationMs = () => Math.max(0.1, animationState.durationSec) * 1000;

/** A whole turn: the way there, and the way back when there is one. */
const turnMs = () => durationMs() * (animationState.alternate ? 2 : 1);

/** How long a whole turn takes, in seconds: a video lasts this much. */
export function turnSec(): number {
	return turnMs() / 1000;
}

/**
 * Where in the animation the playhead is for the still views, in seconds: null at the first
 * instant, or when nothing is animated and there is no frame to speak of.
 */
export function stillFrameSec(): number | null {
	if (animationState.progress === 0 || !keyframes.hasEnabledTracks()) return null;
	return (animationState.progress * durationMs()) / 1000;
}

/** The turn being played for a video, if any: whom each frame is for, and who waits for the end. */
let turn: { onFrame: (elapsedMs: number) => void; end: (whole: boolean) => void } | null = null;

/**
 * Plays one whole turn from the first instant, mark and song, whatever Loop and the length of
 * the song say, and gives every frame of it to `onFrame` once its state is applied. It shows
 * the first instant at once, and waits there for `getReady`. Answers true at the end of the
 * turn, false if something stopped it before; a pause does not. After it nothing plays, and
 * the playhead is where it was.
 */
export async function playTurn(
	onFrame: (elapsedMs: number) => void,
	getReady?: () => Promise<void>
): Promise<boolean> {
	const playhead = animationState.progress;
	stopAnimation();
	let mine: typeof turn = null;
	const over = new Promise<boolean>((resolve) => {
		const end = (whole: boolean) => {
			scrubTo(playhead);
			resolve(whole);
		};
		turn = mine = { onFrame, end };
	});
	try {
		if (getReady) await getReady();
		if (turn === mine) startNewAnimation();
	} catch (e) {
		if (turn === mine) stopAnimation();
		throw e;
	}
	return over;
}

function setElapsed(ms: number): void {
	logicalElapsedMs = ms;
	animationState.elapsedMs = ms;
}

/** The clock goes on from the playhead, on the way there. */
function countFromPlayhead(): void {
	setElapsed(animationState.progress * durationMs());
}

/** With Loop the turns follow each other; without, the last instant of the first one stays. */
function getProgressFromElapsed(elapsedMs: number): number {
	const inTurn = animationState.loop ? elapsedMs % turnMs() : Math.min(elapsedMs, turnMs());
	const position = Math.max(0, inTurn) / durationMs();
	return clamp01(position <= 1 ? position : 2 - position);
}

function hasCompleted(elapsedMs: number): boolean {
	return !audioShows() && !animationState.loop && elapsedMs >= turnMs();
}

function tick(nowMs: number) {
	if (!animationState.isPlaying) return;
	if (!Number.isFinite(nowMs)) {
		frameRequestId = requestAnimationFrame(tick);
		return;
	}

	if (lastTickNowMs !== null) {
		logicalElapsedMs += Math.max(0, nowMs - lastTickNowMs);
	}
	lastTickNowMs = nowMs;
	if (turn && logicalElapsedMs >= turnMs()) {
		const { end } = turn;
		turn = null;
		stopAnimation();
		end(true);
		return;
	}
	// While the audio shows, the clock runs on past the end. When it no longer does, the
	// timeline starts over instead of ending there at once.
	const openEnded = audioShows();
	if (wasOpenEnded && !openEnded && hasCompleted(logicalElapsedMs)) logicalElapsedMs = 0;
	wasOpenEnded = openEnded;
	setElapsed(logicalElapsedMs);
	const progress = getProgressFromElapsed(logicalElapsedMs);

	runtime.tick(logicalElapsedMs);
	animationState.progress = progress;

	// Keyframes ride the same clock regardless of which layers drive.
	applyKeyframes(progress);

	if (songIsSource()) {
		audioSource.keepInRegion();
		// While the audio shows, the song decides when playback ends; not that of a video.
		if (audioSource.hasEnded() && openEnded && !turn) {
			stopAnimation();
			return;
		}
	}

	if (hasCompleted(logicalElapsedMs)) {
		audioSource.stop();
		animationState.isPlaying = false;
		animationState.isPaused = false;
		lastTickNowMs = null;
		setElapsed(0);
		frameRequestId = null;
		return;
	}
	turn?.onFrame(logicalElapsedMs);
	if (!animationState.isPlaying) return; // stopped by its own frame
	frameRequestId = requestAnimationFrame(tick);
}

function startNewAnimation() {
	// Play is always activatable: the timeline always runs the clock, regardless of
	// whether any layer drives or any keyframe track is armed. It starts from the playhead,
	// or over again when that is at the end.
	if (animationState.progress >= 1) animationState.progress = 0;
	lastTickNowMs = null;
	countFromPlayhead();
	syncActiveDrivers();
	animationState.isPlaying = true;
	animationState.isPaused = false;
	frameRequestId = requestAnimationFrame(tick);
}

/** Mark and song start over together, playing or paused as they were. */
function startOver() {
	if (!animationState.isPlaying && !animationState.isPaused) return;

	const wasPlaying = animationState.isPlaying;
	const wasPaused = animationState.isPaused;

	cleanupCurrentAnimation();
	lastTickNowMs = null;

	// The timeline starts over, and the song with it: a song that is playing goes on from there.
	audioSource.seek(audioSource.getRegion().start);
	scrubTo(0);
	startNewAnimation();

	if (wasPaused || !wasPlaying) {
		togglePlay();
	}
}

export function setAnimationDurationSec(value: number) {
	animationState.durationSec = Math.min(MAX_DURATION_SEC, sanitizeDurationSec(value));
	startOver();
}

export function setAnimationFps(value: number) {
	animationState.fps = sanitizeFps(value);
}

/** Turned off, the current turn finishes; turned on past the end, the timeline starts over. */
export function setAnimationLoop(value: boolean) {
	if (logicalElapsedMs >= turnMs()) setElapsed(value ? 0 : logicalElapsedMs % turnMs());
	animationState.loop = value;
}

/** The playhead stays where it is, on the way there. */
export function setAnimationAlternate(value: boolean) {
	countFromPlayhead();
	animationState.alternate = value;
}

export function setVideoFormat(format: VideoFormat) {
	animationState.videoFormat = format;
}

export function setLayerEnabled(layer: AnimationLayer, on: boolean): void {
	if (animationState.layers[layer] === on) return;

	animationState.layers = { ...animationState.layers, [layer]: on };

	// Only driver layers touch the runtime; drawn (morph) and inert (dataSeries) layers
	// don't. The shared clock keeps running across toggles.
	if (isDriverLayer(layer) && animationState.isPlaying) {
		runtime.setActive(layer, on);
	}
}

export function setDataSeriesConfig(next: Partial<AnimationState['dataSeries']>): void {
	animationState.dataSeries = { ...animationState.dataSeries, ...next };
}

export function setAudioBarsConfig(next: Partial<AudioBarsConfig>): void {
	animationState.audioBars = { ...animationState.audioBars, ...next };
}

export function setAudioZonesDefaultIntensity(next: Partial<ZoneIntensity>): void {
	animationState.audioZones = {
		...animationState.audioZones,
		defaultIntensity: { ...animationState.audioZones.defaultIntensity, ...next }
	};
}

// The answer an audio source is waited for: the latest choice only, one before it is ignored.
let pendingAudio = $state<'song' | 'mic' | null>(null);
let latestAudioWait = 0;

async function waitForAudio<T>(kind: 'song' | 'mic' | null, answer: Promise<T>): Promise<T> {
	const wait = ++latestAudioWait;
	pendingAudio = kind;
	try {
		return await answer;
	} finally {
		if (wait === latestAudioWait) pendingAudio = null;
	}
}

/** Reactive: a song being loaded, or a microphone the browser is asking about; null if none. */
export function audioPending(): 'song' | 'mic' | null {
	return pendingAudio;
}

/**
 * Chooses the audio source. The state changes only once the source works: a microphone that
 * cannot be opened gives back the reason, and the source in use stays. File is accepted
 * without a song too, not ready until one is loaded.
 */
export async function setAudioSource(
	source: AnimationState['audioSource']
): Promise<MicProblem | null> {
	try {
		// False: something else was chosen while the browser was asking for the permission.
		const opened = audioSource.setMode(source === 'demo' ? 'off' : source);
		if (!(await waitForAudio(source === 'mic' ? 'mic' : null, opened))) return null;
	} catch (e) {
		if (source === 'mic') return micProblem(e);
		// No Web Audio here: loading the song says so.
	}
	animationState.audioSource = source;
	animationState.audioReady = source !== 'file' || audioSource.getFileName() !== null;
	return null;
}

/** The song in use, kept to load it again. */
let songFile: File | null = null;
// The latest song asked for: only that one is taken (`audioSource.loadFile`).
let latestSong = 0;
// Not `pendingAudio`: choosing another source does not stop a song that is being read.
let songOnItsWay = $state(false);

/** Loads a song. One that does not decode throws, and changes nothing. */
export async function loadAudioFile(file: File): Promise<void> {
	const request = ++latestSong;
	songOnItsWay = true;
	try {
		await waitForAudio('song', audioSource.loadFile(file));
	} finally {
		if (request === latestSong) songOnItsWay = false;
	}
	const name = audioSource.getFileName();
	if (name === null) return; // removed, or replaced by another choice, while decoding
	if (request === latestSong) songFile = file;
	animationState.audioFileName = name;
	// Also connects it: after a reload File is chosen, but nothing is connected yet.
	if (animationState.audioSource === 'file' && !animationState.audioReady) {
		await setAudioSource('file');
	}
}

/** Forgets the song and its name, and pauses the timeline. */
export function clearAudioFile(): void {
	audioSource.clearFile();
	latestAudioWait++;
	pendingAudio = null;
	latestSong++;
	songOnItsWay = false;
	songFile = null;
	animationState.audioFileName = null;
	if (animationState.audioSource === 'file') animationState.audioReady = false;
	pauseAnimation();
}

/**
 * `clearAudioFile` for the designer, who may change their mind: a song is not in the history.
 * `restore` loads it again with its part and Repeat, and throws if it cannot; `canRestore`
 * (reactive) is false once there is a song, or one is on its way.
 */
export function removeSong(): { restore: () => Promise<void>; canRestore: () => boolean } {
	const file = songFile;
	const { start, end } = audioSource.getRegion();
	const repeat = audioSource.isLoopRegion();
	clearAudioFile();
	const canRestore = () => file !== null && animationState.audioFileName === null && !songOnItsWay;
	return {
		canRestore,
		async restore() {
			if (!file || !canRestore()) return;
			await loadAudioFile(file);
			if (songFile !== file) return; // another was chosen while it was decoding
			audioSource.setRegion(start, end);
			audioSource.setLoopRegion(repeat);
		}
	};
}

export { audioSource };

/** Pauses the timeline where it is; does nothing unless it is playing. */
export function pauseAnimation(): void {
	if (!animationState.isPlaying) return;
	cleanupCurrentAnimation();
	lastTickNowMs = null;
	animationState.isPlaying = false;
	animationState.isPaused = true;
}

/** Leaving the Animate section: nothing moves or sounds elsewhere. */
export function leaveAnimation(): void {
	pauseAnimation();
}

export function togglePlay() {
	if (!animationState.isPlaying && !animationState.isPaused) {
		startNewAnimation();
		return;
	}

	if (animationState.isPlaying) {
		pauseAnimation();
		return;
	}

	// It goes on from the playhead that is seen: an undo in pause puts Loop, the return trip or
	// the duration back without the clock, which would jump. From the end it starts over.
	const { progress } = animationState;
	if (Math.abs(getProgressFromElapsed(logicalElapsedMs) - progress) > 1e-6) countFromPlayhead();
	if (hasCompleted(logicalElapsedMs)) setElapsed(0);

	// Resume is unconditional — the clock always runs (Play is always activatable).
	syncActiveDrivers();
	animationState.isPlaying = true;
	animationState.isPaused = false;
	frameRequestId = requestAnimationFrame(tick);
}

// Stop, and the morph blend it resets, are not undo steps.
export function stopAnimation(resetProgress = true) {
	withoutHistory(() => stopInternal(resetProgress));
	const stopped = turn;
	turn = null;
	stopped?.end(false);
}

/**
 * Seeds the default animation of a ring that just got its arrival shape: an armed morphT
 * track easing from 0 to 1 across the timeline (bezier ease-out/ease-in via addKeyframe's
 * default handles). This is the "a morph IS keyframes" policy — composition.ts stays
 * pure geometry; the keyframe seeding lives here.
 */
function startMorph(index: number): void {
	const id = `ring.${composition.rings[index].id}.morphT`;
	keyframes.addKeyframe(id, { time: 0, value: 0, interp: 'bezier' });
	keyframes.addKeyframe(id, { time: 1, value: 1, interp: 'bezier' });
	keyframes.setTrackEnabled(id, true);
}

/** Only a ring's first arrival shape starts its morph; another one keeps the keyframes there are. */
const hasNoArrival = (index: number) => composition.rings[index]?.arrivalCurveId == null;

/** Gives a ring an arrival shape equal to its starting one, to be edited; none without a starting one. */
export function createRingMorph(index: number): void {
	const isFirst = hasNoArrival(index);
	if (!createArrivalCurve(index)) return;
	if (isFirst) startMorph(index);
	showMorph();
}

/** Makes a library curve the ring's arrival shape. Returns why it was refused, or null. */
export function applyRingArrival(index: number, curveId: string): RingCurveError | null {
	const isFirst = hasNoArrival(index);
	const result = setRingCurve(index, 'arrival', curveId);
	if (!result.ok) return result.reason;
	if (isFirst) startMorph(index);
	showMorph();
	return null;
}

/** An arrival shape that does not show would look like an error. */
function showMorph(): void {
	setLayerEnabled('morph', true);
	refreshPreview();
}

export function removeRingMorph(index: number): void {
	const ring = composition.rings[index];
	removeRingMorphTarget(index);
	if (ring) keyframes.deleteTrack(`ring.${ring.id}.morphT`);
	refreshPreview();
}

/**
 * Delete a ring AND its keyframe tracks. composition.ts stays pure geometry; the
 * "tracks die with the ring" policy lives here, where keyframe state is reachable.
 * Tracks key off the stable ring id, so siblings (whose indices shift) are untouched.
 */
export function removeRing(index: number): void {
	const ring = composition.rings[index];
	removeRingFromComposition(index);
	if (ring) keyframes.deleteTracksForRing(ring.id);
	refreshPreview();
}

/**
 * Audio stream for a video export, tapped from the live source. Null for Demo, and for a
 * source that is not ready: no real audio to record.
 */
export function getExportAudioStream(): { stream: MediaStream; dispose: () => void } | null {
	if (animationState.audioSource === 'demo' || !animationState.audioReady) return null;
	return audioSource.createRecordingStream();
}

// The playhead is not saved, the values its keyframes applied are: a project left halfway
// opens at the first frame, as after Stop, and not at one that the timeline does not show.
if (typeof window !== 'undefined') {
	withoutHistory(() =>
		asLoaded(() => {
			resetMorphT();
			applyKeyframes(0);
		})
	);
}
