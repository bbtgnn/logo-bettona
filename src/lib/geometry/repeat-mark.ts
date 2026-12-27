import paper from 'paper';

/**
 * Repeats what the active layer shows at each offset from where it is now. The drawing
 * becomes one shared symbol: it stays cheap to repeat at every frame, and the SVG holds it
 * once with a reference per copy. The caller updates the view, once it has added the rest.
 */
export function repeatMark(scope: paper.PaperScope, offsets: { x: number; y: number }[]): void {
	scope.activate();
	const { activeLayer } = scope.project;
	if (activeLayer.children.length === 0) return;
	const mark = new paper.Group(activeLayer.removeChildren());
	// `true` keeps the drawing's own coordinates: a copy at an offset is the drawing moved by it.
	const symbol = new paper.SymbolDefinition(mark, true);
	for (const { x, y } of offsets) symbol.place(new paper.Point(x, y));
}
