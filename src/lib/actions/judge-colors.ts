import type { Attachment } from 'svelte/attachments';
import { choosingColor } from '$lib/state/selection.svelte';

/** For what holds the fields of a colour: while one of them is in use, no ring of the mark fades. */
export const judgeColors: Attachment<HTMLElement> = (node) => {
	let inUse = false;
	const set = (on: boolean) => {
		if (inUse === on) return;
		inUse = on;
		choosingColor(on);
	};
	const enter = () => set(true);
	// A field that loses the focus with its whole window, as when the system shows its own panel
	// of colours, is still the one in use.
	const leave = (e: FocusEvent) => {
		const next = (e.relatedTarget as Node | null) ?? document.activeElement;
		if (!node.contains(next)) set(false);
	};
	node.addEventListener('focusin', enter);
	node.addEventListener('focusout', leave);
	return () => {
		node.removeEventListener('focusin', enter);
		node.removeEventListener('focusout', leave);
		set(false);
	};
};
