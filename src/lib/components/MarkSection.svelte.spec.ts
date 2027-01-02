import { page, userEvent } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MarkSection from './MarkSection.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { composition, setRingCopiesOverride } from '$lib/state/composition';
import { selection, startAdding, target } from '$lib/state/selection.svelte';
import { project, ring } from '$lib/state/fixtures/curve-project';

describe('MarkSection', () => {
	it('loads the Bettona mark', async () => {
		project([ring('a', 'builtin-3')]);
		render(MarkSection);
		await page.getByTestId('mark-load-bettona').click();
		expect(composition.rings).toHaveLength(4);
	});

	it('loading the Bettona mark ends the adding of a ring', async () => {
		project([ring('a', 'builtin-3')]);
		startAdding();
		render(MarkSection);
		await page.getByTestId('mark-load-bettona').click();
		expect(target()).toBeNull();
	});

	it('clears the mark', async () => {
		project([ring('a', 'builtin-3')]);
		render(MarkSection);
		await page.getByTestId('mark-clear').click();
		expect(composition.rings).toEqual([]);
	});

	it('sets copies, base radius, spacing and height of the mark', async () => {
		project([ring('a', 'builtin-3')]);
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

	it('names the block Sizes and the spacing Spacing', async () => {
		switchLocale('en');
		render(MarkSection);
		await expect.element(page.getByText('Sizes', { exact: true })).toBeInTheDocument();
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

	it('says how many rings make an exception to a value, and chooses the first', async () => {
		switchLocale('en');
		project([ring('a', 'builtin-3'), { ...ring('b', 'builtin-3'), name: 'Corona' }]);
		render(MarkSection);
		const exceptions = (value: string) => page.getByTestId(`mark-exceptions-${value}`);
		expect(page.getByTestId(/^mark-exceptions-/).elements()).toHaveLength(0);

		setRingCopiesOverride(0, 6);
		setRingCopiesOverride(1, 12);
		await expect.element(exceptions('copies')).toHaveTextContent('Exceptions: 2');
		await expect
			.element(exceptions('copies'))
			.toHaveAttribute('title', 'Exceptions: Ring 1, Corona');
		await expect
			.element(page.getByRole('button', { name: 'Copies · Exceptions: 2' }))
			.toBeInTheDocument();
		expect(page.getByTestId(/^mark-exceptions-/).elements()).toHaveLength(1);

		await exceptions('copies').click();
		expect(selection.selectedId).toBe('a');
	});

	it('says that the first ring of the Bettona mark has its own height', async () => {
		switchLocale('en');
		render(MarkSection);
		await page.getByTestId('mark-load-bettona').click();
		await expect
			.element(page.getByTestId('mark-exceptions-height'))
			.toHaveAttribute('title', 'Exceptions: Ring 1');
		expect(page.getByTestId(/^mark-exceptions-/).elements()).toHaveLength(1);
	});
});
