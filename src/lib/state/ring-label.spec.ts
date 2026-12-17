import { beforeEach, describe, expect, it } from 'vitest';
import { setLocale } from '$lib/paraglide/runtime';
import { ringLabel, ringNames } from './ring-label';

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

describe('ringNames', () => {
	beforeEach(() => void setLocale('en', { reload: false }));

	it('lists the rings by name, each name once', () => {
		const rings = [{ name: 'Petali' }, {}, { name: 'Petali' }, { name: 'Corona' }];
		expect(ringNames(rings, [0, 1, 1, 2])).toBe('Petali, Ring 2');
	});
});
