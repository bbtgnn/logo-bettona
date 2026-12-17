import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Toaster from './Toaster.svelte';
import { showToast, toasts } from '$lib/state/toasts.svelte';

describe('Toaster', () => {
	it('runs the action and closes the notice', async () => {
		const run = vi.fn();
		render(Toaster);
		showToast({ message: 'Curva eliminata', action: { label: 'Annulla', run } });
		await expect.element(page.getByTestId('toast')).toHaveTextContent('Curva eliminata');
		await page.getByTestId('toast-action').click();
		expect(run).toHaveBeenCalledOnce();
		expect(toasts.items).toHaveLength(0);
	});
	it('closes the notice with the dismiss button', async () => {
		render(Toaster);
		showToast({ message: 'Ciao' });
		await page.getByTestId('toast-dismiss').click();
		expect(toasts.items).toHaveLength(0);
	});
});
