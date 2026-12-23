import type { AspectRatio } from '$lib/types';

/** The screen and social formats of the Tela, in pixels, in display order. */
export type ScreenFormatId = 'post-portrait' | 'post-square' | 'story' | 'landscape';
export type ScreenFormat = { id: ScreenFormatId; width: number; height: number };

export const SCREEN_FORMATS: ScreenFormat[] = [
	{ id: 'post-portrait', width: 1080, height: 1350 },
	{ id: 'post-square', width: 1080, height: 1080 },
	{ id: 'story', width: 1080, height: 1920 },
	{ id: 'landscape', width: 1920, height: 1080 }
];

/** Long side, in pixels, of a canvas in free proportions. */
export const FREE_LONG_SIDE = 1920;

const BY_RATIO: Partial<Record<AspectRatio, ScreenFormatId>> = {
	'1:1': 'post-square',
	'4:5': 'post-portrait',
	'9:16': 'story',
	'16:9': 'landscape'
};

/** The screen format with the same proportion as an old aspect ratio, or null. */
export function screenFormatForRatio(ratio: AspectRatio): ScreenFormatId | null {
	return BY_RATIO[ratio] ?? null;
}
