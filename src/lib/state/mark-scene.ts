import { CANDIDATE_RING_ID } from '$lib/geometry/mark-highlight';
import type { DrawableComposition, DrawableRing } from '$lib/types';
import { composition, newRing, nextRingColor } from './composition';
import { arrivalWouldDrop, drawableComposition, drawableRing, findCurve } from './curve-links';
import type { ApplyTarget } from './path-library';

/** A mark to draw, and the ring to show in evidence. */
export type MarkScene = { mark: DrawableComposition; highlightedId: string | null };

/** The mark as it would be with the curve applied there; as it is, when it cannot be. */
export function markScene(curveId: string, target: ApplyTarget): MarkScene {
	const mark = drawableComposition();
	if (!findCurve(curveId)) return { mark, highlightedId: null };
	if (target.kind === 'new') {
		const ring = { ...newRing(curveId), id: CANDIDATE_RING_ID, color: nextRingColor() };
		return {
			mark: { ...mark, rings: [...mark.rings, drawableRing(ring)] },
			highlightedId: CANDIDATE_RING_ID
		};
	}
	const ring = composition.rings[target.index];
	if (!ring) return { mark, highlightedId: null };
	const applied: DrawableRing = drawableRing({
		...ring,
		curveId,
		arrivalCurveId: arrivalWouldDrop(target.index, curveId) ? null : ring.arrivalCurveId
	});
	const rings = mark.rings.map((r, i) => (i === target.index ? applied : r));
	return { mark: { ...mark, rings }, highlightedId: ring.id };
}
