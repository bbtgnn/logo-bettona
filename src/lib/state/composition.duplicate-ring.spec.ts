import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import {
	addRingWithCurve,
	colorMode,
	duplicateRing,
	renameRing,
	setRingIncrementOverride
} from '$lib/state/composition';
import { pathLibrary } from '$lib/state/path-library';

describe('duplicateRing', () => {
	beforeEach(() => {
		composition.rings = [];
		// duplicateRing calls applyColorMode(), which recomputes colors from the
		// mono/palette scheme. That's a separate concern (already exercised by
		// addRingWithCurve/reorderRings); set 'manual' so the dedicated `color`
		// field on the ring is what this test actually observes.
		colorMode.mode = 'manual';
		addRingWithCurve('builtin-0');
		addRingWithCurve('builtin-0');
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
			i === 0 ? { ...r, ringHeightOverride: 0.4, color: '#abc' } : r
		);
		duplicateRing(0);
		const clone = composition.rings[1];
		expect(clone.name).toBe('Corona 2');
		expect(clone.incrementOverride).toBe(3);
		expect(clone.ringHeightOverride).toBe(0.4);
		expect(clone.color).toBe('#abc');
	});

	it('the copy uses the same curves, adding none to the library', () => {
		const curves = pathLibrary.entries.length;
		composition.rings[0] = { ...composition.rings[0], arrivalCurveId: 'builtin-1', morphT: 0.5 };
		duplicateRing(0);
		expect(composition.rings[1]).toMatchObject({
			curveId: 'builtin-0',
			arrivalCurveId: 'builtin-1',
			morphT: 0.5
		});
		expect(pathLibrary.entries).toHaveLength(curves);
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
