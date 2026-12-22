import { isHexColor } from '$lib/color/apply';
import { activeScheme, colorMode, composition } from './composition';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';

/**
 * The composition background: its own saved setting, valid with every colour scheme.
 * Canvas, kaleidoscope and exports paint `color`; `include` says whether PNG and SVG
 * carry it (the canvas and the video always show it). The palette only proposes one.
 */
export type BackgroundState = { include: boolean; color: string };

const DEFAULT_BACKGROUND: BackgroundState = { include: true, color: '#ffffff' };

/** Saved data → a valid background; each invalid or missing field takes its default. */
export function normalizeBackground(data: unknown): BackgroundState {
	const d = isRecord(data) ? data : {};
	return {
		include: typeof d.include === 'boolean' ? d.include : DEFAULT_BACKGROUND.include,
		color: isHexColor(d.color) ? d.color : DEFAULT_BACKGROUND.color
	};
}

/**
 * The colour the app painted before the background was its own setting: the background
 * of the mono palette at the active index, in Tavolozza too, white when there is none.
 */
export function legacyBackgroundColor(): string {
	const color = composition.monochromePalettes[colorMode.palette]?.background;
	return isHexColor(color) ? color : DEFAULT_BACKGROUND.color;
}

/**
 * A saved background. With nothing saved yet it starts from what the app showed until
 * now, and saves it at once, so a later palette edit cannot change it.
 */
export function createBackgroundStore(key: string): BackgroundState {
	return createPersisted<BackgroundState>({
		key,
		version: 1,
		initial: { ...DEFAULT_BACKGROUND, color: legacyBackgroundColor() },
		normalize: normalizeBackground,
		saveInitial: true
	});
}

export const background = createBackgroundStore('composition-background');

export function setBackgroundColor(color: string): void {
	if (isHexColor(color)) background.color = color;
}

export function setIncludeBackground(include: boolean): void {
	background.include = include;
}

/** The background the active palette proposes; null in Tavolozza, whose palettes have none. */
export function paletteBackground(): string | null {
	const scheme = activeScheme();
	return scheme.mode === 'monochrome' ? scheme.palette.background : null;
}

export function useBackgroundFromPalette(): void {
	const color = paletteBackground();
	if (color !== null) setBackgroundColor(color);
}
