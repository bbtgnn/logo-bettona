import { m } from '$lib/paraglide/messages';
import type { Path, PathLibraryEntry } from '$lib/types';
import { addRingWithCurve, composition } from './composition';
import {
	curveUses,
	deleteCurve,
	editCurve,
	editRingCurve,
	findCurve,
	setRingCurve,
	type CurveSlot,
	type RingCurveError
} from './curve-links';
import { curveName } from './curve-name';
import { ringLabel, ringNames } from './ring-label';
import type { ApplyTarget } from './path-library';
import { openRing, tryCurve } from './selection.svelte';
import { showToast } from './toasts.svelte';
import { withUndoNotice } from './undo-toast';

/**
 * What the designer does to curves, with the notices that tell the consequences; the
 * operations themselves are in `curve-links`.
 */

/** Null when no ring lost its arrival shape. */
function arrivalRemovedMessage(ringIds: string[]): string | null {
	if (ringIds.length === 0) return null;
	const indexes = composition.rings.flatMap((ring, i) => (ringIds.includes(ring.id) ? [i] : []));
	return m.toast_arrival_removed({ rings: ringNames(composition.rings, indexes) });
}

/**
 * Makes the curve the ring's starting shape. Returns what to tell of it, if anything: the mark
 * shows the change, but not that the arrival shape went away.
 */
function startFrom(index: number, curveId: string): string | null {
	const result = setRingCurve(index, 'shape', curveId);
	if (!result.ok) return null;
	const removed = arrivalRemovedMessage(result.arrivalRemovedFrom);
	if (removed === null) return null;
	const applied = m.toast_curve_applied({
		ring: ringLabel(composition.rings[index], index),
		curve: curveName(findCurve(curveId)!)
	});
	return `${applied}. ${removed}`;
}

/** Makes a ring from the curve, outside the others, and chooses it. */
function addRingFrom(curveId: string): string {
	addRingWithCurve(curveId);
	const { id } = composition.rings.at(-1)!;
	openRing(id);
	return id;
}

/**
 * Makes a library curve the ring's starting shape, as a step of its own. Returns why it was
 * refused, or null. Only when the arrival shape goes away with it, a notice says so. An arrival
 * shape is chosen with `applyRingArrival` (animation.svelte.ts).
 */
export function applyCurveToRing(index: number, curveId: string): RingCurveError | null {
	tryCurve(null);
	const ring = composition.rings[index];
	if (!ring) return 'ring-not-found';
	if (!findCurve(curveId)) return 'curve-not-found';
	if (ring.curveId !== curveId) withUndoNotice(() => startFrom(index, curveId));
	return null;
}

/** Makes a new ring from a library curve, as a step of its own, and chooses it. Gives its id. */
export function useCurveInNewRing(curveId: string): string {
	let id = '';
	withUndoNotice(() => {
		id = addRingFrom(curveId);
		return null;
	});
	return id;
}

/** Makes a curve and gives it to a ring, there or new: one step for both. */
export function useNewCurve(make: () => PathLibraryEntry, where: ApplyTarget): void {
	tryCurve(null);
	withUndoNotice(() => {
		const curve = make();
		if (where.kind === 'existing') return startFrom(where.index, curve.id);
		addRingFrom(curve.id);
		return null;
	});
}

/** Without an action: the edit is still going on, and undoing it is the history's job. */
function noticeRemovedArrivals(ringIds: string[]): void {
	const message = arrivalRemovedMessage(ringIds);
	if (message !== null) showToast({ message });
}

/**
 * Reshapes the curve a ring uses, at every move of a drag: the drag is the undo step, and
 * a notice appears only at the move that has a consequence.
 */
export function editRingCurveWithNotice(
	index: number,
	slot: CurveSlot,
	path: Path
): RingCurveError | null {
	const ring = composition.rings[index];
	const edited = findCurve((slot === 'shape' ? ring?.curveId : ring?.arrivalCurveId) ?? null);
	const result = editRingCurve(index, slot, path);
	if (!result.ok) return result.reason;
	if (edited && result.copied) {
		showToast({
			message: m.toast_base_curve_copied({
				curve: curveName(edited),
				ring: ringLabel(ring, index),
				copy: curveName(result.copied)
			})
		});
	}
	noticeRemovedArrivals(result.arrivalRemovedFrom);
	return null;
}

/** Reshapes a library curve, at every move of a drag (see `editRingCurveWithNotice`). */
export function editLibraryCurve(id: string, path: Path): void {
	const result = editCurve(id, path);
	if (result.ok) noticeRemovedArrivals(result.arrivalRemovedFrom);
}

/** Deletes a user curve; the notice names the rings that now have a copy of their own. */
export function deleteCurveWithUndo(entry: PathLibraryEntry): void {
	if (entry.builtin) return;
	withUndoNotice(() => {
		const name = curveName(entry);
		const indexes = curveUses(entry.id).map((use) => use.index);
		deleteCurve(entry.id);
		return indexes.length === 0
			? m.toast_curve_deleted({ name })
			: m.toast_curve_deleted_in_use({ name, rings: ringNames(composition.rings, indexes) });
	});
}
