import paper from 'paper';
import type { DrawableRing, Path } from '$lib/types';
import { buildRingPath } from './bend';

/** The room around the ring in its drawing, as a part of its size. */
const MARGIN = 0.03;
const RADIUS = 100;

let scope: paper.PaperScope | undefined;

/** One scope, off screen, for every drawing. */
function drawingScope(): paper.PaperScope {
	if (!scope) {
		scope = new paper.PaperScope();
		scope.setup(new paper.Size(1, 1));
	}
	return scope;
}

/**
 * The ring that a curve makes, at rest, with this height and so many copies: the data of an SVG
 * path and its box, with the centre of the mark in the middle. The radius is not asked: it would
 * only make the same drawing larger. Null when there is nothing to draw.
 */
export function ringOutline(
	path: Path,
	ringHeight: number,
	copies: number
): { d: string; viewBox: string } | null {
	const ring: DrawableRing = {
		...{ id: '', color: '', morphT: 0, secondaryTemplatePath: null },
		templatePath: path,
		ringHeight
	};
	const drawn = buildRingPath(ring, RADIUS, copies, drawingScope());
	if (!drawn) return null;
	const { left, right, top, bottom } = drawn.bounds;
	const reach = Math.max(-left, right, -top, bottom) * (1 + MARGIN);
	const d = drawn.pathData;
	drawn.remove();
	return { d, viewBox: [-reach, -reach, reach * 2, reach * 2].join(' ') };
}
