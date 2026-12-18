import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { animationState, stopAnimation, togglePlay } from './animation';
import { history, registerUndoable } from './history.svelte';
import { dismissToast, toasts } from './toasts.svelte';
import { deleteWithUndo, withUndoNotice } from './undo-toast';

const store = $state({ name: 'x', items: ['a', 'b', 'c'] });
registerUndoable({
	key: 'test-undo-toast',
	snapshot: () => JSON.stringify(store),
	restore: (json) => Object.assign(store, JSON.parse(json))
});
const remove = (item: string) =>
	deleteWithUndo(`${item} deleted`, () => {
		store.items = store.items.filter((i) => i !== item);
	});
const latestNotice = () => toasts.items.at(-1)!;

beforeEach(() => {
	store.name = 'x';
	store.items = ['a', 'b', 'c'];
	flushSync();
	history.commit();
});
afterEach(() => {
	stopAnimation();
	for (const { id } of toasts.items) dismissToast(id);
});

describe('deleteWithUndo', () => {
	it('shows a notice whose action brings the deleted item back', () => {
		remove('b');
		expect(store.items).toEqual(['a', 'c']);
		expect(latestNotice().message).toBe('b deleted');
		latestNotice().action!.run();
		expect(store.items).toEqual(['a', 'b', 'c']);
	});
	it('keeps an edit made just before out of the deletion step', () => {
		store.name = 'y';
		remove('b');
		latestNotice().action!.run();
		expect($state.snapshot(store)).toEqual({ name: 'y', items: ['a', 'b', 'c'] });
	});
	it('pauses playback first, leaving what changed meanwhile out of the step', () => {
		togglePlay();
		flushSync();
		store.name = 'played';
		flushSync();
		remove('b');
		expect(animationState.isPlaying).toBe(false);
		expect(animationState.isPaused).toBe(true);
		latestNotice().action!.run();
		expect($state.snapshot(store)).toEqual({ name: 'played', items: ['a', 'b', 'c'] });
	});
});

describe('withUndoNotice', () => {
	it('shows the message the action returns, with Undo', () => {
		withUndoNotice(() => {
			store.items = ['a'];
			return `${store.items.length} left`;
		});
		expect(latestNotice().message).toBe('1 left');
		latestNotice().action!.run();
		expect(store.items).toEqual(['a', 'b', 'c']);
	});
	it('shows nothing without a message, and the change is still a step of its own', () => {
		store.name = 'y';
		withUndoNotice(() => {
			store.items = [];
			return null;
		});
		expect(toasts.items).toEqual([]);
		expect(history.undo()).toBe(true);
		expect($state.snapshot(store)).toEqual({ name: 'y', items: ['a', 'b', 'c'] });
	});

	it('offers a second action next to Undo', () => {
		const go = () => {};
		withUndoNotice(
			() => {
				store.name = 'z';
				return 'renamed';
			},
			{ secondaryAction: { label: 'Go', run: go } }
		);
		expect(latestNotice().action).toBeDefined();
		expect(latestNotice().secondaryAction).toEqual({ label: 'Go', run: go });
	});
});
