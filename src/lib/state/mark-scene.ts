import { CANDIDATE_RING_ID } from '$lib/geometry/mark-highlight';
import type { DrawableComposition, DrawableRing } from '$lib/types';
import { composition, newRing, nextRingColor } from './composition';
import {
	arrivalWouldDrop,
	drawableComposition,
	findCurve,
	ringsByUse,
	ringsUsingCurve
} from './curve-links';
import type { ApplyTarget } from './path-library';

export type MarkScene = { mark: DrawableComposition; highlighted: Set<string> };

/** The curve drawn where a new ring would go, outside the others, in its colour: drawn dashed. */
function candidate(mark: DrawableComposition, curveId: string): DrawableComposition {
	const curve = findCurve(curveId);
	if (!curve) return mark;
	const { morphT } = newRing(curveId);
	const ring: DrawableRing = {
		color: nextRingColor(),
		morphT,
		ringHeight: composition.ringHeight,
		id: CANDIDATE_RING_ID,
		templatePath: curve.path,
		secondaryTemplatePath: null
	};
	return { ...mark, rings: [...mark.rings, ring] };
}

/**
 * The rings that "In the mark" draws at the end of their morph: those that arrive at the curve
 * and do not start from it. As they are, they would show another curve.
 */
export function ringsShownAtArrival(curveId: string): number[] {
	const { shape, arrival } = ringsByUse(curveId);
	return arrival.filter((index) => !shape.includes(index));
}

/**
 * What "In the mark" draws for a curve: the still mark with the rings that use it in
 * evidence (or the curve dashed as a new ring, when none does); with a target, the mark as
 * it would be once the curve is applied there.
 */
export function markScene(curveId: string, target?: ApplyTarget): MarkScene {
	const mark = drawableComposition();
	if (target?.kind === 'new') return { mark: candidate(mark, curveId), highlighted: new Set() };
	if (target?.kind === 'existing') {
		const ring = mark.rings[target.index];
		const curve = findCurve(curveId);
		if (!ring || !curve) return { mark, highlighted: new Set() };
		const applied: DrawableRing = {
			...ring,
			templatePath: curve.path,
			secondaryTemplatePath: arrivalWouldDrop(target.index, curveId)
				? null
				: ring.secondaryTemplatePath
		};
		const rings = mark.rings.map((r, i) => (i === target.index ? applied : r));
		return { mark: { ...mark, rings }, highlighted: new Set([ring.id]) };
	}
	const highlighted = new Set(ringsUsingCurve(curveId).map((index) => mark.rings[index].id));
	if (highlighted.size === 0) return { mark: candidate(mark, curveId), highlighted };
	const arrived = ringsShownAtArrival(curveId);
	const rings = mark.rings.map((ring, i) => (arrived.includes(i) ? { ...ring, morphT: 1 } : ring));
	return { mark: { ...mark, rings }, highlighted };
}
