import { composition, setRingExpanded } from './composition';

/**
 * The ring picked in the Anelli list or on the canvas, the one under the pointer, and the
 * one whose arrival shape is being edited.
 * Plain state: it is not saved and never becomes an undo step.
 */
export const selection = $state<{
	selectedId: string | null;
	hoveredId: string | null;
	/** The ring whose arrival shape is in the points editor: the still canvas shows it there. */
	editedArrivalId: string | null;
}>({
	selectedId: null,
	hoveredId: null,
	editedArrivalId: null
});

export function selectRing(id: string | null): void {
	if (selection.selectedId !== id) selection.selectedId = id;
}

export function hoverRing(id: string | null): void {
	if (selection.hoveredId !== id) selection.hoveredId = id;
}

export function showArrivalOf(id: string | null): void {
	if (selection.editedArrivalId !== id) selection.editedArrivalId = id;
}

/** The ring to show in evidence: the hovered one, else the selected one; a ring that is gone counts as none. */
export function highlightedRingId(): string | null {
	const exists = (id: string | null) =>
		id !== null && composition.rings.some((ring) => ring.id === id);
	if (exists(selection.hoveredId)) return selection.hoveredId;
	return exists(selection.selectedId) ? selection.selectedId : null;
}

/** A click on the canvas: selects the ring under it and opens its card; on no ring, deselects. */
export function openRingFromCanvas(id: string | null): void {
	selectRing(id);
	if (id === null) return;
	const index = composition.rings.findIndex((ring) => ring.id === id);
	if (index >= 0) setRingExpanded(index, true);
}
