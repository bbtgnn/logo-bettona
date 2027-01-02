import { arrowOf } from './arrow-keys';

type Key = Parameters<typeof arrowOf>[0];
type Box = { x: number; y: number; width: number; height: number };

const centerX = (box: Box) => box.x + box.width / 2;

/** The item nearest to `from` in the next row above or below; `from` where there is none. */
function inNextRow(boxes: Box[], from: number, down: boolean): number {
	const here = boxes[from];
	// How far beyond this row the others are, in the direction of the arrow.
	const away = (box: Box) => (down ? box.y - here.y : here.y - box.y);
	const beyond = boxes.map(away).filter((distance) => distance >= here.height / 2);
	if (beyond.length === 0) return from;
	const nearest = Math.min(...beyond);
	const inRow = boxes.flatMap((box, i) => (Math.abs(away(box) - nearest) < 1 ? [i] : []));
	const aside = (i: number) => Math.abs(centerX(boxes[i]) - centerX(here));
	return inRow.reduce((best, i) => (aside(i) < aside(best) ? i : best));
}

/**
 * Where a key moves the focus among items laid out in rows, by where they are on the page: the
 * index of the item, the same one at the ends. Null for a key that does not move it.
 */
export function nextInGrid(boxes: Box[], from: number, e: Key): number | null {
	const arrow = arrowOf(e);
	if (arrow?.dy) return inNextRow(boxes, from, arrow.dy < 0);
	if (arrow) return Math.min(boxes.length - 1, Math.max(0, from + arrow.dx));
	if (e.altKey || e.ctrlKey || e.metaKey) return null;
	return e.key === 'Home' ? 0 : e.key === 'End' ? boxes.length - 1 : null;
}
