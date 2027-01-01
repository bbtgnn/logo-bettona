import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LayoutModeSwitch from './LayoutModeSwitch.svelte';
import { layout, setLayoutMode } from '$lib/state/layout.svelte';
import { exportStatus } from '$lib/state/export-status.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('LayoutModeSwitch', () => {
	beforeEach(() => {
		switchLocale('en');
		setLayoutMode('single');
	});
	afterEach(() => {
		exportStatus.rendering = false;
	});

	it('Kaleidoscope shows its base controls instead of the Single ones', async () => {
		render(LayoutModeSwitch);
		await expect.element(page.getByTestId('single-size-input')).toBeInTheDocument();
		await userEvent.click(page.getByRole('button', { name: 'Kaleidoscope' }));
		expect(layout.mode).toBe('kaleidoscope');
		await expect
			.element(page.getByTestId('layout-kaleidoscope'))
			.toHaveAttribute('aria-pressed', 'true');
		await expect
			.element(page.getByRole('spinbutton', { name: 'Sectors', exact: true }))
			.toBeInTheDocument();
		expect(page.getByTestId('single-size-input').query()).toBeNull();
	});

	it('offers Single, Pattern and Kaleidoscope, in this order', async () => {
		render(LayoutModeSwitch);
		const group = page.getByRole('group', { name: 'Mode' });
		await expect.element(group).toBeInTheDocument();
		const names = [...group.element().querySelectorAll('button')].map((b) => b.textContent?.trim());
		expect(names).toEqual(['Single', 'Pattern', 'Kaleidoscope']);
	});

	it('Pattern shows its own controls only', async () => {
		render(LayoutModeSwitch);
		await userEvent.click(page.getByRole('button', { name: 'Pattern' }));
		expect(layout.mode).toBe('pattern');
		await expect
			.element(page.getByTestId('layout-pattern'))
			.toHaveAttribute('aria-pressed', 'true');
		await expect.element(page.getByTestId('pattern-size-input')).toBeInTheDocument();
		await expect.element(page.getByTestId('pattern-spacing-input')).toBeInTheDocument();
		expect(page.getByTestId('single-size-input').query()).toBeNull();
		expect(page.getByRole('spinbutton', { name: 'Sectors', exact: true }).query()).toBeNull();
	});

	it('Single brings the size back', async () => {
		setLayoutMode('kaleidoscope');
		render(LayoutModeSwitch);
		await userEvent.click(page.getByRole('button', { name: 'Single' }));
		expect(layout.mode).toBe('single');
		await expect.element(page.getByTestId('layout-single')).toHaveAttribute('aria-pressed', 'true');
		await expect.element(page.getByTestId('single-size-input')).toBeInTheDocument();
		expect(page.getByRole('spinbutton', { name: 'Sectors', exact: true }).query()).toBeNull();
	});

	it('the mode is locked while a video is recording', async () => {
		exportStatus.rendering = true;
		render(LayoutModeSwitch);
		await expect.element(page.getByTestId('layout-single')).toBeDisabled();
		await expect.element(page.getByTestId('layout-pattern')).toBeDisabled();
		await expect.element(page.getByTestId('layout-kaleidoscope')).toBeDisabled();
	});

	it('shows no Poster button nor its hint', async () => {
		render(LayoutModeSwitch);
		expect(page.getByRole('button', { name: 'Poster' }).query()).toBeNull();
		expect(page.getByText('Single mark, no controls yet').query()).toBeNull();
	});
});
