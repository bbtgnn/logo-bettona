import { tick } from 'svelte';

/** Where the focus may go: what is not in the page, hidden, off or inert is passed over. */
export type Place = () => Element | null | undefined | false;

const find = (attribute: string, value: string) =>
	document.querySelector(`[${attribute}="${CSS.escape(value)}"]`);

/** The title of a ring in Marchio, which chooses it. */
export const ringTitle =
	(id: string): Place =>
	() =>
		find('data-ring-title', id);
/** A curve in Marchio, which applies it. */
export const curveTile =
	(id: string): Place =>
	() =>
		find('data-curve-tile', id);
export const firstCurveTile: Place = () => document.querySelector('[data-curve-tile]');
/** What goes back to the whole mark, where there is a mark. */
export const wholeMark: Place = () => document.querySelector('[data-whole-mark]');
export const firstRingTitle: Place = () => document.querySelector('[data-ring-title]');
/** What opens the points editor on the chosen ring, in Marchio. */
export const editPointsButton: Place = () => document.querySelector('[data-edit-points]');
export const addRingButton: Place = () => document.querySelector('[data-add-ring]');
// In the header of every section.
const panelButton: Place = () => document.querySelector('[aria-controls="app-panel"]');

const isFocusable = (element: unknown): element is HTMLElement | SVGElement =>
	element instanceof HTMLElement || element instanceof SVGElement;

/**
 * Keeps the focus, and the page, on what a key has just moved: when its element changes place
 * in the page, past another one, the browser drops it.
 */
export async function stayOn(element: HTMLElement | SVGElement): Promise<void> {
	await tick();
	if (document.activeElement !== element) element.focus();
	element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Brings a place into sight once the page shows the change, without moving the focus. */
export async function showSoon(place: Place): Promise<void> {
	await tick();
	const element = place();
	if (isFocusable(element)) element.scrollIntoView({ block: 'nearest' });
}

/** Gives the focus to the first place that takes it; at worst to the button of the panel. */
function focusFirst(places: Place[]): void {
	for (const place of [...places, panelButton]) {
		const element = place();
		if (!isFocusable(element) || element === document.body) continue;
		element.focus();
		if (document.activeElement === element) return;
	}
}

/** Moves the focus once the page shows the change: what had it is going away. */
export async function focusSoon(...places: Place[]): Promise<void> {
	await tick();
	focusFirst(places);
}

/**
 * Called before a change that may take away, or turn off, what has the focus: only if it does,
 * the focus goes to the first of `places`.
 */
export async function keepFocus(...places: Place[]): Promise<void> {
	if (document.activeElement === document.body) return;
	await tick();
	// One more: a panel that closes with the change has a place of its own for the focus.
	await tick();
	const now = document.activeElement;
	if (now === null || now === document.body || now.matches(':disabled')) focusFirst(places);
}

/**
 * Gives the focus back when a sheet or panel about a ring closes: to the button that opened
 * it or, when that is gone (creating an arrival shape removes its own button), to the ring:
 * its row in the Morph card, or its title in Marchio. When the ring is gone too, to the first
 * one, or to the button that adds one.
 */
export function returnFocus(opener: Element | null, ringId: string | null): Promise<void> {
	const ofRing = ringId === null ? [] : [() => find('data-ring-row', ringId), ringTitle(ringId)];
	return focusSoon(() => opener, ...ofRing, firstRingTitle, addRingButton);
}
