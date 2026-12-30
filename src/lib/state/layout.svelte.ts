import { clampOffset, clampSize, legacyMarkSize, type Placement } from '$lib/geometry/placement';
import {
	ARRANGEMENTS,
	clampRowShift,
	clampSpacing,
	DEFAULT_PATTERN,
	wrapAngle,
	type Arrangement,
	type PatternParams
} from '$lib/geometry/pattern';
import { m } from '$lib/paraglide/messages';
import { kaleidoscope } from './kaleidoscope.svelte';
import { telaProportion } from './tela.svelte';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';

/**
 * The Layout: how the mark is laid out in the tela. Singolo places one mark (size and
 * offset); Pattern repeats it (see PatternParams); Caleidoscopio mirrors it (its parameters
 * live in kaleidoscope.svelte.ts).
 */
export type LayoutMode = 'single' | 'pattern' | 'kaleidoscope';
/** How each layout is called, in the current language. */
export const LAYOUT_LABELS: Record<LayoutMode, () => string> = {
	single: m.composition_layout_single,
	pattern: m.composition_layout_pattern,
	kaleidoscope: m.composition_layout_kaleidoscope
};
export type LayoutState = { mode: LayoutMode; single: Placement; pattern: PatternParams };

export const LAYOUT_MODES: LayoutMode[] = ['single', 'pattern', 'kaleidoscope'];
const DEFAULT_SINGLE: Placement = { size: 1, offsetX: 0, offsetY: 0 };

const numberOr = (value: unknown, fallback: number): number =>
	typeof value === 'number' ? value : fallback;

/** Saved data → a valid layout; each invalid or missing field takes its default. */
export function normalizeLayout(data: unknown): LayoutState {
	const d = isRecord(data) ? data : {};
	const s = isRecord(d.single) ? d.single : {};
	const p = isRecord(d.pattern) ? d.pattern : {};
	return {
		mode: LAYOUT_MODES.includes(d.mode as LayoutMode) ? (d.mode as LayoutMode) : 'single',
		single: {
			size: clampSize(numberOr(s.size, DEFAULT_SINGLE.size)),
			offsetX: clampOffset(numberOr(s.offsetX, DEFAULT_SINGLE.offsetX)),
			offsetY: clampOffset(numberOr(s.offsetY, DEFAULT_SINGLE.offsetY))
		},
		pattern: {
			arrangement: ARRANGEMENTS.includes(p.arrangement as Arrangement)
				? (p.arrangement as Arrangement)
				: DEFAULT_PATTERN.arrangement,
			size: clampSize(numberOr(p.size, DEFAULT_PATTERN.size)),
			spacing: clampSpacing(numberOr(p.spacing, DEFAULT_PATTERN.spacing)),
			spacingY: typeof p.spacingY === 'number' ? clampSpacing(p.spacingY) : null,
			rowShift: clampRowShift(numberOr(p.rowShift, DEFAULT_PATTERN.rowShift)),
			markRotation: wrapAngle(numberOr(p.markRotation, DEFAULT_PATTERN.markRotation)),
			rotation: wrapAngle(numberOr(p.rotation, DEFAULT_PATTERN.rotation)),
			offsetX: clampOffset(numberOr(p.offsetX, DEFAULT_PATTERN.offsetX)),
			offsetY: clampOffset(numberOr(p.offsetY, DEFAULT_PATTERN.offsetY))
		}
	};
}

/** What the app showed before it had a layout: the kaleidoscope flag, the mark at its fitted size. */
export function legacyLayout(
	kaleidoscopeEnabled: boolean,
	proportion: { width: number; height: number }
): LayoutState {
	return {
		mode: kaleidoscopeEnabled ? 'kaleidoscope' : 'single',
		single: { size: legacyMarkSize(proportion), offsetX: 0, offsetY: 0 },
		pattern: { ...DEFAULT_PATTERN }
	};
}

/**
 * A saved layout. With nothing saved yet it starts from what the app showed until now and
 * saves it at once, so the old kaleidoscope flag cannot move it later. Version 2 added the
 * pattern, version 3 its arrangement and advanced values: normalizeLayout gives older saves
 * the starting ones.
 */
export function createLayoutStore(key: string): LayoutState {
	return createPersisted<LayoutState>({
		key,
		version: 3,
		initial: legacyLayout(kaleidoscope.enabled === true, telaProportion()),
		normalize: normalizeLayout,
		saveInitial: true
	});
}

export const layout = createLayoutStore('bettona-layout');

export function setLayoutMode(mode: LayoutMode) {
	if (LAYOUT_MODES.includes(mode)) layout.mode = mode;
}
export function setSingleSize(n: number) {
	layout.single.size = clampSize(n);
}
export function setSingleOffsetX(n: number) {
	layout.single.offsetX = clampOffset(n);
}
export function setSingleOffsetY(n: number) {
	layout.single.offsetY = clampOffset(n);
}
export function setPatternSize(n: number) {
	layout.pattern.size = clampSize(n);
}
export function setPatternSpacing(n: number) {
	layout.pattern.spacing = clampSpacing(n);
}
/** null: the vertical spacing follows the horizontal one. */
export function setPatternSpacingY(n: number | null) {
	layout.pattern.spacingY = n === null ? null : clampSpacing(n);
}
export function setPatternArrangement(arrangement: Arrangement) {
	if (ARRANGEMENTS.includes(arrangement)) layout.pattern.arrangement = arrangement;
}
export function setPatternRowShift(n: number) {
	layout.pattern.rowShift = clampRowShift(n);
}
export function setPatternMarkRotation(n: number) {
	layout.pattern.markRotation = wrapAngle(n);
}
export function setPatternRotation(n: number) {
	layout.pattern.rotation = wrapAngle(n);
}
export function setPatternOffsetX(n: number) {
	layout.pattern.offsetX = clampOffset(n);
}
export function setPatternOffsetY(n: number) {
	layout.pattern.offsetY = clampOffset(n);
}

/** Where the flat layouts draw the mark: Singolo's placement, or the pattern's central mark. */
export function layoutPlacement(): Placement {
	if (layout.mode === 'pattern') return { size: layout.pattern.size, offsetX: 0, offsetY: 0 };
	return { ...layout.single };
}
