import { flushSync } from 'svelte';
import { m } from '$lib/paraglide/messages';
import { history } from './history.svelte';
import { showToast } from './toasts.svelte';

/** Closes the change just made as its own history step and shows a notice whose Undo reverts it. */
export function showUndoToast(message: string): void {
	// Store changes reach the history through effects; flush them so they are in the step.
	flushSync();
	const id = history.commit();
	showToast({
		message,
		action: id === null ? undefined : { label: m.toast_undo(), run: () => history.undoIfLatest(id) }
	});
}
