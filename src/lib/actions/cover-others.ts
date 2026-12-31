import type { Attachment } from 'svelte/attachments';

/**
 * For what covers the whole panel of a section: the controls under it cannot be seen, and with
 * this neither Tab nor a screen reader reaches them. From the element up to the panel, the
 * other children of each ancestor are inert as long as it is there.
 */
export const coverOthers: Attachment<HTMLElement> = (node) => {
	const panel = node.closest('#app-panel');
	const covered: Element[] = [];
	for (let at: Element = node; panel && at !== panel; at = at.parentElement!) {
		for (const other of at.parentElement!.children) {
			// What was inert already is not ours to free.
			if (other !== at && !other.hasAttribute('inert')) covered.push(other);
		}
	}
	for (const element of covered) element.setAttribute('inert', '');
	return () => {
		for (const element of covered) element.removeAttribute('inert');
	};
};
