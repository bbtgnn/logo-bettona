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
import { showToast, type ToastAction } from './toasts.svelte';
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

/** "Go to Rings", for a notice about a ring: it follows the ring by id, while it exists. */
function goToRing(ringId: () => string | null, openRing: (index: number) => void): ToastAction {
	const position = () => composition.rings.findIndex((ring) => ring.id === ringId());
	return {
		label: m.toast_go_to_rings(),
		run: () => {
			const at = position();
			if (at >= 0) openRing(at);
		},
		available: () => position() >= 0
	};
}

/**
 * Makes a library curve the ring's starting shape. Returns why it was refused, or null. It is
 * a step of its own, with a notice to undo it that also says when the arrival shape went away.
 * With `openRing`, where the rings are not in sight, the notice offers to go to the ring. An
 * arrival shape is chosen with `applyRingArrival` (animation.svelte.ts).
 */
export function applyCurveToRing(
	index: number,
	curveId: string,
	openRing?: (index: number) => void
): RingCurveError | null {
	const ring = composition.rings[index];
	if (ring?.curveId === curveId) return null;
	let refused: RingCurveError | null = null;
	withUndoNotice(
		() => {
			const result = setRingCurve(index, 'shape', curveId);
			if (!result.ok) {
				refused = result.reason;
				return null;
			}
			const applied = m.toast_curve_applied({
				ring: ringLabel(ring, index),
				curve: curveName(findCurve(curveId)!)
			});
			const removed = arrivalRemovedMessage(result.arrivalRemovedFrom);
			return removed === null ? applied : `${applied}. ${removed}`;
		},
		{ secondaryAction: openRing && goToRing(() => ring.id, openRing) }
	);
	return refused;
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

/**
 * Makes a new ring, outside the others, that uses the curve: one undo step, with a notice
 * that can undo it or open the ring.
 */
export function useCurveInNewRing(curveId: string, openRing: (index: number) => void): void {
	const index = composition.rings.length;
	let ringId: string | null = null;
	withUndoNotice(
		() => {
			addRingWithCurve(curveId);
			const ring = composition.rings[index];
			ringId = ring.id;
			return m.toast_ring_created({ ring: ringLabel(ring, index) });
		},
		{ secondaryAction: goToRing(() => ringId, openRing) }
	);
}
