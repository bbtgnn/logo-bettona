import { clampSectors, clampRepeat, type KaleidoscopeParams } from '$lib/geometry/kaleidoscope';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';

// backgroundColor is omitted from the live state: the carpet background is sourced from
// the composition background at render time (see preview-presenter `kaleidoParams`), not
// stored here. It stays on KaleidoscopeParams because the render layer still needs it.
export type KaleidoscopeState = Omit<KaleidoscopeParams, 'backgroundColor'> & {
	/**
	 * Old field: the layout mode before it was its own setting (layout.svelte.ts). Only the
	 * layout conversion reads it; nothing writes it. Removed in Z1.
	 */
	enabled: boolean;
	/** Animazione: the kaleidoscope shows the audio effects. Off, it leaves them out. */
	followAudio: boolean;
};

export const DEFAULT_KALEIDOSCOPE: KaleidoscopeState = {
	enabled: false,
	sectors: 8,
	repeat: 3,
	offsetDistance: 0,
	scale: 1,
	tileSize: 0.6,
	tileRotation: 0,
	carpetRotation: 0,
	globalRotation: 0,
	circularMask: true,
	followAudio: true,
	// The kaleidoscope always paints its own background; the source tile stays transparent
	// (the render layout reads params.drawBackground straight off this object).
	drawBackground: true
};

// Shared by the setters and by normalizeKaleidoscope: a saved value obeys the same
// rules as a value set from a slider.
function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function positiveOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}
function booleanOr(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

/** Saved data → a valid kaleidoscope state; invalid or missing fields take the defaults. */
export function normalizeKaleidoscope(data: unknown): KaleidoscopeState {
	const d = isRecord(data) ? data : {};
	const D = DEFAULT_KALEIDOSCOPE;
	return {
		enabled: booleanOr(d.enabled, D.enabled),
		sectors: typeof d.sectors === 'number' ? clampSectors(d.sectors) : D.sectors,
		repeat: typeof d.repeat === 'number' ? clampRepeat(d.repeat) : D.repeat,
		offsetDistance: finiteOr(d.offsetDistance, D.offsetDistance),
		scale: positiveOr(d.scale, D.scale),
		tileSize: positiveOr(d.tileSize, D.tileSize),
		tileRotation: finiteOr(d.tileRotation, D.tileRotation),
		carpetRotation: finiteOr(d.carpetRotation, D.carpetRotation),
		globalRotation: finiteOr(d.globalRotation, D.globalRotation),
		circularMask: booleanOr(d.circularMask, D.circularMask),
		followAudio: booleanOr(d.followAudio, D.followAudio),
		drawBackground: true
	};
}

export const kaleidoscope = createPersisted<KaleidoscopeState>({
	key: 'bettona-kaleidoscope',
	version: 1,
	initial: DEFAULT_KALEIDOSCOPE,
	normalize: normalizeKaleidoscope
});

export function setSectors(n: number) {
	kaleidoscope.sectors = clampSectors(n);
}
export function setRepeat(n: number) {
	kaleidoscope.repeat = clampRepeat(n);
}
export function setOffsetDistance(n: number) {
	kaleidoscope.offsetDistance = finiteOr(n, DEFAULT_KALEIDOSCOPE.offsetDistance);
}
export function setScale(n: number) {
	kaleidoscope.scale = positiveOr(n, DEFAULT_KALEIDOSCOPE.scale);
}
export function setTileSize(n: number) {
	kaleidoscope.tileSize = positiveOr(n, DEFAULT_KALEIDOSCOPE.tileSize);
}
export function setTileRotation(n: number) {
	kaleidoscope.tileRotation = finiteOr(n, DEFAULT_KALEIDOSCOPE.tileRotation);
}
export function setCarpetRotation(n: number) {
	kaleidoscope.carpetRotation = finiteOr(n, DEFAULT_KALEIDOSCOPE.carpetRotation);
}
export function setGlobalRotation(n: number) {
	kaleidoscope.globalRotation = finiteOr(n, DEFAULT_KALEIDOSCOPE.globalRotation);
}
export function setCircularMask(v: boolean) {
	kaleidoscope.circularMask = v;
}
export function setFollowAudio(v: boolean) {
	kaleidoscope.followAudio = v;
}
