/** How the rows of the pattern sit on each other: Griglia, Mattoni, Esagoni. */
export type Arrangement = 'grid' | 'bricks' | 'hexagons';
export const ARRANGEMENTS: Arrangement[] = ['grid', 'bricks', 'hexagons'];

/**
 * The Pattern layout: the same mark repeated over the tela. The step is the distance between
 * two marks side by side, or between two rows.
 */
export type PatternParams = {
	arrangement: Arrangement;
	/** Longest side of a mark as a share of the tela's short side (as in Singolo). */
	size: number;
	/**
	 * Empty space between two marks as a share of the mark's size, so the look does not change
	 * with the size. Horizontal; vertical too, unless `spacingY` has its own.
	 */
	spacing: number;
	spacingY: number | null;
	/** Mattoni only: how far one row in two moves, as a share of the step. */
	rowShift: number;
	/** Degrees, clockwise: each mark in its place. */
	markRotation: number;
	/** Degrees, clockwise: the whole pattern, marks included, around the centre of the tela. */
	rotation: number;
	/** Shares of the step, along the pattern's own directions. */
	offsetX: number;
	offsetY: number;
};

export const DEFAULT_PATTERN: PatternParams = {
	arrangement: 'grid',
	size: 0.25,
	spacing: 0.1,
	spacingY: null,
	rowShift: 0.5,
	markRotation: 0,
	rotation: 0,
	offsetX: 0,
	offsetY: 0
};

/** Typed values may go past the slider. */
export const SPACING_MAX = 2;
export const SPACING_SLIDER_MAX = 1;

export function clampSpacing(n: number): number {
	if (!Number.isFinite(n)) return 0;
	return Math.min(SPACING_MAX, Math.max(0, n));
}

export function clampRowShift(n: number): number {
	if (!Number.isFinite(n)) return DEFAULT_PATTERN.rowShift;
	return Math.min(1, Math.max(0, n));
}

/** An angle from 0 to 360. 360 stays: turning it into 0 would throw the slider back. */
export function wrapAngle(n: number): number {
	if (!Number.isFinite(n)) return 0;
	return n >= 0 && n <= 360 ? n : ((n % 360) + 360) % 360;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How much each mark is turned in the tela, in degrees. */
export function patternTurn(params: PatternParams): number {
	return params.rotation + params.markRotation;
}

// A mark that only touches the edge shows nothing, whatever the rounding says.
const TOUCH = 1e-6;
// In Esagoni the rows come closer, so that the marks above and below are one step away too.
const HEXAGON_ROW = Math.sqrt(3) / 2;

/**
 * Where the marks go, row by row, as offsets from the centre of the frame: every mark that
 * shows inside it, the last ones cut by the edges. Without an offset one mark is centred.
 */
export function patternOffsets(
	frame: { width: number; height: number },
	params: PatternParams
): { x: number; y: number }[] {
	const { arrangement, spacing, offsetX, offsetY } = params;
	const side = Math.min(frame.width, frame.height) * params.size;
	const stepX = side * (1 + spacing);
	const stepY =
		side * (1 + (params.spacingY ?? spacing)) * (arrangement === 'hexagons' ? HEXAGON_ROW : 1);
	const oddShift = { grid: 0, bricks: params.rowShift, hexagons: 0.5 }[arrangement];

	// A mark shows while its centre is within the frame grown by half the box of its square.
	const turn = radians(patternTurn(params));
	const half = (side / 2) * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn)));
	const reachX = frame.width / 2 + half - TOUCH;
	const reachY = frame.height / 2 + half - TOUCH;

	// The same area seen from the pattern's own axes: the rows and columns worth trying.
	const cos = Math.cos(radians(params.rotation));
	const sin = Math.sin(radians(params.rotation));
	const alongX = reachX * Math.abs(cos) + reachY * Math.abs(sin);
	const alongY = reachX * Math.abs(sin) + reachY * Math.abs(cos);

	const offsets: { x: number; y: number }[] = [];
	const lastRow = alongY / stepY - offsetY;
	for (let row = Math.ceil(-alongY / stepY - offsetY); row <= lastRow; row++) {
		const v = (row + offsetY) * stepY;
		const shift = offsetX + (row % 2 === 0 ? 0 : oddShift);
		const lastColumn = alongX / stepX - shift;
		for (let column = Math.ceil(-alongX / stepX - shift); column <= lastColumn; column++) {
			const u = (column + shift) * stepX;
			const x = u * cos - v * sin;
			const y = u * sin + v * cos;
			if (Math.abs(x) < reachX && Math.abs(y) < reachY) offsets.push({ x, y });
		}
	}
	return offsets;
}
