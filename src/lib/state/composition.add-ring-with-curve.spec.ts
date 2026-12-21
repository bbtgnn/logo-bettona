import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import { addRingWithCurve, newRing } from '$lib/state/composition';

describe('addRingWithCurve', () => {
	beforeEach(() => {
		composition.rings = [];
	});

	it('appends a ring that uses the given curve, without a morph', () => {
		addRingWithCurve('builtin-3');
		expect(composition.rings).toHaveLength(1);
		expect(composition.rings[0]).toMatchObject({
			curveId: 'builtin-3',
			arrivalCurveId: null,
			morphT: 0
		});
		expect(composition.rings[0].ringHeightOverride ?? null).toBeNull();
		expect(typeof composition.rings[0].id).toBe('string');
	});

	it('appends without dropping existing rings', () => {
		addRingWithCurve('builtin-3');
		addRingWithCurve('builtin-3');
		expect(composition.rings).toHaveLength(2);
		expect(composition.rings[0].id).not.toBe(composition.rings[1].id);
	});

	it('a new ring has the shared new-ring values', () => {
		addRingWithCurve('builtin-3');
		const { id, ...values } = newRing('builtin-3');
		expect(typeof id).toBe('string');
		expect(composition.rings[0]).toMatchObject(values);
	});
});
