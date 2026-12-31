import type paper from 'paper';
import type { Pt } from './grid-snap';

/** A point of a curve, or one of its two handles. The segments are those of paper. */
export type PointRef = { segment: number; part: 'anchor' | 'in' | 'out' };

const HANDLES = { in: 'handleIn', out: 'handleOut' } as const;

/** All that can be moved, along the curve: each point, then its handles that are not zero. */
export function curvePoints(path: paper.Path): (PointRef & Pt)[] {
	return path.segments.flatMap((seg, segment) => {
		const { x, y } = seg.point;
		const points: (PointRef & Pt)[] = [{ segment, part: 'anchor', x, y }];
		for (const part of ['in', 'out'] as const) {
			const handle = seg[HANDLES[part]];
			if (!handle.isZero()) points.push({ segment, part, x: x + handle.x, y: y + handle.y });
		}
		return points;
	});
}

const SMOOTH_THRESHOLD_DEG = 0.5;

/** The two handles are on one line, on opposite sides of the point. */
export function isSmooth(seg: paper.Segment): boolean {
	if (seg.handleIn.isZero() || seg.handleOut.isZero()) return false;
	const angle = seg.handleIn.getDirectedAngle(seg.handleOut);
	return Math.abs(Math.abs(angle) - 180) < SMOOTH_THRESHOLD_DEG;
}

/**
 * Moves a point, which takes its handles along, or a handle, to a place in the plane of the
 * curve. On a `smooth` point the opposite handle turns and keeps its length. Whether it is
 * smooth is for the caller to say: a drag can flatten a handle halfway.
 */
export function movePoint(path: paper.Path, ref: PointRef, to: Pt, smooth: boolean): void {
	const seg = path.segments[ref.segment];
	const place = seg.point.clone();
	place.set(to.x, to.y);
	if (ref.part === 'anchor') {
		seg.point = place;
		return;
	}
	const handle = place.subtract(seg.point);
	seg[HANDLES[ref.part]] = handle;
	if (!smooth) return;
	const opposite = HANDLES[ref.part === 'in' ? 'out' : 'in'];
	seg[opposite] = handle.normalize().multiply(-seg[opposite].length);
}
