import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Composition, Ring } from '$lib/types';

const initialComposition: Composition = {
	baseRadius: 100,
	ringIncrement: 50,
	copies: 8,
	ringHeight: 0.12,
	aspectRatio: '1:1',
	rings: [],
	monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
	fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }]
};

// The composition is saved through the versioned store (not rune-sync): start every
// test from the same empty composition instead of whatever localStorage holds.
vi.mock('./composition-persistence.svelte', async (importOriginal) => ({
	...(await importOriginal<typeof import('./composition-persistence.svelte')>()),
	composition: structuredClone(initialComposition)
}));

describe('composition ring morph actions', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
	});

	it('removes the ring arrival shape and resets its blend', async () => {
		const compositionModule = await import('./composition');

		compositionModule.addRingWithCurve('builtin-0');
		compositionModule.updateRing(0, { arrivalCurveId: 'builtin-1', morphT: 0.5 });

		compositionModule.removeRingMorphTarget(0);
		expect(compositionModule.composition.rings[0]).toMatchObject({
			curveId: 'builtin-0',
			arrivalCurveId: null,
			morphT: 0
		});
	});

	it('clamps ring morph t', async () => {
		const compositionModule = await import('./composition');

		compositionModule.addRingWithCurve('builtin-0');

		compositionModule.setRingMorphT(0, 4.2);
		expect(compositionModule.composition.rings[0].morphT).toBe(1);

		compositionModule.setRingMorphT(0, -1);
		expect(compositionModule.composition.rings[0].morphT).toBe(0);
	});
});

describe('ensureRingIds', () => {
	const base = (rings: Partial<Ring>[]): Composition => ({ rings }) as unknown as Composition;

	it('mints an id for rings missing one', async () => {
		const { ensureRingIds } = await import('./composition-persistence.svelte');
		const out = ensureRingIds(base([{}, {}]));
		expect(out.rings[0].id.length).toBeGreaterThan(0);
		expect(out.rings[1].id.length).toBeGreaterThan(0);
		expect(out.rings[0].id).not.toBe(out.rings[1].id);
	});

	it('preserves an existing id', async () => {
		const { ensureRingIds } = await import('./composition-persistence.svelte');
		const out = ensureRingIds(base([{ id: 'keep-me' }]));
		expect(out.rings[0].id).toBe('keep-me');
	});
});
