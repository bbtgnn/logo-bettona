import paper from 'paper';
import { CANVAS_COLORS } from '$lib/color/canvas-colors';

/** The id of the curve drawn as a possible new ring, outside the mark. */
export const CANDIDATE_RING_ID = 'mark-preview-candidate';

const DIMMED_OPACITY = 0.25;
const EVIDENCE_STYLE = { strokeColor: CANVAS_COLORS.selection, strokeWidth: 2 };
const CANDIDATE_STYLE = { strokeColor: CANVAS_COLORS.pencil, strokeWidth: 1.5, dashArray: [6, 4] };

/**
 * Shows which rings use a curve: they stay as drawn, with an outline (without it, a white ring
 * on a white page would be a hole), and the other rings fade. The candidate ring is drawn as a
 * dashed outline. Takes the items the render pipeline reports, so nothing is tagged on the
 * drawing (tags would end up in the exported SVG). Call it after the render has fitted the
 * mark, so the stroke is in view pixels.
 */
export function highlightRings(
	rings: readonly { ringId: string; item: paper.Item }[],
	highlighted: ReadonlySet<string>
): void {
	for (const { ringId, item } of rings) {
		if (ringId === CANDIDATE_RING_ID) {
			item.fillColor = null;
			item.strokeColor = new paper.Color(CANDIDATE_STYLE.strokeColor);
			item.strokeWidth = CANDIDATE_STYLE.strokeWidth;
			item.dashArray = CANDIDATE_STYLE.dashArray;
		} else if (highlighted.has(ringId)) {
			item.strokeColor = new paper.Color(EVIDENCE_STYLE.strokeColor);
			item.strokeWidth = EVIDENCE_STYLE.strokeWidth;
		} else {
			item.opacity = DIMMED_OPACITY;
		}
	}
}

/** Shows one ring in evidence, outlined: the other rings fade, unless `othersInFull`. */
export function highlightRing(
	rings: readonly { ringId: string; item: paper.Item }[],
	ringId: string,
	{ othersInFull = false } = {}
): void {
	const shown = othersInFull ? rings.filter((ring) => ring.ringId === ringId) : rings;
	highlightRings(shown, new Set([ringId]));
}
