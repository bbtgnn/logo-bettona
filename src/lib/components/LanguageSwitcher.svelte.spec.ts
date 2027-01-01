import { page } from 'vitest/browser';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { exportStatus } from '$lib/state/export-status.svelte';
import LanguageSwitcher from './LanguageSwitcher.svelte';
import { currentLocale, switchLocale } from '$lib/state/locale.svelte';

describe('LanguageSwitcher', () => {
	beforeEach(() => switchLocale('en'));
	// Restore the base locale so this file never leaves 'it' behind for other specs.
	afterEach(() => switchLocale('en'));

	it('writes each language in full, in itself, without flags', async () => {
		render(LanguageSwitcher);
		await expect.element(page.getByRole('combobox', { name: 'Language' })).toBeInTheDocument();
		const options = [...document.querySelectorAll<HTMLOptionElement>('#language option')];
		expect(options.map((o) => [o.lang, o.textContent?.trim()])).toEqual([
			['en', 'English'],
			['it', 'Italiano']
		]);
	});

	it('switches the locale when a different option is chosen', async () => {
		render(LanguageSwitcher);
		await page.getByTestId('language-switcher').selectOptions('it');
		expect(currentLocale()).toBe('it');
	});

	it('is off while a video records: a switch would replace the canvas being captured', async () => {
		render(LanguageSwitcher);
		const select = page.getByTestId('language-switcher');
		await expect.element(select).toBeEnabled();
		exportStatus.rendering = true;
		try {
			await expect.element(select).toBeDisabled();
		} finally {
			exportStatus.rendering = false;
		}
	});
});
