import { beforeEach, describe, expect, it } from 'vitest';
import { setLocale } from '$lib/paraglide/runtime';
import { curveBeside, ringLabel, ringLabelWithCurve, ringNames } from './ring-label';

describe('ringLabel', () => {
	beforeEach(() => void setLocale('en', { reload: false }));

	it('uses the name the designer gave, trimmed', () => {
		expect(ringLabel({ name: ' Petali ' }, 0)).toBe('Petali');
	});

	it('falls back to the ring position when the name is missing or blank', () => {
		expect(ringLabel({}, 1)).toBe('Ring 2');
		expect(ringLabel({ name: '   ' }, 1)).toBe('Ring 2');
	});
});

describe('ringLabelWithCurve', () => {
	beforeEach(() => void setLocale('en', { reload: false }));

	it('tells a ring without a name by its curve too', () => {
		expect(ringLabelWithCurve({}, 1, 'Curve 4')).toBe('Ring 2 · Curve 4');
		expect(curveBeside({}, 1, 'Curve 4')).toBe('Curve 4');
	});

	it('leaves alone a ring that has a name, or no curve', () => {
		expect(ringLabelWithCurve({ name: 'Petali' }, 1, 'Curve 4')).toBe('Petali');
		expect(ringLabelWithCurve({}, 1, null)).toBe('Ring 2');
		expect(curveBeside({ name: 'Petali' }, 1, 'Curve 4')).toBeNull();
	});

	it('does not say twice the name of a curve that is called as the ring', () => {
		// So are the curves made from the rings of an old save.
		expect(ringLabelWithCurve({}, 0, 'Ring 1')).toBe('Ring 1');
		expect(ringLabelWithCurve({}, 1, 'Ring 1')).toBe('Ring 2 · Ring 1');
	});
});

describe('ringNames', () => {
	beforeEach(() => void setLocale('en', { reload: false }));

	it('lists the rings by name, each name once', () => {
		const rings = [{ name: 'Petali' }, {}, { name: 'Petali' }, { name: 'Corona' }];
		expect(ringNames(rings, [0, 1, 1, 2])).toBe('Petali, Ring 2');
	});
});
