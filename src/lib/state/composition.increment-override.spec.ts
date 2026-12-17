import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import { addRingWithCurve, setRingIncrementOverride } from '$lib/state/composition';

describe('setRingIncrementOverride', () => {
	beforeEach(() => {
		composition.rings = [];
		addRingWithCurve('builtin-0');
		addRingWithCurve('builtin-0');
	});

	it('sets a numeric override on a ring', () => {
		setRingIncrementOverride(1, 4);
		expect(composition.rings[1].incrementOverride).toBe(4);
	});

	it('clears the override back to null', () => {
		setRingIncrementOverride(1, 4);
		setRingIncrementOverride(1, null);
		expect(composition.rings[1].incrementOverride).toBeNull();
	});
});
