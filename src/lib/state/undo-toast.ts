import { flushSync } from 'svelte';
import { m } from '$lib/paraglide/messages';
import { pauseAnimation } from './animation';
import { history } from './history.svelte';
import { showToast, type ToastAction } from './toasts.svelte';

/** Undoes step `id`, offered only while it would work: it is the latest, history not suspended. */
function undoAction(id: number): ToastAction {
	return {
		label: m.toast_undo(),
		run: () => history.undoIfLatest(id),
		available: () => !history.suspended && history.latestStepId === id
	};
}

/**
 * Runs `action` as a history step of its own and shows the message it returns, if any, in a
 * notice whose Undo reverts it. Playback is paused first: while it runs the history records
 * nothing, and the action could not be undone.
 */
export function withUndoNotice(action: () => string | null): void {
	pauseAnimation();
	// Store changes, and the end of playback, reach the history through effects. This flush
	// makes what playback changed the baseline and lets earlier edits close their own step.
	flushSync();
	history.commit();
	const message = action();
	flushSync();
	const id = history.commit();
	if (message === null) return;
	showToast({ message, action: id === null ? undefined : undoAction(id) });
}

/** `withUndoNotice` for an action that always has the same message. */
export function deleteWithUndo(message: string, remove: () => void): void {
	withUndoNotice(() => {
		remove();
		return message;
	});
}

/**
 * Shows a notice about an edit that is still going on, such as a drag: its Undo appears when
 * the edit closes its step. During playback there is no step to wait for, and no Undo.
 */
export function showOpenStepNotice(message: string): void {
	showToast({ message, action: history.suspended ? undefined : undoAction(history.nextStepId) });
}
