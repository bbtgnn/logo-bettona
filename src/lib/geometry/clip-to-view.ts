import paper from 'paper';

// Rounding alone must not count as going past the view: a mark at 100 % touches the edges.
const TOLERANCE = 0.01;

/**
 * Cuts what the active layer shows at the edges of the view. For the SVG: a canvas ends at its
 * edges by itself, but in a drawing program what goes past the sheet stays visible. A drawing
 * that stays inside is left as it is, without a clip to undo.
 */
export function clipToView(scope: paper.PaperScope): void {
	scope.activate();
	const { activeLayer } = scope.project;
	if (activeLayer.children.length === 0) return;
	if (scope.view.bounds.expand(TOLERANCE).contains(activeLayer.bounds)) return;
	// Taken off the layer before the rectangle exists: a new path joins the active layer by
	// itself, and the clip must be the first item of the group.
	const drawing = activeLayer.removeChildren();
	const sheet = new paper.Path.Rectangle(scope.view.bounds);
	new paper.Group([sheet, ...drawing]).clipped = true;
}
