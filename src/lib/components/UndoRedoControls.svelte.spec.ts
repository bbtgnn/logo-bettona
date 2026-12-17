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
	const input = (type: string) => () => Object.assign(document.createElement('input'), { type });
	const focusable: Record<string, () => HTMLElement> = {
		text: input('text'),
		number: input('number'),
		textarea: () => document.createElement('textarea'),
		contenteditable: () =>
			Object.assign(document.createElement('div'), { contentEditable: 'true' }),
		range: input('range'),
		checkbox: input('checkbox'),
		color: input('color'),
		select: () => document.createElement('select')
	};
	async function undoWithFocusOn(name: string) {
		render(UndoRedoControls);
		const element = focusable[name]();
		document.body.appendChild(element);
		try {
			change(0);
			change(3);
			element.focus();
			expect(document.activeElement).toBe(element);
			await userEvent.keyboard('{Control>}z{/Control}');
		} finally {
			element.remove();
		}
	}
	it.each(['text', 'number', 'textarea', 'contenteditable'])(
		'leaves Cmd/Ctrl+Z to a focused %s field',
		async (name) => {
			await undoWithFocusOn(name);
			expect(store.v).toBe(3);
		}
	);
	it.each(['range', 'checkbox', 'color', 'select'])(
		'undoes with Cmd/Ctrl+Z while a %s control has the focus',
		async (name) => {
			await undoWithFocusOn(name);
			expect(store.v).toBe(0);
		}
	);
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
