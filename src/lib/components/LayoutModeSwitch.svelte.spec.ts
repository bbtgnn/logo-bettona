import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LayoutModeSwitch from './LayoutModeSwitch.svelte';
import { layout, setLayoutMode } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('LayoutModeSwitch', () => {
	beforeEach(() => {
		switchLocale('en');
		setLayoutMode('single');
	});

	it('selecting Kaleidoscope enables the kaleidoscope', async () => {
		render(LayoutModeSwitch);
		await userEvent.click(page.getByRole('button', { name: 'Kaleidoscope' }));
		expect(layout.mode).toBe('kaleidoscope');
	});

	it('selecting Poster disables the kaleidoscope', async () => {
		setLayoutMode('kaleidoscope');
		render(LayoutModeSwitch);
		await userEvent.click(page.getByRole('button', { name: 'Poster' }));
		expect(layout.mode).toBe('single');
	});

	it('marks the active mode with aria-pressed', async () => {
		render(LayoutModeSwitch);
		await expect
			.element(page.getByRole('button', { name: 'Poster' }))
			.toHaveAttribute('aria-pressed', 'true');
		await expect
			.element(page.getByRole('button', { name: 'Kaleidoscope' }))
			.toHaveAttribute('aria-pressed', 'false');
	});
});
