import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { currentLocale, switchLocale } from './locale.svelte';

describe('locale rune', () => {
	beforeEach(() => switchLocale('en'));
	// Shared locale singleton across the browser test project: restore the base locale so
	// this file never leaves 'it' behind for specs that assert English UI text.
	afterEach(() => switchLocale('en'));

	it('reports the current locale', () => {
		expect(currentLocale()).toBe('en');
	});

	it('updates the current locale on switch', () => {
		switchLocale('it');
		expect(currentLocale()).toBe('it');
	});

	it('declares the language of the page as soon as it loads', async () => {
		switchLocale('it');
		document.documentElement.lang = 'en'; // what the exported page says
		const fresh = './locale.svelte.ts?fresh=1'; // evaluated again
		await import(/* @vite-ignore */ fresh);
		expect(document.documentElement.lang).toBe('it');
	});
});
