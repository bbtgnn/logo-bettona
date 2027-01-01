import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import { addRingWithCurve, setRingCopiesOverride } from '$lib/state/composition';

describe('setRingCopiesOverride', () => {
	beforeEach(() => {
		composition.rings = [];
		addRingWithCurve('builtin-0');
		addRingWithCurve('builtin-0');
	});

	it('copies of a ring stop at 360', () => {
		addRingWithCurve('builtin-0');
		setRingCopiesOverride(0, 999);
		expect(composition.rings[0].copiesOverride).toBe(360);
	});

	it('sets a numeric override on a ring (applies to the innermost ring too)', () => {
		setRingCopiesOverride(0, 12);
		expect(composition.rings[0].copiesOverride).toBe(12);
	});

	it('clears the override back to null', () => {
		setRingCopiesOverride(1, 12);
		setRingCopiesOverride(1, null);
		expect(composition.rings[1].copiesOverride).toBeNull();
	});

	it('clamps to a positive integer (copies must be >= 1)', () => {
		setRingCopiesOverride(0, 0);
		expect(composition.rings[0].copiesOverride).toBe(1);
		setRingCopiesOverride(0, 3.7);
		expect(composition.rings[0].copiesOverride).toBe(3);
	});
});
