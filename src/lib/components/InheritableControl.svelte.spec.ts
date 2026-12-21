import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import InheritableControl from './InheritableControl.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const props = (override: number | null, onchange = vi.fn(), onreset = vi.fn()) => ({
	label: 'Height',
	inherited: 0.12,
	override,
	min: 0.02,
	max: 1,
	step: 0.01,
	onchange,
	onreset,
	testid: 'ring-height-0'
});

describe('InheritableControl', () => {
	it('without an exception it shows the mark value and "inherits", with no reset', async () => {
		switchLocale('en');
		render(InheritableControl, props(null));
		await expect.element(page.getByTestId('ring-height-0-input')).toHaveValue(0.12);
		await expect.element(page.getByTestId('ring-height-0-state')).toHaveTextContent('inherits');
		expect(page.getByTestId('ring-height-0-reset').query()).toBeNull();
	});

	it('with an exception it shows it with "*" and a reset', async () => {
		const onreset = vi.fn();
		render(InheritableControl, props(0.3, vi.fn(), onreset));
		await expect.element(page.getByTestId('ring-height-0-input')).toHaveValue(0.3);
		await expect.element(page.getByTestId('ring-height-0-state')).toHaveTextContent('*');
		await page.getByTestId('ring-height-0-reset').click();
		expect(onreset).toHaveBeenCalledOnce();
	});

	it('changing the value reports it as the exception', async () => {
		const onchange = vi.fn();
		render(InheritableControl, props(null, onchange));
		await userEvent.fill(page.getByTestId('ring-height-0-input'), '0.4');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith(0.4);
	});
});
