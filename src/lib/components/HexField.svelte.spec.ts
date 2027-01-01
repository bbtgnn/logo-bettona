import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import HexField from './HexField.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const field = () => page.getByRole('textbox', { name: 'Background · hex' });
const why = () => page.getByTestId('hex-invalid');

describe('HexField', () => {
	beforeEach(() => switchLocale('en'));

	/** A field whose colour comes back to it, as in the app. */
	async function mount(value = '#264653') {
		const onchange = vi.fn((color: string) => void rerender({ value: color }));
		const props = { value, label: 'Background · hex', onchange, testid: 'hex' };
		const { rerender } = await render(HexField, props);
		return { onchange, rerender };
	}

	it('shows six digits in upper case, also for a short colour', async () => {
		const { rerender } = await mount('#2a9d8f');
		await expect.element(field()).toHaveValue('#2A9D8F');
		await rerender({ value: '#f0a' });
		await expect.element(field()).toHaveValue('#FF00AA');
	});

	it('reports a pasted colour on Enter, or on leaving it', async () => {
		const { onchange } = await mount();
		await userEvent.fill(field(), ' 2A9D8F ');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenCalledExactlyOnceWith('#2a9d8f');
		await expect.element(field()).toHaveValue('#2A9D8F');
		await userEvent.fill(field(), '#abc');
		await userEvent.tab();
		expect(onchange).toHaveBeenLastCalledWith('#aabbcc');
		expect(onchange).toHaveBeenCalledTimes(2);
	});

	it('the colour it has already is not a change', async () => {
		const { onchange } = await mount();
		await userEvent.fill(field(), '264653');
		await userEvent.keyboard('{Enter}');
		await expect.element(field()).toHaveValue('#264653');
		expect(onchange).not.toHaveBeenCalled();
	});

	it('Escape takes back what was typed', async () => {
		const { onchange } = await mount();
		await userEvent.fill(field(), '#ffffff');
		await userEvent.keyboard('{Escape}');
		await expect.element(field()).toHaveValue('#264653');
		await userEvent.tab();
		expect(onchange).not.toHaveBeenCalled();
	});

	it('what is not a colour leaves the old one and says why, until the next edit', async () => {
		const { onchange } = await mount();
		await userEvent.fill(field(), 'red');
		await userEvent.keyboard('{Enter}');
		await expect.element(field()).toHaveValue('#264653');
		await expect.element(why()).toHaveTextContent(/^“red” is not a color\./);
		await expect.element(field()).toHaveAccessibleDescription(/“red” is not a color/);
		await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.fill(field(), '#2');
		await expect.element(why()).not.toBeInTheDocument();
	});

	it('the reason goes away also with another colour from elsewhere', async () => {
		const { rerender } = await mount();
		await userEvent.fill(field(), 'red');
		await userEvent.keyboard('{Enter}');
		await expect.element(why()).toBeInTheDocument();
		await rerender({ value: '#ffffff' });
		await expect.element(why()).not.toBeInTheDocument();
		// Undo brings back the colour, not the reason.
		await rerender({ value: '#264653' });
		await expect.element(field()).toHaveValue('#264653');
		await expect.element(why()).not.toBeInTheDocument();
	});

	it('emptied, it shows its colour again, with nothing to say', async () => {
		const { onchange } = await mount();
		await userEvent.clear(field());
		await userEvent.tab();
		await expect.element(field()).toHaveValue('#264653');
		await expect.element(why()).not.toBeInTheDocument();
		expect(onchange).not.toHaveBeenCalled();
	});
});
