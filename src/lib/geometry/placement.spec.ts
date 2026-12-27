import { describe, expect, it } from 'vitest';
import { clampOffset, clampSize, legacyMarkSize, markFrame } from './placement';

describe('markFrame', () => {
	it('without a placement keeps the padding fit, centred', () => {
		expect(markFrame({ width: 600, height: 600 })).toEqual({
			side: 536,
			centerX: 300,
			centerY: 300
		});
	});

	it('with a placement takes a share of the short side and moves the centre', () => {
		expect(
			markFrame({ width: 1080, height: 1920 }, { size: 0.5, offsetX: 0.1, offsetY: -0.25 })
		).toEqual({ side: 540, centerX: 648, centerY: 480 });
	});
});

describe('legacyMarkSize', () => {
	it('is the share of the short side the mark has on the 600 px canvas', () => {
		expect(legacyMarkSize({ width: 1, height: 1 })).toBeCloseTo(536 / 600, 10);
		expect(legacyMarkSize({ width: 1080, height: 1350 })).toBeCloseTo(416 / 480, 10);
		expect(legacyMarkSize({ width: 1080, height: 1920 })).toBeCloseTo(274 / 338, 10);
	});
});

describe('clamps', () => {
	it('keeps the size between 10 % and 200 %', () => {
		expect(clampSize(1.5)).toBe(1.5);
		expect(clampSize(5)).toBe(2);
		expect(clampSize(0.03)).toBe(0.1);
		expect(clampSize(Number.NaN)).toBe(1);
	});

	it('keeps the offset within half the tela', () => {
		expect(clampOffset(0.8)).toBe(0.5);
		expect(clampOffset(-0.8)).toBe(-0.5);
		expect(clampOffset(Number.NaN)).toBe(0);
	});
});
