import paper from 'paper';

/** The id of the curve drawn as a possible new ring, outside the mark. */
export const CANDIDATE_RING_ID = 'mark-preview-candidate';

const DIMMED_OPACITY = 0.25;
const CANDIDATE_STYLE = { strokeColor: '#64748b', strokeWidth: 1.5, dashArray: [6, 4] };

/**
 * Shows which rings use a curve: they stay as drawn, the other rings fade. The candidate
 * ring is drawn as a dashed outline. Items without a ring id (the background) are left
 * alone. Call it after the render has fitted the mark, so the stroke is in view pixels.
 */
export function highlightRings(layer: paper.Layer, highlighted: ReadonlySet<string>): void {
	for (const item of layer.children) {
		const ringId: unknown = item.data?.ringId;
		if (typeof ringId !== 'string') continue;
		if (ringId === CANDIDATE_RING_ID) {
			item.fillColor = null;
			item.strokeColor = new paper.Color(CANDIDATE_STYLE.strokeColor);
			item.strokeWidth = CANDIDATE_STYLE.strokeWidth;
			item.dashArray = CANDIDATE_STYLE.dashArray;
		} else if (!highlighted.has(ringId)) {
			item.opacity = DIMMED_OPACITY;
		}
	}
}
