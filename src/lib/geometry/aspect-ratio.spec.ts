import { describe, it, expect } from 'vitest';
import {
	longSideIn,
	proportionToCanvasSize,
	ratioToCanvasSize,
	ASPECT_RATIOS
} from './aspect-ratio';

describe('ratioToCanvasSize (longSide 600)', () => {
	it('1:1 → 600×600', () => {
		expect(ratioToCanvasSize('1:1', 600)).toEqual({ width: 600, height: 600 });
	});
	it('16:9 → 600×338 (long side on width)', () => {
		expect(ratioToCanvasSize('16:9', 600)).toEqual({ width: 600, height: 338 });
	});
	it('9:16 → 338×600 (long side on height)', () => {
		expect(ratioToCanvasSize('9:16', 600)).toEqual({ width: 338, height: 600 });
	});
	it('3:4 → 450×600, 4:3 → 600×450', () => {
		expect(ratioToCanvasSize('3:4', 600)).toEqual({ width: 450, height: 600 });
		expect(ratioToCanvasSize('4:3', 600)).toEqual({ width: 600, height: 450 });
	});
	it('4:5 → 480×600, 5:4 → 600×480', () => {
		expect(ratioToCanvasSize('4:5', 600)).toEqual({ width: 480, height: 600 });
		expect(ratioToCanvasSize('5:4', 600)).toEqual({ width: 600, height: 480 });
	});
	it('exposes all 7 presets in order', () => {
		expect(ASPECT_RATIOS).toEqual(['1:1', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9']);
	});
});

describe('proportionToCanvasSize', () => {
	it('caps the longer side and rounds the shorter one', () => {
		expect(proportionToCanvasSize(210, 297, 3508)).toEqual({ width: 2480, height: 3508 });
		expect(proportionToCanvasSize(16, 9, 1600)).toEqual({ width: 1600, height: 900 });
	});

	it('ratioToCanvasSize delegates to it', () => {
		expect(ratioToCanvasSize('1:1', 600)).toEqual({ width: 600, height: 600 });
	});
});

describe('longSideIn', () => {
	it('is the longest side of the largest box of that proportion in the room', () => {
		expect(longSideIn({ width: 960, height: 803 }, { width: 1, height: 1 })).toBe(803);
		expect(longSideIn({ width: 960, height: 803 }, { width: 16, height: 9 })).toBe(960);
		expect(longSideIn({ width: 358, height: 283 }, { width: 9, height: 16 })).toBe(283);
		expect(longSideIn({ width: 300, height: 900 }, { width: 210, height: 297 })).toBe(424);
	});

	it('is 600 where there is no room, as while the canvas is hidden', () => {
		expect(longSideIn({ width: 0, height: 0 }, { width: 1, height: 1 })).toBe(600);
	});
});
