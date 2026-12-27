import { describe, expect, it } from 'vitest';
import { clampSpacing, patternOffsets } from './pattern';

const columns = (o: { x: number }[]) => [...new Set(o.map((p) => p.x))].sort((a, b) => a - b);
const rows = (o: { y: number }[]) => [...new Set(o.map((p) => p.y))].sort((a, b) => a - b);
const SQUARE = { width: 600, height: 600 };

describe('patternOffsets', () => {
	it('repeats around the centre at a constant step', () => {
		const o = patternOffsets(SQUARE, { size: 0.25, spacing: 0.1 });
		expect(o).toHaveLength(25);
		expect(columns(o).map(Math.round)).toEqual([-330, -165, 0, 165, 330]);
		expect(rows(o).map(Math.round)).toEqual([-330, -165, 0, 165, 330]);
	});

	it('fills the long side with the step of the short side', () => {
		const o = patternOffsets({ width: 338, height: 600 }, { size: 0.1, spacing: 0 });
		expect(columns(o)).toHaveLength(11);
		expect(rows(o)).toHaveLength(19);
	});

	it('leaves no gap at the edges', () => {
		for (const size of [0.1, 0.33, 0.5, 0.9]) {
			for (const spacing of [0, 0.1, 1]) {
				const side = 600 * size;
				const last = Math.max(...patternOffsets(SQUARE, { size, spacing }).map((p) => p.x));
				// The next mark would start past the edge.
				expect(last + side * (1 + spacing) - side / 2).toBeGreaterThanOrEqual(300 - 1e-6);
			}
		}
	});

	it('is a single mark when the next ones fall outside', () => {
		expect(patternOffsets(SQUARE, { size: 1, spacing: 0 })).toEqual([{ x: 0, y: 0 }]);
		expect(patternOffsets(SQUARE, { size: 2, spacing: 2 })).toEqual([{ x: 0, y: 0 }]);
	});
});

describe('clampSpacing', () => {
	it('keeps the spacing within its limits', () => {
		expect([-0.1, 9, Number.NaN, 0.3].map(clampSpacing)).toEqual([0, 2, 0, 0.3]);
	});
});
