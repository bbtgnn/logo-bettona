import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SettingsSection from './SettingsSection.svelte';
import { composition } from '$lib/state/composition';
import { project, ring } from '$lib/state/fixtures/curve-project';

describe('SettingsSection', () => {
	it('loads the Bettona mark', async () => {
		project([ring('a', 'builtin-9')]);
		render(SettingsSection);
		await page.getByTestId('mark-load-bettona').click();
		expect(composition.rings).toHaveLength(4);
	});

	it('clears the mark, and is off when it is empty', async () => {
		project([ring('a', 'builtin-9')]);
		render(SettingsSection);
		await page.getByTestId('mark-clear').click();
		expect(composition.rings).toEqual([]);
		await expect.element(page.getByTestId('mark-clear')).toBeDisabled();
	});
});
