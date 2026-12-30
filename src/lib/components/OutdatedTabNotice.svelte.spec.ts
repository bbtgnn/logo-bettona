import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import OutdatedTabNotice from './OutdatedTabNotice.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { createPersisted } from '$lib/state/persisted.svelte';

describe('OutdatedTabNotice', () => {
	beforeEach(() => {
		switchLocale('it');
	});

	it('appears, to stay, once a newer version has saved data of this tab', async () => {
		const key = 'test-outdated-tab';
		createPersisted({ key, version: 1, initial: { n: 0 }, normalize: () => ({ n: 0 }) });
		render(OutdatedTabNotice);
		const notice = page.getByRole('alert');
		expect(notice.query()).toBeNull();

		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const newValue = JSON.stringify({ $version: 2, data: { n: 1 } });
		window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
		warn.mockRestore();
		await expect
			.element(notice)
			.toHaveTextContent(
				'Questa scheda è di una versione precedente: qui le modifiche non si salvano più.'
			);
		await expect.element(notice.getByRole('button')).toHaveTextContent('Ricarica la pagina');
		expect(notice.getByRole('button').elements()).toHaveLength(1);

		// The page leaves it its room, also when a narrow screen breaks the text in two lines.
		const strip = () => document.body.style.getPropertyValue('--strip');
		await expect.poll(strip).toBe(`${(notice.element() as HTMLElement).offsetHeight}px`);

		switchLocale('en');
		await expect.element(notice).toHaveTextContent('changes here are no longer saved');
	});
});
