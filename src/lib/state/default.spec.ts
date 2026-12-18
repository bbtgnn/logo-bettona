import { describe, it, expect } from 'vitest';
import { BUILTIN_CURVES } from './builtin-curves';
import { DEFAULT_COMPOSITION, DEFAULT_RING_PATH } from './default';
import { resolveRing } from './ring-curves';

describe('DEFAULT_COMPOSITION', () => {
	it('seeds exactly one ring on the default curve', () => {
		expect(DEFAULT_COMPOSITION.rings).toHaveLength(1);
	});

	it('seeds the ring with the default arc as its primary curve, no morph', () => {
		const ring = DEFAULT_COMPOSITION.rings[0];
		expect(resolveRing(ring, BUILTIN_CURVES).templatePath).toEqual(DEFAULT_RING_PATH);
		expect(ring.arrivalCurveId).toBeNull();
		expect(ring.morphT).toBe(0);
	});

	it('seeds the global copies default at 8', () => {
		expect(DEFAULT_COMPOSITION.copies).toBe(8);
	});
});
