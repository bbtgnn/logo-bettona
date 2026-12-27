/**
 * The Pattern layout: the same mark repeated in a grid. `size` is the longest side of a mark
 * as a share of the tela's short side (as in Singolo); `spacing` is the empty space between
 * two marks as a share of the mark's size, so the look does not change with the size.
 */
export type PatternParams = { size: number; spacing: number };

/** Typed values may go past the slider. */
export const SPACING_MAX = 2;
export const SPACING_SLIDER_MAX = 1;

export function clampSpacing(n: number): number {
	if (!Number.isFinite(n)) return 0;
	return Math.min(SPACING_MAX, Math.max(0, n));
}

/**
 * Where the marks go, row by row, as offsets from the centre of the frame. One mark is
 * centred, the others repeat around it at the same step across and down, as far as they
 * still show inside the frame: the edges cut the last ones.
 */
export function patternOffsets(
	frame: { width: number; height: number },
	params: PatternParams
): { x: number; y: number }[] {
	const side = Math.min(frame.width, frame.height) * params.size;
	const step = side * (1 + params.spacing);
	const along = (length: number): number[] => {
		const perSide = Math.max(0, Math.ceil((length / 2 + side / 2) / step) - 1);
		return Array.from({ length: perSide * 2 + 1 }, (_, i) => (i - perSide) * step);
	};
	const columns = along(frame.width);
	return along(frame.height).flatMap((y) => columns.map((x) => ({ x, y })));
}
