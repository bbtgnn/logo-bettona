import { describe, it, expect } from 'vitest';
import { ringExceptionCount, ringsWithException } from './ring-exceptions';
import type { RingBase } from '$lib/types';

const base: RingBase = { id: 'r', color: '#000' } as RingBase;

describe('ringExceptionCount', () => {
	it('counts nothing on a plain ring', () => {
		expect(ringExceptionCount(base, 1)).toBe(0);
	});

	it('counts each override that is set', () => {
		expect(
			ringExceptionCount(
				{
					...base,
					copiesOverride: 6,
					ringHeightOverride: 0.3,
					colorOverride: '#f00',
					incrementOverride: 2
				},
				1
			)
		).toBe(4);
	});

	it('ignores spacing on the innermost ring', () => {
		expect(ringExceptionCount({ ...base, incrementOverride: 2 }, 0)).toBe(0);
	});

	it('treats null as inherited', () => {
		expect(ringExceptionCount({ ...base, copiesOverride: null, colorOverride: null }, 2)).toBe(0);
	});
});

describe('ringsWithException', () => {
	const rings = [
		{ ...base, incrementOverride: 2, ringHeightOverride: 0.2 },
		{ ...base, incrementOverride: 0, copiesOverride: 6 },
		{ ...base, colorOverride: '#f00', copiesOverride: null },
		{ ...base, incrementOverride: 3, copiesOverride: 8 }
	];

	it('gives the rings with a value of their own, inside out', () => {
		expect(ringsWithException(rings, 'copies')).toEqual([1, 3]);
		expect(ringsWithException(rings, 'height')).toEqual([0]);
	});

	it('never counts the spacing of the innermost ring', () => {
		expect(ringsWithException(rings, 'spacing')).toEqual([1, 3]);
		expect(ringsWithException(rings.slice(0, 1), 'spacing')).toEqual([]);
	});
});
