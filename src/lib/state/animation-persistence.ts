import type { AnimationState } from './animation.svelte';
import type { AudioBarsConfig, DataSeriesConfig } from './animation-drivers/types';
import type { AudioZonesConfig } from '$lib/types';
import { VIDEO_FORMATS, type VideoFormat } from '$lib/export/video-recorder';
import { isRecord } from './persisted-codec';

/**
 * What of the animation state is saved between visits (and what of it undo covers), and
 * how saved data is turned back into a valid state. Playback (isPlaying, isPaused,
 * progress, elapsedMs) is never saved. A microphone or file source comes back as chosen
 * but not ready: the permission and the song cannot be restored, only the song's name.
 */

export const ALLOWED_FPS = [25, 30, 50, 60] as const;

const DEFAULT_AUDIO_BARS_CONFIG: AudioBarsConfig = {
	smoothing: 0.5,
	minHz: 20,
	maxHz: 20000,
	waveCrests: 3,
	waveAmplitudeGain: 0.3,
	wavePhaseSpeed: 2.2,
	inputGain: 1
};

const DEFAULT_AUDIO_ZONES_CONFIG: AudioZonesConfig = {
	defaultIntensity: { bass: 0.5, mid: 0.5, treble: 0.5 }
};

const DEFAULT_DATA_SERIES_CONFIG: DataSeriesConfig = {
	seriesByRingIndex: {},
	speed: 1,
	loop: false
};

export const DEFAULT_ANIMATION_STATE: AnimationState = {
	layers: {
		morph: true,
		audioBars: false,
		audioZones: false,
		dataSeries: false
	},
	combineMorph: false,
	isPlaying: false,
	isPaused: false,
	progress: 0,
	audioBars: DEFAULT_AUDIO_BARS_CONFIG,
	audioZones: DEFAULT_AUDIO_ZONES_CONFIG,
	audioSource: 'demo',
	audioFileName: null,
	audioReady: true,
	dataSeries: DEFAULT_DATA_SERIES_CONFIG,
	durationSec: 3,
	fps: 30,
	loop: true,
	alternate: false,
	videoFormat: VIDEO_FORMATS[0],
	elapsedMs: 0
};

export type PersistedAnimationState = Pick<
	AnimationState,
	| 'layers'
	| 'combineMorph'
	| 'audioBars'
	| 'audioZones'
	| 'audioSource'
	| 'audioFileName'
	| 'dataSeries'
	| 'durationSec'
	| 'fps'
	| 'loop'
	| 'alternate'
	| 'videoFormat'
>;

/** The longest duration that can be chosen. A project saved with more keeps it. */
export const MAX_DURATION_SEC = 600;

export function sanitizeDurationSec(value: number): number {
	return Number.isFinite(value) ? Math.max(0.1, value) : 3;
}

export function sanitizeFps(value: number): number {
	return (ALLOWED_FPS as readonly number[]).includes(value) ? value : 30;
}

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

export function serializeAnimationState(state: AnimationState): PersistedAnimationState {
	return {
		layers: state.layers,
		combineMorph: state.combineMorph,
		audioBars: state.audioBars,
		audioZones: state.audioZones,
		audioSource: state.audioSource,
		audioFileName: state.audioFileName,
		dataSeries: state.dataSeries,
		durationSec: state.durationSec,
		fps: state.fps,
		loop: state.loop,
		alternate: state.alternate,
		videoFormat: state.videoFormat
	};
}

/**
 * What undo records and puts back: the saved fields except the audio source and its song,
 * which stay out of undo (a microphone permission or a loaded file cannot be put back).
 */
export function historyAnimationState(
	state: AnimationState
): Omit<PersistedAnimationState, 'audioSource' | 'audioFileName'> {
	return {
		layers: state.layers,
		combineMorph: state.combineMorph,
		audioBars: state.audioBars,
		audioZones: state.audioZones,
		dataSeries: state.dataSeries,
		durationSec: state.durationSec,
		fps: state.fps,
		loop: state.loop,
		alternate: state.alternate,
		videoFormat: state.videoFormat
	};
}

function normalizeAudioBars(value: unknown): AudioBarsConfig {
	const d = isRecord(value) ? value : {};
	const out = { ...DEFAULT_AUDIO_BARS_CONFIG };
	for (const key of Object.keys(out) as (keyof AudioBarsConfig)[]) {
		out[key] = finiteOr(d[key], DEFAULT_AUDIO_BARS_CONFIG[key]);
	}
	return out;
}

function normalizeAudioZones(value: unknown): AudioZonesConfig {
	const d = isRecord(value) && isRecord(value.defaultIntensity) ? value.defaultIntensity : {};
	const fallback = DEFAULT_AUDIO_ZONES_CONFIG.defaultIntensity;
	return {
		defaultIntensity: {
			bass: finiteOr(d.bass, fallback.bass),
			mid: finiteOr(d.mid, fallback.mid),
			treble: finiteOr(d.treble, fallback.treble)
		}
	};
}

function normalizeDataSeries(value: unknown): DataSeriesConfig {
	const d = isRecord(value) ? value : {};
	const seriesByRingIndex: Record<number, number[]> = {};
	if (isRecord(d.seriesByRingIndex)) {
		for (const [index, series] of Object.entries(d.seriesByRingIndex)) {
			if (Array.isArray(series)) {
				seriesByRingIndex[Number(index)] = series.filter(
					(n): n is number => typeof n === 'number' && Number.isFinite(n)
				);
			}
		}
	}
	return {
		seriesByRingIndex,
		speed: finiteOr(d.speed, DEFAULT_DATA_SERIES_CONFIG.speed),
		loop: booleanOr(d.loop, DEFAULT_DATA_SERIES_CONFIG.loop)
	};
}

function normalizeVideoFormat(value: unknown): VideoFormat {
	return VIDEO_FORMATS.find((f) => f === value) ?? DEFAULT_ANIMATION_STATE.videoFormat;
}

function normalizeAudioSource(value: unknown): AnimationState['audioSource'] {
	return value === 'mic' || value === 'file' ? value : 'demo';
}

/** Saved data → a valid animation state, always stopped at the start of the timeline. */
export function normalizeAnimationState(data: unknown): AnimationState {
	const d = isRecord(data) ? data : {};
	const layers = isRecord(d.layers) ? d.layers : {};
	const L = DEFAULT_ANIMATION_STATE.layers;
	const audioSource = normalizeAudioSource(d.audioSource);
	return {
		layers: {
			morph: booleanOr(layers.morph, L.morph),
			audioBars: booleanOr(layers.audioBars, L.audioBars),
			audioZones: booleanOr(layers.audioZones, L.audioZones),
			dataSeries: booleanOr(layers.dataSeries, L.dataSeries)
		},
		combineMorph: booleanOr(d.combineMorph, DEFAULT_ANIMATION_STATE.combineMorph),
		isPlaying: false,
		isPaused: false,
		progress: 0,
		audioBars: normalizeAudioBars(d.audioBars),
		audioZones: normalizeAudioZones(d.audioZones),
		audioSource,
		audioFileName: typeof d.audioFileName === 'string' ? d.audioFileName : null,
		audioReady: audioSource === 'demo',
		dataSeries: normalizeDataSeries(d.dataSeries),
		durationSec: typeof d.durationSec === 'number' ? sanitizeDurationSec(d.durationSec) : 3,
		fps: typeof d.fps === 'number' ? sanitizeFps(d.fps) : 30,
		// Not the default: a project saved before Loop had a control played once.
		loop: booleanOr(d.loop, isRecord(data) ? false : DEFAULT_ANIMATION_STATE.loop),
		alternate: booleanOr(d.alternate, false),
		videoFormat: normalizeVideoFormat(d.videoFormat),
		elapsedMs: 0
	};
}
