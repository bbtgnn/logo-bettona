import type { Pt } from '$lib/geometry/grid-snap';

/** How far from a handle a press still takes it, in px: 24 and 44 px across. */
export const REACH = { mouse: 12, touch: 22 };

/** For the `pointerType` of a press: a pen is as precise as a mouse. */
export const reachOf = (pointerType: string): number =>
	pointerType === 'touch' ? REACH.touch : REACH.mouse;

/**
 * How many pixels each handle along a line answers on each side: `reach`, or half the way to
 * its neighbour if that is less. `places` are shares of `width`, in order.
 */
export function reaches(
	places: number[],
	width: number,
	reach: number
): { before: number; after: number }[] {
	const halfWay = (from: number | undefined, to: number | undefined) =>
		from === undefined || to === undefined ? reach : Math.min(reach, ((to - from) * width) / 2);
	return places.map((place, i) => ({
		before: halfWay(places[i - 1], place),
		after: halfWay(place, places[i + 1])
	}));
}

/** The point closest to `at`, no further than `reach`; of two as close, the last one. */
export function nearest<T extends Pt>(points: readonly T[], at: Pt, reach: number): T | null {
	let found: T | null = null;
	let least = reach;
	for (const point of points) {
		const distance = Math.hypot(point.x - at.x, point.y - at.y);
		if (distance > least) continue;
		found = point;
		least = distance;
	}
	return found;
}
