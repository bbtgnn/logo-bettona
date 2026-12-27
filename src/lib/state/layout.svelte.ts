import { clampOffset, clampSize, legacyMarkSize, type Placement } from '$lib/geometry/placement';
import { kaleidoscope } from './kaleidoscope.svelte';
import { telaProportion } from './tela.svelte';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';

/**
 * The Layout: how the mark is laid out in the tela. Singolo places one mark (size and
 * offset); Caleidoscopio repeats it (its parameters live in kaleidoscope.svelte.ts).
 */
export type LayoutMode = 'single' | 'kaleidoscope';
export type LayoutState = { mode: LayoutMode; single: Placement };

const MODES: LayoutMode[] = ['single', 'kaleidoscope'];
const DEFAULT_SINGLE: Placement = { size: 1, offsetX: 0, offsetY: 0 };

const numberOr = (value: unknown, fallback: number): number =>
	typeof value === 'number' ? value : fallback;

/** Saved data → a valid layout; each invalid or missing field takes its default. */
export function normalizeLayout(data: unknown): LayoutState {
	const d = isRecord(data) ? data : {};
	const s = isRecord(d.single) ? d.single : {};
	return {
		mode: MODES.includes(d.mode as LayoutMode) ? (d.mode as LayoutMode) : 'single',
		single: {
			size: clampSize(numberOr(s.size, DEFAULT_SINGLE.size)),
			offsetX: clampOffset(numberOr(s.offsetX, DEFAULT_SINGLE.offsetX)),
			offsetY: clampOffset(numberOr(s.offsetY, DEFAULT_SINGLE.offsetY))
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
		single: { size: legacyMarkSize(proportion), offsetX: 0, offsetY: 0 }
	};
}

/**
 * A saved layout. With nothing saved yet it starts from what the app showed until now and
 * saves it at once, so the old kaleidoscope flag cannot move it later.
 */
export function createLayoutStore(key: string): LayoutState {
	return createPersisted<LayoutState>({
		key,
		version: 1,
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

/** A plain copy of the Singolo placement, for the render. */
export function singlePlacement(): Placement {
	return { ...layout.single };
}
