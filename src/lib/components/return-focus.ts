/**
 * Gives the focus back when a sheet or panel about a ring closes: to the button that opened
 * it or, when that is gone (creating an arrival shape removes its own button), to the row of
 * the ring in the Morph card. Never left on the page's body.
 */
export function returnFocus(opener: Element | null, ringId: string | null): void {
	if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
		opener.focus();
		return;
	}
	if (ringId === null) return;
	document.querySelector<HTMLElement>(`[data-ring-row="${CSS.escape(ringId)}"]`)?.focus();
}
