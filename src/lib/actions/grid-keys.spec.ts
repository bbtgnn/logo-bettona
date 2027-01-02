import { describe, expect, it } from 'vitest';
import { nextInGrid } from './grid-keys';

// Two groups, as the curves are: four to a row, then three to a row.
const row = (y: number, count: number, width: number) =>
	Array.from({ length: count }, (_, i) => ({ x: i * width, y, width, height: 50 }));
const boxes = [...row(0, 4, 60), ...row(60, 4, 60), ...row(150, 3, 80), ...row(210, 1, 80)];
const key = (name: string, more = {}) => ({
	key: name,
	shiftKey: false,
	altKey: false,
	ctrlKey: false,
	metaKey: false,
	...more
});
const from = (at: number, name: string) => nextInGrid(boxes, at, key(name));

describe('nextInGrid', () => {
	it('left and right go through the items in order, and stop at the ends', () => {
		expect([from(0, 'ArrowRight'), from(3, 'ArrowRight'), from(7, 'ArrowRight')]).toEqual([
			1, 4, 8
		]);
		expect([from(4, 'ArrowLeft'), from(0, 'ArrowLeft'), from(11, 'ArrowRight')]).toEqual([
			3, 0, 11
		]);
	});

	it('up and down go to the nearest item of the next row, whatever its width', () => {
		expect([from(1, 'ArrowDown'), from(5, 'ArrowUp')]).toEqual([5, 1]);
		expect([from(7, 'ArrowDown'), from(10, 'ArrowUp')]).toEqual([10, 7]);
		expect([from(10, 'ArrowDown'), from(2, 'ArrowUp'), from(11, 'ArrowDown')]).toEqual([11, 2, 11]);
	});

	it('Home and End go to the ends', () => {
		expect([from(5, 'Home'), from(5, 'End')]).toEqual([0, 11]);
	});

	it('leaves the other keys, and those of the browser, alone', () => {
		expect(from(5, 'Enter')).toBeNull();
		expect(nextInGrid(boxes, 5, key('ArrowLeft', { altKey: true }))).toBeNull();
		expect(nextInGrid(boxes, 5, key('Home', { metaKey: true }))).toBeNull();
	});
});
