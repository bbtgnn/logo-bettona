import { describe, expect, it } from 'vitest';
import { fitFrame, frameHolds } from './editor-frame';

describe('fitFrame', () => {
	const wide = { x: 20, y: 70, width: 160, height: 30 };

	it('is the square centred on the curve', () => {
		expect(fitFrame(wide, wide)).toEqual({ x: 20, y: 5, side: 160 });
	});

	it('does not change for handles that stay inside it', () => {
		expect(fitFrame(wide, { x: 20, y: 10, width: 160, height: 150 })).toEqual({
			x: 20,
			y: 5,
			side: 160
		});
	});

	it('grows to the handles when one would be outside it', () => {
		expect(fitFrame(wide, { x: 20, y: -100, width: 160, height: 200 })).toEqual({
			x: 0,
			y: -100,
			side: 200
		});
	});

	it('fits a tiny curve, and gives a point a side to be seen in', () => {
		const tiny = { x: 0, y: 0, width: 0.5, height: 0.1 };
		expect(fitFrame(tiny, tiny).side).toBe(0.5);
		const point = { x: 3, y: 4, width: 0, height: 0 };
		expect(fitFrame(point, point)).toEqual({ x: 2.5, y: 3.5, side: 1 });
	});
});

describe('frameHolds', () => {
	const frame = { x: 0, y: -50, side: 200 };

	it('holds the points inside it and on its edge', () => {
		expect(
			frameHolds(frame, [
				{ x: 0, y: -50 },
				{ x: 200, y: 150 },
				{ x: 100, y: 0 }
			])
		).toBe(true);
	});

	it('allows for rounding, not for a point outside', () => {
		expect(frameHolds(frame, [{ x: 200 + 1e-9, y: 0 }])).toBe(true);
		for (const point of [
			{ x: -1, y: 0 },
			{ x: 201, y: 0 },
			{ x: 0, y: -51 },
			{ x: 0, y: 151 }
		]) {
			expect(frameHolds(frame, [{ x: 100, y: 0 }, point])).toBe(false);
		}
	});
});
