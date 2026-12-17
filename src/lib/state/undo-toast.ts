import { flushSync } from 'svelte';
import { m } from '$lib/paraglide/messages';
import { pauseAnimation } from './animation';
import { history } from './history.svelte';
import { showToast } from './toasts.svelte';

/**
 * Runs `remove` as a history step of its own and shows a notice whose Undo reverts it,
 * offered only while it would work (that step is the latest, history not suspended).
 * Playback is paused first: while it runs the history records nothing, and the deletion
 * could not be undone.
 */
export function deleteWithUndo(message: string, remove: () => void): void {
	pauseAnimation();
	// Store changes, and the end of playback, reach the history through effects. This flush
	// makes what playback changed the baseline and lets earlier edits close their own step.
	flushSync();
	history.commit();
	remove();
	flushSync();
	const id = history.commit();
	showToast({
		message,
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
