import { describe, expect, it } from 'vitest';
import { addRingWithCurve, composition, setRingHeight, setRingHeightOverride } from './composition';
import { drawableComposition } from './curve-links';
import { project, ring } from './fixtures/curve-project';
import { startFromBettona } from './presets';

const drawnHeights = () => drawableComposition().rings.map((r) => r.ringHeight);

describe('mark height and ring exceptions', () => {
	it('changing the mark height changes every ring but the exceptions', () => {
		project([ring('a', 'builtin-0'), ring('b', 'builtin-1'), ring('c', 'builtin-2')]);
		setRingHeightOverride(1, 0.3);
		setRingHeight(0.5);
		expect(drawnHeights()).toEqual([0.5, 0.3, 0.5]);
	});

	it('the mark height stays between 0.01 and 1', () => {
		project([]);
		setRingHeight(2);
		expect(composition.ringHeight).toBe(1);
		setRingHeight(-1);
		expect(composition.ringHeight).toBe(0.01);
		setRingHeight(Number.NaN);
		expect(composition.ringHeight).toBe(0.01);
		setRingHeight(0.12);
	});

	it('an exception is set, kept and removed', () => {
		project([ring('a', 'builtin-0')]);
		setRingHeight(0.12);
		setRingHeightOverride(0, 0.4);
		expect(drawnHeights()).toEqual([0.4]);
		setRingHeightOverride(0, 5);
		expect(composition.rings[0].ringHeightOverride).toBe(1);
		setRingHeightOverride(0, null);
		expect(composition.rings[0].ringHeightOverride).toBeNull();
		expect(drawnHeights()).toEqual([0.12]);
	});

	it('a new ring inherits the height', () => {
		project([]);
		addRingWithCurve('builtin-0');
		expect(composition.rings[0].ringHeightOverride ?? null).toBeNull();
	});

	it('the Bettona mark keeps its thicker innermost ring', () => {
		project([]);
		startFromBettona();
		expect(composition.ringHeight).toBe(0.12);
		expect(drawnHeights()).toEqual([0.2, 0.12, 0.12, 0.12]);
	});
});
