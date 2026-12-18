import { m } from '$lib/paraglide/messages';
import type { Path, PathLibraryEntry } from '$lib/types';
import { addRingWithCurve, composition } from './composition';
import {
	addRingCurve,
	curveUses,
	deleteCurve,
	editCurve,
	editRingCurve,
	findCurve,
	setRingCurve,
	type CurveSlot,
	type RingCurveError,
	type RingCurveResult
} from './curve-links';
import { curveName } from './curve-name';
import { ringLabel, ringNames } from './ring-label';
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
 * Links a curve and returns why it was refused, or null. A starting shape may take the
 * arrival shape away, so it is a step of its own with a notice to undo it. An arrival shape
 * takes nothing away: it changes in place, and an animation that is playing goes on.
 */
function linkWithNotice(slot: CurveSlot, link: () => RingCurveResult): RingCurveError | null {
	if (slot === 'arrival') {
		const result = link();
		return result.ok ? null : result.reason;
	}
	let refused: RingCurveError | null = null;
	withUndoNotice(() => {
		const result = link();
		if (result.ok) return arrivalRemovedMessage(result.arrivalRemovedFrom);
		refused = result.reason;
		return null;
	});
	return refused;
}

/** Makes a ring use a library curve. */
export function applyCurveToRing(
	index: number,
	slot: CurveSlot,
	curveId: string
): RingCurveError | null {
	return linkWithNotice(slot, () => setRingCurve(index, slot, curveId));
}

/** Adds a curve to the library and makes a ring use it. */
export function importCurveToRing(
	index: number,
	slot: CurveSlot,
	curve: { name: string; path: Path }
): RingCurveError | null {
	return linkWithNotice(slot, () => addRingCurve(index, slot, curve));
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
 * that can undo it or open the ring. "Go to Rings" follows the ring by id, so `openRing`
 * gets its position at the click, and is offered only while the ring exists.
 */
export function useCurveInNewRing(curveId: string, openRing: (index: number) => void): void {
	const index = composition.rings.length;
	let ringId: string | null = null;
	const position = () => composition.rings.findIndex((ring) => ring.id === ringId);
	withUndoNotice(
		() => {
			addRingWithCurve(curveId);
			const ring = composition.rings[index];
			ringId = ring.id;
			return m.toast_ring_created({ ring: ringLabel(ring, index) });
		},
		{
			secondaryAction: {
				label: m.toast_go_to_rings(),
				run: () => {
					const at = position();
					if (at >= 0) openRing(at);
				},
				available: () => position() >= 0
			}
		}
	);
}
