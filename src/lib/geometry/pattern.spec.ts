import { describe, expect, it } from 'vitest';
import {
	clampRowShift,
	clampSpacing,
	DEFAULT_PATTERN,
	patternOffsets,
	wrapAngle,
	type Arrangement,
	type PatternParams
} from './pattern';

type Offset = { x: number; y: number };
const at = (p: Partial<PatternParams>): PatternParams => ({ ...DEFAULT_PATTERN, ...p });
const columns = (o: Offset[]) => [...new Set(o.map((p) => p.x))].sort((a, b) => a - b);
const rows = (o: Offset[]) => [...new Set(o.map((p) => p.y))].sort((a, b) => a - b);
const near = (o: Offset[], x: number, y: number) =>
	o.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-6);
const SQUARE = { width: 600, height: 600 };
/** 25 % of 600 plus 10 % of that. */
const STEP = 165;

describe('patternOffsets', () => {
	it('repeats around the centre at a constant step', () => {
		const o = patternOffsets(SQUARE, at({}));
		expect(o).toHaveLength(25);
		expect(columns(o).map(Math.round)).toEqual([-330, -165, 0, 165, 330]);
		expect(rows(o).map(Math.round)).toEqual([-330, -165, 0, 165, 330]);
	});

	it('fills the long side with the step of the short side', () => {
		const o = patternOffsets({ width: 338, height: 600 }, at({ size: 0.1, spacing: 0 }));
		expect(columns(o)).toHaveLength(11);
		expect(rows(o)).toHaveLength(19);
	});

	it('is a single mark when the next ones fall outside', () => {
		expect(patternOffsets(SQUARE, at({ size: 1, spacing: 0 }))).toEqual([{ x: 0, y: 0 }]);
		expect(patternOffsets(SQUARE, at({ size: 2, spacing: 2 }))).toEqual([{ x: 0, y: 0 }]);
	});

	it('Mattoni shifts one row in two by half a step', () => {
		const o = patternOffsets(SQUARE, at({ arrangement: 'bricks' }));
		expect(near(o, 0, 0)).toBe(true);
		expect(near(o, STEP / 2, STEP) && near(o, -STEP / 2, STEP)).toBe(true);
		expect(near(o, 0, 2 * STEP)).toBe(true);
	});

	it('Mattoni takes another row shift; Griglia and Esagoni ignore it', () => {
		const shifted = patternOffsets(SQUARE, at({ arrangement: 'bricks', rowShift: 0.25 }));
		expect(near(shifted, STEP / 4, STEP)).toBe(true);
		for (const arrangement of ['grid', 'hexagons'] as const) {
			expect(patternOffsets(SQUARE, at({ arrangement, rowShift: 0.25 }))).toEqual(
				patternOffsets(SQUARE, at({ arrangement }))
			);
		}
	});

	it('Esagoni gives each mark six neighbours at the same distance', () => {
		const o = patternOffsets(SQUARE, at({ arrangement: 'hexagons' }));
		const distances = o.map((p) => Math.hypot(p.x, p.y)).sort((a, b) => a - b);
		expect(distances.slice(1, 7).every((d) => Math.abs(d - STEP) < 1e-6)).toBe(true);
		expect(distances[7]).toBeGreaterThan(STEP * 1.5);
	});

	it('the vertical spacing can differ', () => {
		const o = patternOffsets(SQUARE, at({ spacingY: 1 }));
		expect(near(o, STEP, 0) && near(o, 0, 300)).toBe(true);
		expect(near(o, 0, STEP)).toBe(false);
	});

	it('an offset of half a step puts the centre between four marks', () => {
		const o = patternOffsets(SQUARE, at({ offsetX: 0.5, offsetY: 0.5 }));
		expect(o).toHaveLength(16);
		for (const x of [-1, 1]) {
			for (const y of [-1, 1]) expect(near(o, (x * STEP) / 2, (y * STEP) / 2)).toBe(true);
		}
	});

	it('rotation turns the grid clockwise around the centre', () => {
		const o = patternOffsets(SQUARE, at({ rotation: 30 }));
		// The canvas has Y pointing down: clockwise is towards positive Y.
		expect(near(o, STEP * Math.cos(Math.PI / 6), STEP * Math.sin(Math.PI / 6))).toBe(true);
	});

	/** Every mark of a pattern far larger than the frame, kept when its turned square shows. */
	function bruteForce(frame: { width: number; height: number }, p: PatternParams): Offset[] {
		const side = Math.min(frame.width, frame.height) * p.size;
		const stepX = side * (1 + p.spacing);
		const stepY =
			side * (1 + (p.spacingY ?? p.spacing)) * (p.arrangement === 'hexagons' ? Math.sqrt(0.75) : 1);
		const shift = { grid: 0, bricks: p.rowShift, hexagons: 0.5 }[p.arrangement];
		const rad = (deg: number) => (deg * Math.PI) / 180;
		const turn = (x: number, y: number, a: number) => ({
			x: x * Math.cos(a) - y * Math.sin(a),
			y: x * Math.sin(a) + y * Math.cos(a)
		});
		const corners = [-1, 1].flatMap((x) =>
			[-1, 1].map((y) => turn((x * side) / 2, (y * side) / 2, rad(p.rotation + p.markRotation)))
		);
		const reachX = Math.max(...corners.map((c) => c.x));
		const reachY = Math.max(...corners.map((c) => c.y));
		const out: Offset[] = [];
		for (let r = -60; r <= 60; r++) {
			for (let k = -60; k <= 60; k++) {
				const o = turn(
					(k + p.offsetX + (Math.abs(r) % 2) * shift) * stepX,
					(r + p.offsetY) * stepY,
					rad(p.rotation)
				);
				if (
					Math.abs(o.x) < frame.width / 2 + reachX - 1e-6 &&
					Math.abs(o.y) < frame.height / 2 + reachY - 1e-6
				) {
					out.push(o);
				}
			}
		}
		return out;
	}

	it.each(['grid', 'bricks', 'hexagons'] satisfies Arrangement[])(
		'%s: returns every mark that shows, and no other',
		(arrangement) => {
			for (const frame of [SQUARE, { width: 338, height: 600 }, { width: 600, height: 338 }]) {
				for (const rotation of [0, 17, 45, 90, 200]) {
					for (const markRotation of [0, 45]) {
						for (const [offsetX, offsetY] of [
							[0, 0],
							[0.3, -0.5]
						]) {
							for (const size of [0.1, 0.4]) {
								const p = at({ arrangement, rotation, markRotation, offsetX, offsetY, size });
								const sorted = (o: Offset[]) =>
									o.map(({ x, y }) => `${(x + 1000).toFixed(3)} ${(y + 1000).toFixed(3)}`).sort();
								const expected = sorted(bruteForce(frame, p));
								expect(expected.length).toBeGreaterThan(0);
								expect(sorted(patternOffsets(frame, p))).toEqual(expected);
							}
						}
					}
				}
			}
		}
	);
});

describe('limits', () => {
	it('keeps spacing and row shift within their limits', () => {
		expect([-0.1, 9, Number.NaN, 0.3].map(clampSpacing)).toEqual([0, 2, 0, 0.3]);
		expect([-1, 1.5, Number.NaN, 0.3].map(clampRowShift)).toEqual([0, 1, 0.5, 0.3]);
	});

	it('wraps angles, and keeps 360 at the end of the slider', () => {
		expect([-15, 400, 360, 0, Number.NaN].map(wrapAngle)).toEqual([345, 40, 360, 0, 0]);
	});
});
