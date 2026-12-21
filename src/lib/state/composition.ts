import type {
	AspectRatio,
	ColorMode,
	ColorModeState,
	FullPalette,
	MonochromePalette,
	Ring,
	WaveState,
	ZoneDrive
} from '$lib/types';
import type { PrintFormatId, Orientation } from '$lib/geometry/print-format';
import { orientedDimensionsMm } from '$lib/geometry/print-format';
import {
	isHexColor,
	nextSchemeColor,
	remapColors,
	schemeColors,
	type Scheme
} from '$lib/color/apply';
import { RING_HEIGHT_RANGE } from '$lib/geometry/ring-height';
import { composition } from './composition-persistence.svelte';
import { freeName } from './free-name';
import { newRingId } from './ring-id';
import { createPersisted } from './persisted.svelte';
import {
	normalizeCanvasFormat,
	normalizeColorMode,
	normalizeUiState,
	type CanvasFormatState,
	type CompositionUiState
} from './stored-shapes';

// Version 2: the Manual mode is gone (its colours are ring exceptions, see
// composition-persistence); a save in it opens in monochrome, after a backup.
export const colorMode = createPersisted<ColorModeState>({
	key: 'color-mode',
	version: 2,
	initial: { mode: 'monochrome', palette: 0 },
	normalize: normalizeColorMode
});

export const canvasFormat = createPersisted<CanvasFormatState>({
	key: 'canvas-format',
	version: 1,
	initial: { printFormat: null, orientation: 'portrait' },
	normalize: normalizeCanvasFormat
});

export function setPrintFormat(id: PrintFormatId | null) {
	canvasFormat.printFormat = id;
}

export function setPrintOrientation(orientation: Orientation) {
	canvasFormat.orientation = orientation;
}

/**
 * The width:height proportion the canvas is rendered at. A print format overrides
 * the screen aspect ratio with the oriented paper dimensions (in mm, used purely as
 * a proportion); otherwise the aspect-ratio preset is parsed.
 */
export function getEffectiveCanvasProportion(): { width: number; height: number } {
	if (canvasFormat.printFormat) {
		const { widthMm, heightMm } = orientedDimensionsMm(
			canvasFormat.printFormat,
			canvasFormat.orientation
		);
		return { width: widthMm, height: heightMm };
	}
	const [w, h] = composition.aspectRatio.split(':').map(Number);
	return { width: w, height: h };
}

/** Writes the active mono palette's background (replaces the array for reactivity). */
export function setPaletteBackground(color: string) {
	const i = colorMode.palette;
	composition.monochromePalettes = composition.monochromePalettes.map((p, idx) =>
		idx === i ? { ...p, background: color } : p
	);
}

function clamp01(value: number): number {
	return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

export { composition };

// Open/closed panels stay out of the undo history.
export const uiState = createPersisted<CompositionUiState>({
	key: 'composition-ui',
	version: 1,
	initial: { expandedRings: {} },
	normalize: normalizeUiState,
	undoable: false
});

const DEFAULT_MONO: MonochromePalette = {
	primary: '#000000',
	secondary: '#ffffff',
	background: '#ffffff'
};
const DEFAULT_FULL: FullPalette = { colors: ['#000000', '#ffffff'] };

function paletteCount(mode: ColorMode): number {
	return mode === 'monochrome'
		? composition.monochromePalettes.length
		: composition.fullPalettes.length;
}

/** The active palette's position, kept within the scheme's palettes (a save may be off). */
export function activePaletteIndex(): number {
	return Math.max(0, Math.min(colorMode.palette, paletteCount(colorMode.mode) - 1));
}

/** The active scheme with its palette. */
export function activeScheme(): Scheme {
	const i = activePaletteIndex();
	return colorMode.mode === 'monochrome'
		? { mode: 'monochrome', palette: composition.monochromePalettes[i] ?? DEFAULT_MONO }
		: { mode: 'palette', palette: composition.fullPalettes[i] ?? DEFAULT_FULL };
}

/** The colour a ring added outside the others gets: the scheme continued. */
export function nextRingColor(): string {
	return nextSchemeColor(activeScheme(), composition.rings.at(-1)?.color);
}

/** Every ring takes the scheme's colour; a ring's exception stays. */
function applyScheme() {
	const next = schemeColors(activeScheme(), composition.rings.length);
	composition.rings = composition.rings.map((ring, i) => ({ ...ring, color: next[i] }));
}

/** The rings' colours follow an edit of the active palette, by position. */
function remapScheme(from: string[], to: string[]) {
	const next = remapColors(
		composition.rings.map((r) => r.color),
		from,
		to,
		activeScheme()
	);
	composition.rings = composition.rings.map((ring, i) => ({ ...ring, color: next[i] }));
}

/** "Reapply scheme" / "Reshuffle": the designer asks for the scheme's colours again. */
export function reapplyScheme() {
	applyScheme();
}

/** Chooses the scheme and recolours with it; the scheme already chosen: nothing. */
export function setColorMode(mode: ColorMode) {
	if (mode === colorMode.mode) return;
	colorMode.mode = mode;
	colorMode.palette = activePaletteIndex();
	applyScheme();
}

/** Makes another palette the active one and recolours with it; the active one: nothing. */
export function setActivePalette(index: number) {
	if (index === activePaletteIndex()) return;
	colorMode.palette = index;
	applyScheme();
}

export function addMonochromePalette(palette: MonochromePalette = { ...DEFAULT_MONO }) {
	composition.monochromePalettes = [...composition.monochromePalettes, palette];
	colorMode.palette = composition.monochromePalettes.length - 1;
	applyScheme();
}

export function updateMonochromePalette(index: number, patch: Partial<MonochromePalette>) {
	const before = composition.monochromePalettes[index];
	composition.monochromePalettes = composition.monochromePalettes.map((p, i) =>
		i === index ? { ...p, ...patch } : p
	);
	const after = composition.monochromePalettes[index];
	if (colorMode.mode === 'monochrome' && index === activePaletteIndex() && before && after)
		remapScheme([before.primary, before.secondary], [after.primary, after.secondary]);
}

export function removeMonochromePalette(index: number) {
	if (composition.monochromePalettes.length <= 1) return;
	const active = activePaletteIndex();
	composition.monochromePalettes = composition.monochromePalettes.filter((_, i) => i !== index);
	if (colorMode.mode === 'monochrome') shiftAfterRemoval(index, active);
}

export function addFullPalette(palette: FullPalette = { colors: [...DEFAULT_FULL.colors] }) {
	composition.fullPalettes = [...composition.fullPalettes, palette];
	colorMode.palette = composition.fullPalettes.length - 1;
	applyScheme();
}

export function updateFullPalette(index: number, patch: Partial<FullPalette>) {
	const before = composition.fullPalettes[index];
	composition.fullPalettes = composition.fullPalettes.map((p, i) =>
		i === index ? { ...p, ...patch } : p
	);
	const after = composition.fullPalettes[index];
	if (colorMode.mode === 'palette' && index === activePaletteIndex() && before && after)
		remapScheme(before.colors, after.colors);
}

export function removeFullPalette(index: number) {
	if (composition.fullPalettes.length <= 1) return;
	const active = activePaletteIndex();
	composition.fullPalettes = composition.fullPalettes.filter((_, i) => i !== index);
	if (colorMode.mode === 'palette') shiftAfterRemoval(index, active);
}

/**
 * After the scheme's palette `index` went away: a palette before the active one moves it
 * down one place, with no colour changing; the active one gives way to the palette that
 * takes its place (or the last), and the rings take its colours.
 */
function shiftAfterRemoval(index: number, active: number) {
	if (index === active) {
		colorMode.palette = Math.min(index, paletteCount(colorMode.mode) - 1);
		applyScheme();
	} else if (index < active) {
		colorMode.palette = active - 1;
	}
}

/** A ring as it is made: the one place for a new ring's values. No arrival shape. */
export function newRing(curveId: string | null): Ring {
	return {
		id: newRingId(),
		color: '#000000',
		curveId,
		arrivalCurveId: null,
		morphT: 0
	};
}

/** Adds a ring outside the others, in the colour that continues the scheme. */
export function addRingWithCurve(curveId: string): void {
	const ring = { ...newRing(curveId), color: nextRingColor() };
	composition.rings = [...composition.rings, ring];
}

/**
 * Geometry-only half of ring deletion: drops the ring from the composition but
 * leaves keyframe Tracks untouched (composition.ts never reaches keyframe state).
 * The complete door is `removeRing` in animation.svelte.ts, which also deletes the
 * ring's Tracks. Name mirrors `removeRingMorphTarget` — both are the partial half.
 */
export function removeRingFromComposition(index: number) {
	composition.rings = composition.rings.filter((_, i) => i !== index);
}

/**
 * "Petali" → "Petali 2", then "Petali 3"… A trailing number counts as the copy's number
 * only when a ring with the name before it exists ("Corona 2026" → "Corona 2026 2").
 */
function copyName(name: string): string {
	const taken = composition.rings.map((r) => r.name?.trim() ?? '');
	const series = name.match(/^(.+) \d+$/)?.[1];
	const base = series !== undefined && taken.includes(series) ? series : name;
	return freeName((n) => `${base} ${n}`, taken, 2);
}

/** Adds a copy of the ring right after it. The copy uses the same curves. */
export function duplicateRing(index: number) {
	const src = composition.rings[index];
	if (!src) return;
	const name = src.name?.trim();
	const clone: Ring = {
		...src,
		id: newRingId(),
		...(name ? { name: copyName(name) } : {}),
		// Transient audio-runtime fields must never be inherited from a live source ring
		// (config vs runtime "distinzione sacra" — see ring-editor-params design doc).
		wave: null,
		zoneDrive: null
	};
	const rings = [...composition.rings];
	rings.splice(index + 1, 0, clone);
	composition.rings = rings;
}

export function updateRing(index: number, patch: Partial<Ring>) {
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, ...patch } : ring
	);
}

export function renameRing(index: number, name: string) {
	const trimmed = name.trim();
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, name: trimmed } : ring
	);
}

/** A ring's own colour (`#rgb` / `#rrggbb`; anything else changes nothing), or null to follow the scheme. */
export function setRingColorOverride(index: number, color: string | null) {
	if (color !== null && !isHexColor(color)) return;
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, colorOverride: color } : ring
	);
}

export function setRingMorphT(index: number, t: number) {
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, morphT: clamp01(t) } : ring
	);
}

export function setRingWave(index: number, wave: WaveState | null) {
	composition.rings = composition.rings.map((ring, i) => (i === index ? { ...ring, wave } : ring));
}

export function setRingZoneDrive(index: number, drive: ZoneDrive | null) {
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, zoneDrive: drive } : ring
	);
}

/** Drops the ring's arrival shape; its curve stays in the library and its track untouched. */
export function removeRingMorphTarget(index: number) {
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, arrivalCurveId: null, morphT: 0 } : ring
	);
}

export function reorderRings(fromIndex: number, toIndex: number) {
	const rings = [...composition.rings];
	const [moved] = rings.splice(fromIndex, 1);
	rings.splice(toIndex, 0, moved);
	composition.rings = rings;
}

/** The innermost ring's radius: above zero, at least 0.1; a non-number changes nothing. */
export function setBaseRadius(value: number) {
	if (!Number.isFinite(value)) return;
	composition.baseRadius = Math.max(0.1, value);
}

/** The spacing between rings: zero or more; a non-number changes nothing. */
export function setRingIncrement(value: number) {
	if (!Number.isFinite(value)) return;
	composition.ringIncrement = Math.max(0, value);
}

export function setRingIncrementOverride(index: number, value: number | null) {
	const next = value === null ? null : Math.max(0, Number.isFinite(value) ? value : 0);
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, incrementOverride: next } : ring
	);
}

/** The mark's ring height, kept within `RING_HEIGHT_RANGE`; a non-number changes nothing. */
export function setRingHeight(value: number) {
	if (!Number.isFinite(value)) return;
	composition.ringHeight = clampHeight(value);
}

/** A ring's own height (kept within `RING_HEIGHT_RANGE`), or null to inherit the mark's. */
export function setRingHeightOverride(index: number, value: number | null) {
	if (value !== null && !Number.isFinite(value)) return;
	const next = value === null ? null : clampHeight(value);
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, ringHeightOverride: next } : ring
	);
}

function clampHeight(value: number): number {
	return Math.min(RING_HEIGHT_RANGE.max, Math.max(RING_HEIGHT_RANGE.min, value));
}

export function setCopies(value: number) {
	composition.copies = Math.max(1, Math.floor(Number.isFinite(value) ? value : 1));
}

export function setRingCopiesOverride(index: number, value: number | null) {
	const next = value === null ? null : Math.max(1, Math.floor(Number.isFinite(value) ? value : 1));
	composition.rings = composition.rings.map((ring, i) =>
		i === index ? { ...ring, copiesOverride: next } : ring
	);
}

export function setAspectRatio(ratio: AspectRatio) {
	composition.aspectRatio = ratio;
}

export function getCompositionBackgroundColor(): string {
	const mono = composition.monochromePalettes[colorMode.palette];
	return mono?.background ?? '#ffffff';
}

export function setRingExpanded(index: number, expanded: boolean) {
	uiState.expandedRings = { ...uiState.expandedRings, [index]: expanded };
}

export function isRingExpanded(index: number): boolean {
	return uiState.expandedRings[index] ?? false;
}
