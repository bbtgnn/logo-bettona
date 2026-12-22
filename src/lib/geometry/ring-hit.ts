import paper from 'paper';

/** How far outside a ring's edge, in view pixels, a click still picks it. */
const HIT_TOLERANCE = 4;

/**
 * The ring under a point of the drawing, given the items the render pipeline reports in
 * drawing order: the last drawn (the innermost ring) is on top, so it is checked first.
 * A ring right under the point wins; only when there is none does a ring whose edge is
 * within `tolerance` count, so a click just outside an inner ring still picks the ring
 * that shows there.
 */
export function ringAtPoint(
	rings: readonly { ringId: string; item: paper.Item }[],
	point: paper.Point,
	tolerance: number = HIT_TOLERANCE
): string | null {
	return topmostHit(rings, point, 0) ?? topmostHit(rings, point, tolerance);
}

function topmostHit(
	rings: readonly { ringId: string; item: paper.Item }[],
	point: paper.Point,
	tolerance: number
): string | null {
	for (let i = rings.length - 1; i >= 0; i--) {
		const { ringId, item } = rings[i];
		if (item.hitTest(point, { fill: true, curves: true, tolerance })) return ringId;
	}
	return null;
}
