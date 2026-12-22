import { composition, setRingExpanded } from './composition';

/**
 * The ring picked in the Anelli list or on the canvas, and the one under the pointer.
 * Plain state: it is not saved and never becomes an undo step.
 */
export const selection = $state<{ selectedId: string | null; hoveredId: string | null }>({
	selectedId: null,
	hoveredId: null
});

export function selectRing(id: string | null): void {
	if (selection.selectedId !== id) selection.selectedId = id;
}

export function hoverRing(id: string | null): void {
	if (selection.hoveredId !== id) selection.hoveredId = id;
}

/** The ring to show in evidence: the hovered one, else the selected one, if it still exists. */
export function highlightedRingId(): string | null {
	const id = selection.hoveredId ?? selection.selectedId;
	return id !== null && composition.rings.some((ring) => ring.id === id) ? id : null;
}

/** A click on the canvas: selects the ring under it and opens its card; on no ring, deselects. */
export function openRingFromCanvas(id: string | null): void {
	selectRing(id);
	if (id === null) return;
	const index = composition.rings.findIndex((ring) => ring.id === id);
	if (index >= 0) setRingExpanded(index, true);
}
