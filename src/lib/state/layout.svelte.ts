import { clampOffset, clampSize, legacyMarkSize, type Placement } from '$lib/geometry/placement';
import { clampSpacing, type PatternParams } from '$lib/geometry/pattern';
import { kaleidoscope } from './kaleidoscope.svelte';
import { telaProportion } from './tela.svelte';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';

/**
 * The Layout: how the mark is laid out in the tela. Singolo places one mark (size and
 * offset); Pattern repeats it in a grid (size and spacing); Caleidoscopio mirrors it (its
 * parameters live in kaleidoscope.svelte.ts).
 */
export type LayoutMode = 'single' | 'pattern' | 'kaleidoscope';
export type LayoutState = { mode: LayoutMode; single: Placement; pattern: PatternParams };

const MODES: LayoutMode[] = ['single', 'pattern', 'kaleidoscope'];
const DEFAULT_SINGLE: Placement = { size: 1, offsetX: 0, offsetY: 0 };
const DEFAULT_PATTERN: PatternParams = { size: 0.25, spacing: 0.1 };

const numberOr = (value: unknown, fallback: number): number =>
	typeof value === 'number' ? value : fallback;

/** Saved data → a valid layout; each invalid or missing field takes its default. */
export function normalizeLayout(data: unknown): LayoutState {
	const d = isRecord(data) ? data : {};
	const s = isRecord(d.single) ? d.single : {};
	const p = isRecord(d.pattern) ? d.pattern : {};
	return {
		mode: MODES.includes(d.mode as LayoutMode) ? (d.mode as LayoutMode) : 'single',
		single: {
			size: clampSize(numberOr(s.size, DEFAULT_SINGLE.size)),
			offsetX: clampOffset(numberOr(s.offsetX, DEFAULT_SINGLE.offsetX)),
			offsetY: clampOffset(numberOr(s.offsetY, DEFAULT_SINGLE.offsetY))
		},
		pattern: {
			size: clampSize(numberOr(p.size, DEFAULT_PATTERN.size)),
			spacing: clampSpacing(numberOr(p.spacing, DEFAULT_PATTERN.spacing))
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
 * pattern: normalizeLayout gives a version 1 save its starting values.
 */
export function createLayoutStore(key: string): LayoutState {
	return createPersisted<LayoutState>({
		key,
		version: 2,
		initial: legacyLayout(kaleidoscope.enabled, telaProportion()),
		normalize: normalizeLayout,
		saveInitial: true
	});
}

export const layout = createLayoutStore('bettona-layout');

export function setLayoutMode(mode: LayoutMode) {
	if (MODES.includes(mode)) layout.mode = mode;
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

/** Where the flat layouts draw the mark: Singolo's placement, or the pattern's central mark. */
export function layoutPlacement(): Placement {
	if (layout.mode === 'pattern') return { size: layout.pattern.size, offsetX: 0, offsetY: 0 };
	return { ...layout.single };
}
