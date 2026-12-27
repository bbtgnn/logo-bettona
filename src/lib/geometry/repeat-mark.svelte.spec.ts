import { beforeEach, describe, expect, it, vi } from 'vitest';
import paper from 'paper';
import { repeatMark } from './repeat-mark';

let scope: paper.PaperScope;

const centred = (width: number, height: number) =>
	new paper.Rectangle(300 - width / 2, 300 - height / 2, width, height);

function drawMark() {
	new paper.Path.Rectangle(centred(100, 40)).fillColor = new paper.Color('#ff0000');
	new paper.Path.Rectangle(centred(20, 20)).fillColor = new paper.Color('#0000ff');
}

describe('repeatMark', () => {
	beforeEach(() => {
		scope = new paper.PaperScope();
		scope.setup(new paper.Size(600, 600));
	});

	it('places the whole drawing at every offset', () => {
		drawMark();
		repeatMark(scope, [
			{ x: -150, y: 0 },
			{ x: 0, y: 0 },
			{ x: 0, y: 150 }
		]);
		const boxes = scope.project.activeLayer.children.map(({ bounds: b }) =>
			[b.center.x, b.center.y, b.width, b.height].map(Math.round)
		);
		expect(boxes).toEqual([
			[150, 300, 100, 40],
			[300, 300, 100, 40],
			[300, 450, 100, 40]
		]);
	});

	it('shares one symbol in the SVG', () => {
		drawMark();
		repeatMark(scope, [
			{ x: -150, y: 0 },
			{ x: 0, y: 0 },
			{ x: 0, y: 150 }
		]);
		const svg = scope.project.exportSVG({ asString: true }) as string;
		const count = (re: RegExp) => svg.match(re)?.length ?? 0;
		expect(count(/<symbol\b/g)).toBe(1);
		expect(count(/<use\b/g)).toBe(3);
		expect(count(/<(path|rect)\b/g)).toBe(2);
	});

	it('turns every copy in its place', () => {
		drawMark();
		repeatMark(
			scope,
			[
				{ x: -150, y: 0 },
				{ x: 0, y: 150 }
			],
			90
		);
		const boxes = scope.project.activeLayer.children.map(({ bounds: b }) =>
			[b.center.x, b.center.y, b.width, b.height].map(Math.round)
		);
		expect(boxes).toEqual([
			[150, 300, 40, 100],
			[300, 450, 40, 100]
		]);
	});

	it('leaves the drawing on screen to the caller, so a frame is not drawn twice', () => {
		drawMark();
		const update = vi.spyOn(scope.view, 'update');
		repeatMark(scope, [{ x: 0, y: 0 }]);
		expect(scope.project.activeLayer.children).toHaveLength(1);
		expect(update).not.toHaveBeenCalled();
	});

	it('does nothing on an empty drawing', () => {
		repeatMark(scope, [{ x: 0, y: 0 }]);
		expect(scope.project.activeLayer.children).toHaveLength(0);
	});
});
