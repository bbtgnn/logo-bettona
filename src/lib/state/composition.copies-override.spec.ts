import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import { addRingWithPath, setRingCopiesOverride } from '$lib/state/composition';
import type { Path } from '$lib/types';

const P: Path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

describe('setRingCopiesOverride', () => {
	beforeEach(() => {
		composition.rings = [];
		addRingWithPath(P);
		addRingWithPath(P);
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
