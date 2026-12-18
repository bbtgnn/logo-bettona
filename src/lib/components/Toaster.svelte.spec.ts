import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Toaster from './Toaster.svelte';
import { registerUndoable, suspendHistoryWhile } from '$lib/state/history.svelte';
import { showToast, toasts } from '$lib/state/toasts.svelte';
import { deleteWithUndo } from '$lib/state/undo-toast';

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
	it('shows the second action after Undo and closes the notice when it runs', async () => {
		const undo = vi.fn();
		const go = vi.fn();
		render(Toaster);
		showToast({
			message: 'Ring 5 created',
			action: { label: 'Undo', run: undo },
			secondaryAction: { label: 'Go to Rings', run: go }
		});
		const buttons = page.getByTestId('toast').getByRole('button');
		await expect.element(buttons.nth(0)).toHaveTextContent('Undo');
		await expect.element(buttons.nth(1)).toHaveTextContent('Go to Rings');
		await page.getByTestId('toast-secondary-action').click();
		expect(go).toHaveBeenCalledOnce();
		expect(undo).not.toHaveBeenCalled();
		expect(toasts.items).toHaveLength(0);
	});
	it('hides the second action while it is not available', async () => {
		const gate = $state({ on: true });
		render(Toaster);
		showToast({
			message: 'Ring 5 created',
			secondaryAction: { label: 'Go to Rings', run: () => {}, available: () => gate.on }
		});
		await expect.element(page.getByTestId('toast-secondary-action')).toBeInTheDocument();
		gate.on = false;
		await expect.element(page.getByTestId('toast-secondary-action')).not.toBeInTheDocument();
		await expect.element(page.getByTestId('toast')).toHaveTextContent('Ring 5 created');
		await page.getByTestId('toast-dismiss').click();
	});

	it('closes the notice with the dismiss button', async () => {
		render(Toaster);
		showToast({ message: 'Ciao' });
		await page.getByTestId('toast-dismiss').click();
		expect(toasts.items).toHaveLength(0);
	});
	it('offers Undo only on the notice of the latest deletion, then on the older one', async () => {
		const store = $state({ items: ['a', 'b', 'c'] });
		registerUndoable({
			key: 'test-toaster',
			snapshot: () => JSON.stringify(store),
			restore: (json) => Object.assign(store, JSON.parse(json))
		});
		const remove = (item: string) =>
			deleteWithUndo(`${item} deleted`, () => {
				store.items = store.items.filter((i) => i !== item);
			});
		render(Toaster);
		remove('a');
		remove('b');
		const older = page.getByTestId('toast').filter({ hasText: 'a deleted' });
		const newer = page.getByTestId('toast').filter({ hasText: 'b deleted' });
		await expect.element(newer.getByTestId('toast-action')).toBeVisible();
		await expect.element(older).toBeVisible();
		expect(older.getByTestId('toast-action').query()).toBeNull();

		await newer.getByTestId('toast-action').click();
		expect(store.items).toEqual(['b', 'c']);
		await older.getByTestId('toast-action').click();
		expect(store.items).toEqual(['a', 'b', 'c']);
	});
	it('hides Undo while the history is suspended, keeping the message', async () => {
		const gate = $state({ on: false });
		const release = suspendHistoryWhile(() => gate.on);
		const store = $state({ items: ['a'] });
		registerUndoable({
			key: 'test-toaster-suspended',
			snapshot: () => JSON.stringify(store),
			restore: (json) => Object.assign(store, JSON.parse(json))
		});
		try {
			render(Toaster);
			deleteWithUndo('Ring deleted', () => (store.items = []));
			const notice = page.getByTestId('toast').filter({ hasText: 'Ring deleted' });
			await expect.element(notice.getByTestId('toast-action')).toBeVisible();
			gate.on = true;
			await expect.element(notice.getByTestId('toast-action')).not.toBeInTheDocument();
			await expect.element(notice).toBeVisible();
			gate.on = false;
			await expect.element(notice.getByTestId('toast-action')).toBeVisible();
		} finally {
			release();
		}
	});
});
