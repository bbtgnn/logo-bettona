import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MarkSection from './MarkSection.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { userEvent } from 'vitest/browser';
import { composition } from '$lib/state/composition';
import { project, ring } from '$lib/state/fixtures/curve-project';

describe('MarkSection', () => {
	it('loads the Bettona mark', async () => {
		project([ring('a', 'builtin-9')]);
		render(MarkSection);
		await page.getByTestId('mark-load-bettona').click();
		expect(composition.rings).toHaveLength(4);
	});

	it('clears the mark, and is off when it is empty', async () => {
		project([ring('a', 'builtin-9')]);
		render(MarkSection);
		await page.getByTestId('mark-clear').click();
		expect(composition.rings).toEqual([]);
		await expect.element(page.getByTestId('mark-clear')).toBeDisabled();
	});

	it('sets copies, base radius, spacing and height of the mark', async () => {
		project([ring('a', 'builtin-9')]);
		render(MarkSection);
		await userEvent.fill(page.getByTestId('mark-copies-input'), '12');
		await userEvent.keyboard('{Enter}');
		await userEvent.fill(page.getByTestId('mark-radius-input'), '7');
		await userEvent.keyboard('{Enter}');
		await userEvent.fill(page.getByTestId('mark-spacing-input'), '3');
		await userEvent.keyboard('{Enter}');
		await userEvent.fill(page.getByTestId('mark-height-input'), '0.3');
		await userEvent.keyboard('{Enter}');
		expect(composition).toMatchObject({
			copies: 12,
			baseRadius: 7,
			ringIncrement: 3,
			ringHeight: 0.3
		});
	});

	it('names the block Mark and the spacing Spacing', async () => {
		switchLocale('en');
		render(MarkSection);
		await expect.element(page.getByText('Mark', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Spacing', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Height', { exact: true })).toBeInTheDocument();
	});

	it('typed values outside the range stay within the mark limits', async () => {
		project([]);
		render(MarkSection);
		await userEvent.fill(page.getByTestId('mark-copies-input'), '0');
		await userEvent.keyboard('{Enter}');
		await userEvent.fill(page.getByTestId('mark-radius-input'), '-5');
		await userEvent.keyboard('{Enter}');
		await userEvent.fill(page.getByTestId('mark-spacing-input'), '-1');
		await userEvent.keyboard('{Enter}');
		await userEvent.fill(page.getByTestId('mark-height-input'), '2');
		await userEvent.keyboard('{Enter}');
		expect(composition).toMatchObject({
			copies: 1,
			baseRadius: 0.1,
			ringIncrement: 0,
			ringHeight: 1
		});
	});
});
