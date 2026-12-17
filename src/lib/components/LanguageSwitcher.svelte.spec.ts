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

	it('renders eng and ita options with flags', async () => {
		render(LanguageSwitcher);
		await expect.element(page.getByTestId('language-switcher')).toBeInTheDocument();
		await expect.element(page.getByRole('option', { name: /eng/i })).toBeInTheDocument();
		await expect.element(page.getByRole('option', { name: /ita/i })).toBeInTheDocument();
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
