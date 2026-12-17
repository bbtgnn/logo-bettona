import { page, userEvent } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import UndoRedoControls from './UndoRedoControls.svelte';
import { history, registerUndoable } from '$lib/state/history.svelte';

const store = $state({ v: 0 });
registerUndoable({
	key: 'test-undo-redo',
	snapshot: () => JSON.stringify(store),
	restore: (json) => Object.assign(store, JSON.parse(json))
});

function change(v: number) {
	store.v = v;
	flushSync();
	history.commit();
}

describe('UndoRedoControls', () => {
	it('undoes and redoes from the buttons', async () => {
		render(UndoRedoControls);
		change(1);
		await page.getByTestId('history-undo').click();
		expect(store.v).toBe(0);
		await page.getByTestId('history-redo').click();
		expect(store.v).toBe(1);
	});
	it('undoes with Cmd/Ctrl+Z and redoes with Shift+Cmd/Ctrl+Z', async () => {
		render(UndoRedoControls);
		change(2);
		await userEvent.keyboard('{Control>}z{/Control}');
		expect(store.v).toBe(1);
		await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
		expect(store.v).toBe(2);
	});
	it('leaves Cmd/Ctrl+Z to a focused text field', async () => {
		render(UndoRedoControls);
		const input = document.createElement('input');
		document.body.appendChild(input);
		change(3);
		input.focus();
		await userEvent.keyboard('{Control>}z{/Control}');
		expect(store.v).toBe(3);
		input.remove();
	});
	it('disables undo when there is nothing to undo', async () => {
		render(UndoRedoControls);
		flushSync();
		history.commit();
		while (history.undo()) {
			/* empty the stack */
		}
		await expect.element(page.getByTestId('history-undo')).toBeDisabled();
	});
});
