import { describe, expect, it } from 'vitest';
import { nearest, reaches, reachOf } from './reach';

describe('reaches', () => {
	it('is the whole reach, or half the way to a neighbour that is closer than that', () => {
		expect(reaches([0, 0.1, 1], 200, 22)).toEqual([
			{ before: 22, after: 10 },
			{ before: 10, after: 22 },
			{ before: 22, after: 22 }
		]);
	});

	it('leaves a side to each of two handles in the same place', () => {
		expect(reaches([0.5, 0.5], 200, 22)).toEqual([
			{ before: 22, after: 0 },
			{ before: 0, after: 22 }
		]);
	});
});

describe('nearest', () => {
	const a = { x: 0, y: 0, name: 'a' };
	const b = { x: 15, y: 0, name: 'b' };

	it('is the closest point within reach', () => {
		expect(nearest([a, b], { x: 7, y: 0 }, 22)).toBe(a);
		expect(nearest([a, b], { x: 8, y: 0 }, 22)).toBe(b);
		expect(nearest([a, b], { x: 15, y: 22 }, 22)).toBe(b);
	});

	it('is nothing when none is in reach', () => {
		expect(nearest([a, b], { x: 15, y: 23 }, 22)).toBeNull();
		expect(nearest([], { x: 0, y: 0 }, 22)).toBeNull();
	});

	it('is the last of two at the same distance', () => {
		const over = { x: 0, y: 0, name: 'over' };
		expect(nearest([a, over], { x: 3, y: 0 }, 22)).toBe(over);
	});
});

it('a finger reaches further than a mouse or a pen', () => {
	expect(['touch', 'mouse', 'pen'].map(reachOf)).toEqual([22, 12, 12]);
});
