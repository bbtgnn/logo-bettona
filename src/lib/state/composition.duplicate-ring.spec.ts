import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import {
	addRingWithPath,
	colorMode,
	duplicateRing,
	renameRing,
	setRingIncrementOverride
} from '$lib/state/composition';
import type { Path } from '$lib/types';

const P: Path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

describe('duplicateRing', () => {
	beforeEach(() => {
		composition.rings = [];
		// duplicateRing calls applyColorMode(), which recomputes colors from the
		// mono/palette scheme. That's a separate concern (already exercised by
		// addRingWithPath/reorderRings); set 'manual' so the dedicated `color`
		// field on the ring is what this test actually observes.
		colorMode.mode = 'manual';
		addRingWithPath(P);
		addRingWithPath(P);
	});

	it('inserts a clone right after the source with a new id', () => {
		const sourceId = composition.rings[0].id;
		duplicateRing(0);
		expect(composition.rings).toHaveLength(3);
		expect(composition.rings[1].id).not.toBe(sourceId);
	});

	it('clones dedicated params and the increment override', () => {
		renameRing(0, 'Corona');
		setRingIncrementOverride(0, 3);
		composition.rings = composition.rings.map((r, i) =>
			i === 0 ? { ...r, ringHeight: 0.4, color: '#abc' } : r
		);
		duplicateRing(0);
		const clone = composition.rings[1];
		expect(clone.name).toBe('Corona 2');
		expect(clone.incrementOverride).toBe(3);
		expect(clone.ringHeight).toBe(0.4);
		expect(clone.color).toBe('#abc');
	});

	it('deep-copies the template path (no shared reference)', () => {
		duplicateRing(0);
		expect(composition.rings[1].templatePath).toEqual(composition.rings[0].templatePath);
		expect(composition.rings[1].templatePath).not.toBe(composition.rings[0].templatePath);
	});

	it('does not inherit transient wave/zoneDrive runtime state from the source', () => {
		composition.rings = composition.rings.map((r, i) =>
			i === 0
				? {
						...r,
						wave: { amplitude: 0.5, crests: 2, phase: 0 },
						zoneDrive: { bassPush: 1, midPush: 0, trebleRetract: 0, trebleVibrate: 0 }
					}
				: r
		);
		duplicateRing(0);
		const clone = composition.rings[1];
		expect(clone.wave).toBeFalsy();
		expect(clone.zoneDrive).toBeFalsy();
	});

	it('gives the copy of a named ring the next free name, so the two can be told apart', () => {
		composition.rings = [{ ...composition.rings[0], name: 'Petali' }];
		duplicateRing(0);
		duplicateRing(0);
		expect(composition.rings.map((r) => r.name)).toEqual(['Petali', 'Petali 3', 'Petali 2']);
		// Copying the numbered copy continues the series.
		duplicateRing(2);
		expect(composition.rings[3].name).toBe('Petali 4');
	});

	it('keeps a number that belongs to the name, and leaves unnamed rings unnamed', () => {
		composition.rings = [{ ...composition.rings[0], name: 'Corona 2026' }];
		duplicateRing(0);
		expect(composition.rings[1].name).toBe('Corona 2026 2');
		composition.rings = [{ ...composition.rings[0], name: '  ' }];
		duplicateRing(0);
		expect(composition.rings[1].name?.trim()).toBeFalsy();
	});
});
