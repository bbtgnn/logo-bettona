import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import InheritableColor from './InheritableColor.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const props = (override: string | null, onchange = vi.fn(), onreset = vi.fn()) => ({
	label: 'Color',
	inherited: '#000000',
	override,
	onchange,
	onreset,
	testid: 'ring-color-0'
});

const input = () => page.getByTestId('ring-color-0-input').element() as HTMLInputElement;

describe('InheritableColor', () => {
	it('without an exception it shows the scheme colour and "inherits", with no reset', async () => {
		switchLocale('en');
		render(InheritableColor, props(null));
		await expect.element(page.getByTestId('ring-color-0-input')).toHaveValue('#000000');
		await expect.element(page.getByTestId('ring-color-0-state')).toHaveTextContent('inherits');
		expect(page.getByTestId('ring-color-0-reset').query()).toBeNull();
	});

	it('with an exception it shows it with "*" and a reset', async () => {
		const onreset = vi.fn();
		render(InheritableColor, props('#ff0000', vi.fn(), onreset));
		await expect.element(page.getByTestId('ring-color-0-input')).toHaveValue('#ff0000');
		await expect.element(page.getByTestId('ring-color-0-state')).toHaveTextContent('*');
		await expect
			.element(page.getByTestId('ring-color-0-reset'))
			.toHaveAccessibleName("Back to the scheme's color");
		await page.getByTestId('ring-color-0-reset').click();
		expect(onreset).toHaveBeenCalledOnce();
	});

	it('choosing a colour reports it as the exception', async () => {
		const onchange = vi.fn();
		render(InheritableColor, props(null, onchange));
		await expect.element(page.getByTestId('ring-color-0-input')).toBeInTheDocument();
		input().value = '#00ff00';
		input().dispatchEvent(new Event('input', { bubbles: true }));
		expect(onchange).toHaveBeenLastCalledWith('#00ff00');
	});

	it('a short colour (#f00) shows as itself in the picker, not black', async () => {
		render(InheritableColor, { ...props(null), inherited: '#f00' });
		await expect.element(page.getByTestId('ring-color-0-input')).toHaveValue('#ff0000');
	});

	it('the colour can be typed too, and is then the exception', async () => {
		const onchange = vi.fn();
		render(InheritableColor, props(null, onchange));
		await userEvent.fill(page.getByRole('textbox', { name: 'Color · hex' }), '00FF00');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenCalledExactlyOnceWith('#00ff00');
	});
});
