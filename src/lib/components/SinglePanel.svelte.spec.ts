import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SinglePanel from './SinglePanel.svelte';
import { layout } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('SinglePanel', () => {
	let saved = { ...layout.single };
	beforeEach(() => {
		switchLocale('en');
		saved = { ...layout.single };
	});
	afterEach(() => {
		Object.assign(layout.single, saved);
	});

	it('shows the size in percent and sets it from what is typed', async () => {
		layout.single.size = 0.866;
		render(SinglePanel);
		const input = page.getByTestId('single-size-input');
		await expect.element(input).toHaveValue(87);
		await userEvent.fill(input, '50');
		await userEvent.keyboard('{Enter}');
		expect(layout.single.size).toBe(0.5);
		await userEvent.fill(input, '150');
		await userEvent.keyboard('{Enter}');
		expect(layout.single.size).toBe(1.5);
	});

	it('each value is in percent', async () => {
		layout.single.offsetX = 0.1;
		render(SinglePanel);
		for (const name of ['size', 'offset-x', 'offset-y']) {
			await expect
				.element(page.getByTestId(`single-${name}-input`))
				.toHaveAccessibleDescription('%');
		}
	});

	it('keeps the offset closed until asked', async () => {
		layout.single.offsetX = 0;
		layout.single.offsetY = 0;
		render(SinglePanel);
		await expect.element(page.getByTestId('single-offset-x-input')).not.toBeVisible();
		await userEvent.click(page.getByTestId('single-offset-toggle'));
		const x = page.getByTestId('single-offset-x-input');
		await userEvent.fill(x, '-20');
		await userEvent.keyboard('{Enter}');
		expect(layout.single.offsetX).toBe(-0.2);
		await expect.element(page.getByTestId('single-offset-y-input')).toBeInTheDocument();
	});

	it('opens the offset part when the mark is moved', async () => {
		layout.single.offsetY = 0.2;
		render(SinglePanel);
		await expect.element(page.getByTestId('single-offset-y-input')).toBeVisible();
		await expect.element(page.getByTestId('single-offset-y-input')).toHaveValue(20);
	});

	it('labels follow the language', async () => {
		render(SinglePanel);
		await expect.element(page.getByText('Size in the format')).toBeInTheDocument();
		switchLocale('it');
		const { unmount } = render(SinglePanel);
		await expect.element(page.getByText('Dimensione nel formato')).toBeInTheDocument();
		await expect.element(page.getByText('Spostamento X / Y')).toBeInTheDocument();
		unmount();
	});
});
