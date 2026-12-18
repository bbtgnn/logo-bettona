import { flushSync } from 'svelte';
import { m } from '$lib/paraglide/messages';
import { pauseAnimation } from './animation';
import { history } from './history.svelte';
import { showToast, type ToastAction } from './toasts.svelte';

/**
 * Runs `action` as a history step of its own and shows the message it returns, if any, in a
 * notice whose Undo reverts it, offered only while it would work (that step is the latest,
 * history not suspended). Playback is paused first: while it runs the history records
 * nothing, and the action could not be undone.
 */
export function withUndoNotice(
	action: () => string | null,
	options: { secondaryAction?: ToastAction } = {}
): void {
	pauseAnimation();
	// Store changes, and the end of playback, reach the history through effects. This flush
	// makes what playback changed the baseline and lets earlier edits close their own step.
	flushSync();
	history.commit();
	const message = action();
	flushSync();
	const id = history.commit();
	if (message === null) return;
	showToast({
		message,
		secondaryAction: options.secondaryAction,
		action:
			id === null
				? undefined
				: {
						label: m.toast_undo(),
						run: () => history.undoIfLatest(id),
						available: () => !history.suspended && history.latestStepId === id
					}
	});
}

/** `withUndoNotice` for an action that always has the same message. */
export function deleteWithUndo(message: string, remove: () => void): void {
	withUndoNotice(() => {
		remove();
		return message;
	});
}
