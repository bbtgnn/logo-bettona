import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import EmptyMark from './EmptyMark.svelte';
import { composition } from '$lib/state/composition';
import { project } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';

describe('EmptyMark', () => {
	it('offers the first door and the Bettona mark', async () => {
		switchLocale('en');
		const onclick = vi.fn();
		render(EmptyMark, { onchoose: onclick });
		await expect.element(page.getByTestId('empty-mark')).toHaveTextContent('The mark is empty.');
		await expect
			.element(page.getByTestId('empty-mark-choose-curve'))
			.toHaveTextContent('Choose a curve');
		await expect.element(page.getByText('the first becomes Ring 1')).toBeInTheDocument();
		await expect
			.element(page.getByTestId('empty-mark-bettona'))
			.toHaveTextContent('Start from the Bettona mark');
		await expect.element(page.getByText('4 rings with morph')).toBeInTheDocument();
		await page.getByTestId('empty-mark-choose-curve').click();
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('the Bettona door loads the Bettona mark', async () => {
		project([]);
		render(EmptyMark, { onchoose: () => {} });
		await page.getByTestId('empty-mark-bettona').click();
		expect(composition.rings).toHaveLength(4);
	});

	it('ties each door to its detail for screen readers', async () => {
		switchLocale('en');
		render(EmptyMark, { onchoose: () => {} });
		await expect
			.element(page.getByTestId('empty-mark-choose-curve'))
			.toHaveAccessibleDescription('the first becomes Ring 1');
		await expect
			.element(page.getByTestId('empty-mark-bettona'))
			.toHaveAccessibleDescription('4 rings with morph');
	});
});
