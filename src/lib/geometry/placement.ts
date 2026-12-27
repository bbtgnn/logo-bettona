import { proportionToCanvasSize } from './aspect-ratio';

/**
 * Where a flat layout puts the mark in the tela (Singolo's placement, or Pattern's central
 * mark): its longest side as a share of the tela's short side, and its centre moved by a
 * share of the tela's width and height (X positive = right, Y positive = down).
 */
export type Placement = { size: number; offsetX: number; offsetY: number };

export const SIZE_MIN = 0.1;
/** Typed values may go past the slider: the edges crop the mark, like a poster bleed. */
export const SIZE_MAX = 2;
export const SIZE_SLIDER_MAX = 1;
export const OFFSET_LIMIT = 0.5;

// The padding the mark had in the 600 px canvas before it could be placed.
const LEGACY_PADDING = 32;
const LEGACY_LONG_SIDE = 600;

export function clampSize(n: number): number {
	if (!Number.isFinite(n)) return 1;
	return Math.min(SIZE_MAX, Math.max(SIZE_MIN, n));
}

export function clampOffset(n: number): number {
	if (!Number.isFinite(n)) return 0;
	return Math.min(OFFSET_LIMIT, Math.max(-OFFSET_LIMIT, n));
}

/**
 * The square the mark is fitted into, and its centre. Without a placement: the viewport's
 * short side less the padding on both sides, centred (Anelli, previews, the kaleidoscope tile).
 */
export function markFrame(
	viewport: { width: number; height: number; padding?: number },
	placement?: Placement
): { side: number; centerX: number; centerY: number } {
	const { width, height } = viewport;
	if (!placement) {
		const padding = viewport.padding ?? LEGACY_PADDING;
		return { side: Math.min(width, height) - padding * 2, centerX: width / 2, centerY: height / 2 };
	}
	return {
		side: Math.min(width, height) * placement.size,
		centerX: width / 2 + placement.offsetX * width,
		centerY: height / 2 + placement.offsetY * height
	};
}

/** The size the mark had in a tela of this proportion before it could be placed. */
export function legacyMarkSize(proportion: { width: number; height: number }): number {
	const canvas = proportionToCanvasSize(proportion.width, proportion.height, LEGACY_LONG_SIDE);
	const short = Math.min(canvas.width, canvas.height);
	return (short - LEGACY_PADDING * 2) / short;
}
