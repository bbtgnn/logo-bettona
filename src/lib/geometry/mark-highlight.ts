import paper from 'paper';
import { CANVAS_COLORS } from '$lib/color/canvas-colors';

/** The id of the ring that a curve would make, drawn outside the others before it is there. */
export const CANDIDATE_RING_ID = 'mark-preview-candidate';

const DIMMED_OPACITY = 0.25;
const EVIDENCE_STYLE = { strokeColor: CANVAS_COLORS.selection, strokeWidth: 2 };

/**
 * Shows one ring in evidence: it stays as drawn, with an outline (without it, a white ring on a
 * white page would be a hole), and the other rings fade, unless `othersInFull`. Takes the items
 * the render pipeline reports, so nothing is tagged on the drawing (tags would end up in the
 * exported SVG). Call it after the render has fitted the mark, so the stroke is in view pixels.
 */
export function highlightRing(
	rings: readonly { ringId: string; item: paper.Item }[],
	highlightedId: string,
	{ othersInFull = false } = {}
): void {
	for (const { ringId, item } of rings) {
		if (ringId === highlightedId) {
			item.strokeColor = new paper.Color(EVIDENCE_STYLE.strokeColor);
			item.strokeWidth = EVIDENCE_STYLE.strokeWidth;
		} else if (!othersInFull) {
			item.opacity = DIMMED_OPACITY;
		}
	}
}
