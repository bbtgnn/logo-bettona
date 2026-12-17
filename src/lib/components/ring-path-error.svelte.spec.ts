import { afterEach, describe, expect, it } from 'vitest';
import type { RingCurveError } from '$lib/state/curve-links';
import { switchLocale } from '$lib/state/locale.svelte';
import { ringPathErrorText } from './ring-path-error';

const ERRORS: RingCurveError[] = [
	'commands-mismatch',
	'coordinates-mismatch',
	'ring-not-found',
	'curve-not-found',
	'primary-missing'
];

describe('ringPathErrorText', () => {
	afterEach(() => switchLocale('en'));

	it.each(ERRORS)('explains "%s" in the current language', (error) => {
		switchLocale('en');
		const english = ringPathErrorText(error);
		switchLocale('it');
		const italian = ringPathErrorText(error);
		expect(english).not.toBe('');
		expect(italian).not.toBe(english);
		expect(italian).not.toMatch(/path|slot|target/i);
	});

	it('says that a curve is gone', () => {
		switchLocale('it');
		expect(ringPathErrorText('curve-not-found')).toBe('Questa curva non è più in libreria.');
	});

	it('gives both kinds of mismatch the same explanation', () => {
		switchLocale('it');
		expect(ringPathErrorText('commands-mismatch')).toBe(
			'Questa forma non è compatibile con il morph: deve avere lo stesso numero di punti della forma di partenza.'
		);
		expect(ringPathErrorText('coordinates-mismatch')).toBe(ringPathErrorText('commands-mismatch'));
	});
});
