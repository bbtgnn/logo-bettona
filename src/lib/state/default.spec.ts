import { describe, it, expect } from 'vitest';
import { BUILTIN_CURVES } from './builtin-curves';
import { DEFAULT_COMPOSITION, DEFAULT_RING_PATH } from './default';
import { resolveRing } from './ring-curves';

describe('DEFAULT_COMPOSITION', () => {
	it('starts with an empty mark', () => {
		expect(DEFAULT_COMPOSITION.rings).toEqual([]);
		expect(DEFAULT_COMPOSITION).toMatchObject({ copies: 8, baseRadius: 5, ringIncrement: 2 });
	});

	it('keeps the default arc as base curve 11, for converted saves', () => {
		const ring = {
			id: 'r',
			color: '#000000',
			curveId: 'builtin-10',
			arrivalCurveId: null,
			morphT: 0,
			ringHeight: 0.12
		};
		expect(resolveRing(ring, BUILTIN_CURVES).templatePath).toEqual(DEFAULT_RING_PATH);
	});

	it('seeds the global copies default at 8', () => {
		expect(DEFAULT_COMPOSITION.copies).toBe(8);
	});
});
