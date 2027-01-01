import type { AudioBarsConfig } from './animation-drivers/types';
import type { Ring, WaveConfig, ZoneIntensity } from '$lib/types';
import { resolveWaveConfig } from '$lib/geometry/wave';

/** Where a param is listed. In the order of the timeline. */
export const PARAM_GROUPS = [
	'morph',
	'kaleidoscope',
	'audioBars',
	'audioZones',
	'ringWave'
] as const;
export type ParamGroup = (typeof PARAM_GROUPS)[number];

// Everything a caller must know to drive one keyframable slider: a stable track id,
// a label, the slider bounds, and a get/set pair. Structurally identical to the old
// KaleidoParam — the kaleidoscope registry is now one consumer of this shape, not its owner.
export type AnimatableParam = {
	id: string;
	group: ParamGroup;
	label: string;
	/** The two halves of `label`, shown apart where space is short: the ring or effect, and the param. */
	ownerName?: string;
	paramName?: string;
	min: number;
	max: number;
	step: number;
	/** What the value is counted in, when it is not the mark's own. */
	unit?: '°';
	get(): number;
	set(v: number): void;
	/** The value `set` keeps, for the params that take only some values. */
	snap?(v: number): number;
};

/** The nearest value the param can have: within its limits, and one it keeps. */
export function allowedValue(
	param: Pick<AnimatableParam, 'min' | 'max' | 'snap'>,
	value: number
): number {
	const inRange = Math.min(param.max, Math.max(param.min, value));
	return param.snap?.(inRange) ?? inRange;
}

export type AudioBarsParamLabels = {
	effect: string;
	inputGain: string;
	waveCrests: string;
	waveAmplitudeGain: string;
	wavePhaseSpeed: string;
	smoothing: string;
};

export type AudioZonesParamLabels = {
	effect: string;
	bass: string;
	mid: string;
	treble: string;
};

// Labels are read lazily, so they follow the current language.
function effectParam(
	effect: () => string,
	name: () => string,
	rest: Omit<AnimatableParam, 'label' | 'ownerName' | 'paramName'>
): AnimatableParam {
	return {
		get label() {
			return `${effect()} · ${name()}`;
		},
		get ownerName() {
			return effect();
		},
		get paramName() {
			return name();
		},
		...rest
	};
}

export function buildAudioBarsParams(deps: {
	getConfig: () => AudioBarsConfig;
	setConfig: (patch: Partial<AudioBarsConfig>) => void;
	labels: AudioBarsParamLabels;
}): AnimatableParam[] {
	const { getConfig, setConfig, labels } = deps;
	const field = (
		key: Exclude<keyof AudioBarsParamLabels, 'effect'>,
		min: number,
		max: number,
		step: number,
		snap?: AnimatableParam['snap']
	) =>
		effectParam(
			() => labels.effect,
			() => labels[key],
			{
				id: `audioBars.${key}`,
				group: 'audioBars',
				min,
				max,
				step,
				snap,
				get: () => getConfig()[key],
				set: (v) => setConfig({ [key]: v })
			}
		);
	return [
		field('inputGain', 0.5, 4, 0.1),
		field('waveCrests', 1, 8, 1, Math.round),
		field('waveAmplitudeGain', 0, 1, 0.01),
		field('wavePhaseSpeed', 0, 6, 0.1),
		field('smoothing', 0, 0.95, 0.05)
	];
}

export function buildAudioZonesParams(deps: {
	getIntensity: () => ZoneIntensity;
	setIntensity: (patch: Partial<ZoneIntensity>) => void;
	labels: AudioZonesParamLabels;
}): AnimatableParam[] {
	const { getIntensity, setIntensity, labels } = deps;
	const band = (key: keyof ZoneIntensity) =>
		effectParam(
			() => labels.effect,
			() => labels[key],
			{
				id: `audioZones.${key}`,
				group: 'audioZones',
				min: 0,
				max: 1,
				step: 0.01,
				get: () => getIntensity()[key],
				set: (v) => setIntensity({ [key]: v })
			}
		);
	return [band('bass'), band('mid'), band('treble')];
}

// Per-ring wave overrides are DYNAMIC: a ring only contributes params while its
// `waveConfig` override is on. Ids carry the stable `ring.id`, so a track survives
// reorder/delete; the get/set closures still address the live array by index, so
// build from the current rings array every call.
export function buildRingWaveParams(
	rings: Ring[],
	deps: {
		updateRing: (index: number, patch: Partial<Ring>) => void;
		globalDefault: () => WaveConfig;
		ringLabel: (ring: Ring, index: number) => string;
		labels: { crests: string; amplitude: string; phase: string };
	}
): AnimatableParam[] {
	const params: AnimatableParam[] = [];
	rings.forEach((ring, index) => {
		if (ring.waveConfig == null) return;
		const label = deps.ringLabel(ring, index);
		const resolved = () => resolveWaveConfig(rings[index], deps.globalDefault());
		const patchWave = (patch: Partial<WaveConfig>) =>
			deps.updateRing(index, { waveConfig: { ...resolved(), ...patch } });
		params.push(
			{
				id: `ring.${ring.id}.wave.crests`,
				group: 'ringWave',
				label: `${label} · ${deps.labels.crests}`,
				ownerName: label,
				paramName: deps.labels.crests,
				min: 1,
				max: 8,
				step: 1,
				snap: Math.round,
				get: () => resolved().crests,
				set: (v) => patchWave({ crests: v })
			},
			{
				id: `ring.${ring.id}.wave.amplitudeGain`,
				group: 'ringWave',
				label: `${label} · ${deps.labels.amplitude}`,
				ownerName: label,
				paramName: deps.labels.amplitude,
				min: 0,
				max: 1,
				step: 0.01,
				get: () => resolved().amplitudeGain,
				set: (v) => patchWave({ amplitudeGain: v })
			},
			{
				id: `ring.${ring.id}.wave.phaseSpeed`,
				group: 'ringWave',
				label: `${label} · ${deps.labels.phase}`,
				ownerName: label,
				paramName: deps.labels.phase,
				min: 0,
				max: 6,
				step: 0.1,
				get: () => resolved().phaseSpeed,
				set: (v) => patchWave({ phaseSpeed: v })
			}
		);
	});
	return params;
}

// Per-ring morph is DYNAMIC like wave overrides: a ring contributes a morphT param
// only while it has an arrival curve (`arrivalCurveId`). Ids carry the stable
// `ring.id`; the get/set closures address the live array by index, so build from the
// live rings array every call.
export function buildRingMorphParams(
	rings: Ring[],
	deps: {
		setMorphT: (index: number, v: number) => void;
		ringLabel: (ring: Ring, index: number) => string;
		labels: { morph: string };
	}
): AnimatableParam[] {
	const params: AnimatableParam[] = [];
	rings.forEach((ring, index) => {
		if (ring.arrivalCurveId == null) return;
		const ownerName = deps.ringLabel(ring, index);
		params.push({
			id: `ring.${ring.id}.morphT`,
			group: 'morph',
			label: `${ownerName} · ${deps.labels.morph}`,
			ownerName,
			paramName: deps.labels.morph,
			min: 0,
			max: 1,
			step: 0.01,
			get: () => rings[index].morphT ?? 0,
			set: (v) => deps.setMorphT(index, v)
		});
	});
	return params;
}
