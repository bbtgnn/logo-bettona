import { composition } from './composition';
import type { ApplyTarget } from './path-library';

/**
 * What the designer works on in Marchio (the whole mark, a ring or a ring to add), the ring under
 * the pointer, the curve being tried, and the ring whose arrival shape is being edited.
 * Plain state: it is not saved and never becomes an undo step.
 */
export const selection = $state<{
	/** The ring picked in the list or on the canvas. */
	selectedId: string | null;
	/** A ring is being added: the curve chosen next makes it. */
	adding: boolean;
	hoveredId: string | null;
	/** The curve under the pointer or the focus: the canvas shows the mark with it. */
	triedCurveId: string | null;
	/** The starting shape of the chosen ring is in the points editor. */
	editing: boolean;
	/** The ring whose arrival shape is in the points editor: the still canvas shows it there. */
	editedArrivalId: string | null;
	/** A colour of a ring or of a palette is being chosen: colours are judged together. */
	choosingColor: boolean;
	/** Grows at each `openRing`: the row of the selected ring comes into view again. */
	openings: number;
}>({
	selectedId: null,
	adding: false,
	hoveredId: null,
	triedCurveId: null,
	editing: false,
	editedArrivalId: null,
	choosingColor: false,
	openings: 0
});

/** Chooses a ring or, with null, the whole mark. */
export function selectRing(id: string | null): void {
	if (selection.selectedId !== id) selection.selectedId = id;
	selection.adding = false;
	selection.editing = false;
	selection.triedCurveId = null;
}

/** From now on, until something else is chosen, a curve makes a new ring. */
export function startAdding(): void {
	selectRing(null);
	selection.adding = true;
}

/** Opens the points editor on the chosen ring, or closes it. */
export function editPoints(on: boolean): void {
	if (selection.editing !== on) selection.editing = on;
}

export function tryCurve(id: string | null): void {
	if (selection.triedCurveId !== id) selection.triedCurveId = id;
}

/** Where a curve goes: the chosen ring, a new one, or nowhere while the whole mark is chosen. */
export function target(): ApplyTarget | null {
	if (selection.adding || composition.rings.length === 0) return { kind: 'new' };
	const index = composition.rings.findIndex((ring) => ring.id === selection.selectedId);
	return index < 0 ? null : { kind: 'existing', index };
}

export function hoverRing(id: string | null): void {
	if (selection.hoveredId !== id) selection.hoveredId = id;
}

export function showArrivalOf(id: string | null): void {
	if (selection.editedArrivalId !== id) selection.editedArrivalId = id;
}

export function choosingColor(on: boolean): void {
	if (selection.choosingColor !== on) selection.choosingColor = on;
}

/** The ring to show in evidence: the hovered one, else the selected one; a ring that is gone counts as none. */
export function highlightedRingId(): string | null {
	const exists = (id: string | null) =>
		id !== null && composition.rings.some((ring) => ring.id === id);
	if (exists(selection.hoveredId)) return selection.hoveredId;
	return exists(selection.selectedId) ? selection.selectedId : null;
}

/** Chooses a ring from elsewhere than its row, which comes into view. */
export function openRing(id: string): void {
	selectRing(id);
	selection.openings += 1;
}

/**
 * A click on the canvas: chooses the ring under it; on no ring, the whole mark. The points editor
 * goes to the ring, and a click beside the rings does not close it.
 */
export function openRingFromCanvas(id: string | null): void {
	const { editing } = selection;
	if (id !== null) openRing(id);
	else if (!editing) selectRing(null);
	editPoints(editing);
}
