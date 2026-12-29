import type { Frame } from '$lib/types';
import type { Pt } from './grid-snap';

type Box = { x: number; y: number; width: number; height: number };

/** The square centred on `curve`; on `withHandles` when a handle would be outside it. */
export function fitFrame(curve: Box, withHandles: Box): Frame {
	const frame = squareAround(curve);
	const { x, y, width, height } = withHandles;
	const corners = [
		{ x, y },
		{ x: x + width, y: y + height }
	];
	return frameHolds(frame, corners) ? frame : squareAround(withHandles);
}

/** Whether every point is inside, with a tolerance of a millionth of the side. */
export function frameHolds(frame: Frame, points: Pt[]): boolean {
	const slack = frame.side * 1e-6;
	const within = (value: number, start: number) =>
		value >= start - slack && value <= start + frame.side + slack;
	return points.every((p) => within(p.x, frame.x) && within(p.y, frame.y));
}

/** A single point has no size: it gets a side of 1. */
function squareAround({ x, y, width, height }: Box): Frame {
	const side = Math.max(width, height) || 1;
	return { x: x + (width - side) / 2, y: y + (height - side) / 2, side };
}
