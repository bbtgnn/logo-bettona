import { describe, it, expect } from 'vitest';
import { ringExceptionCount } from './ring-exceptions';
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
