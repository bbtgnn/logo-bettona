import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import { addRingWithCurve, renameRing } from '$lib/state/composition';

describe('renameRing', () => {
	beforeEach(() => {
		composition.rings = [];
		addRingWithCurve('builtin-0');
	});

	it('stores a trimmed custom name', () => {
		renameRing(0, '  Corona  ');
		expect(composition.rings[0].name).toBe('Corona');
	});

	it('stores empty string when cleared', () => {
		renameRing(0, 'X');
		renameRing(0, '   ');
		expect(composition.rings[0].name).toBe('');
	});
});
