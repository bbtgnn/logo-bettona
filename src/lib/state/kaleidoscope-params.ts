import {
	kaleidoscope,
	setGlobalRotation,
	setTileRotation,
	setCarpetRotation,
	setScale,
	setOffsetDistance,
	setTileSize,
	setSectors,
	setRepeat
} from './kaleidoscope.svelte';
import { KALEIDO_GLOBAL_ROTATION } from './keyframes.svelte';
import { clampRepeat, clampSectors } from '$lib/geometry/kaleidoscope';
import { m } from '$lib/paraglide/messages';
import type { AnimatableParam } from './animatable-params';

// Kaleidoscope params are one registry of the generic animatable shape.
export type KaleidoParam = AnimatableParam;

// Labels are read lazily, so they follow the current language.
function kaleidoParam(
	name: () => string,
	rest: Omit<KaleidoParam, 'group' | 'label' | 'ownerName' | 'paramName'>
): KaleidoParam {
	return {
		group: 'kaleidoscope',
		// Without the owner: in Composizione the sliders are already inside its panel.
		get label() {
			return name();
		},
		get ownerName() {
			return m.composition_layout_kaleidoscope();
		},
		get paramName() {
			return name();
		},
		...rest
	};
}

// Single source of truth for every animatable kaleidoscope slider. Order = sidebar order.
// Booleans (masks, live tile) and the background color are intentionally absent: not animatable.
export const KALEIDO_PARAMS: KaleidoParam[] = [
	kaleidoParam(m.editor_kaleido_global_rotation, {
		id: KALEIDO_GLOBAL_ROTATION,
		min: 0,
		max: 360,
		step: 1,
		unit: '°',
		get: () => kaleidoscope.globalRotation,
		set: setGlobalRotation
	}),
	kaleidoParam(m.editor_kaleido_tile_rotation, {
		id: 'kaleidoscope.tileRotation',
		min: 0,
		max: 360,
		step: 1,
		unit: '°',
		get: () => kaleidoscope.tileRotation,
		set: setTileRotation
	}),
	kaleidoParam(m.editor_kaleido_carpet_rotation, {
		id: 'kaleidoscope.carpetRotation',
		min: 0,
		max: 360,
		step: 1,
		unit: '°',
		get: () => kaleidoscope.carpetRotation,
		set: setCarpetRotation
	}),
	kaleidoParam(m.editor_kaleido_scale, {
		id: 'kaleidoscope.scale',
		min: 0.3,
		max: 3,
		step: 0.05,
		get: () => kaleidoscope.scale,
		set: setScale
	}),
	kaleidoParam(m.editor_kaleido_offset_distance, {
		id: 'kaleidoscope.offsetDistance',
		min: 0,
		max: 1,
		step: 0.01,
		get: () => kaleidoscope.offsetDistance,
		set: setOffsetDistance
	}),
	kaleidoParam(m.editor_kaleido_tile_size, {
		id: 'kaleidoscope.tileSize',
		min: 0.1,
		max: 2,
		step: 0.05,
		get: () => kaleidoscope.tileSize,
		set: setTileSize
	}),
	kaleidoParam(m.editor_kaleido_sectors, {
		id: 'kaleidoscope.sectors',
		min: 4,
		max: 24,
		step: 2,
		get: () => kaleidoscope.sectors,
		set: setSectors,
		snap: clampSectors
	}),
	kaleidoParam(m.editor_kaleido_repeat, {
		id: 'kaleidoscope.repeat',
		min: 1,
		max: 10,
		step: 1,
		get: () => kaleidoscope.repeat,
		set: setRepeat,
		snap: clampRepeat
	})
];

export const KALEIDO_PARAM_BY_ID: Record<string, KaleidoParam> = Object.fromEntries(
	KALEIDO_PARAMS.map((p) => [p.id, p])
);
