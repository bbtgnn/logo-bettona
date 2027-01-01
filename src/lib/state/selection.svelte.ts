import { composition, setRingExpanded } from './composition';

/**
 * The ring picked in the Anelli list or on the canvas, the one under the pointer, the one
 * whose arrival shape is being edited, whether the Rings section is open, and the curve
 * chosen in Tracciati.
 * Plain state: it is not saved and never becomes an undo step.
 */
export const selection = $state<{
	selectedId: string | null;
	hoveredId: string | null;
	/** The ring whose arrival shape is in the points editor: the still canvas shows it there. */
	editedArrivalId: string | null;
	/** A colour of a ring or of a palette is being chosen: colours are judged together. */
	choosingColor: boolean;
	/** Whether the Rings section, with the cards, is open in Anelli. */
	ringsOpen: boolean;
	/** Grows at each `openRings`: the card of the selected ring comes into view again. */
	openings: number;
	/** The curve chosen in Tracciati; one that is gone gives way to the choice before it. */
	curveId: string | null;
	/** The choices before `curveId`, the latest last, each curve once. */
	earlierCurveIds: string[];
}>({
	selectedId: null,
	hoveredId: null,
	editedArrivalId: null,
	choosingColor: false,
	ringsOpen: true,
	openings: 0,
	curveId: null,
	earlierCurveIds: []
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

export function choosingColor(on: boolean): void {
	if (selection.choosingColor !== on) selection.choosingColor = on;
}

export function chooseCurve(id: string): void {
	const { curveId, earlierCurveIds } = selection;
	if (curveId === id) return;
	selection.curveId = id;
	if (curveId === null) return;
	selection.earlierCurveIds = [...earlierCurveIds.filter((earlier) => earlier !== id), curveId];
}

/**
 * The latest chosen curve that is still in `curves`. What is gone stays chosen: Undo of a new
 * curve goes back to the one before it, and Redo to the new one.
 */
export function chosenCurve<T extends { id: string }>(curves: T[]): T | undefined {
	const { curveId, earlierCurveIds } = selection;
	const latest = [...earlierCurveIds, curveId].findLast((id) => curves.some((c) => c.id === id));
	return curves.find((curve) => curve.id === latest);
}

/** The ring to show in evidence: the hovered one, else the selected one; a ring that is gone counts as none. */
export function highlightedRingId(): string | null {
	const exists = (id: string | null) =>
		id !== null && composition.rings.some((ring) => ring.id === id);
	if (exists(selection.hoveredId)) return selection.hoveredId;
	return exists(selection.selectedId) ? selection.selectedId : null;
}

/** Opens the cards of these rings, selects the first of them and brings it into view. */
export function openRings(ids: string[]): void {
	selectRing(ids[0] ?? null);
	if (ids.length === 0) return;
	for (const id of ids) setRingExpanded(id, true);
	selection.ringsOpen = true;
	selection.openings += 1;
}

/** A click on the canvas: selects the ring under it and opens its card; on no ring, deselects. */
export function openRingFromCanvas(id: string | null): void {
	openRings(id === null ? [] : [id]);
}
