import { beforeEach, describe, expect, it } from 'vitest';
import paper from 'paper';
import { clipToView } from './clip-to-view';

let scope: paper.PaperScope;

function circle(x: number) {
	const path = new paper.Path.Circle(new paper.Point(x, 200), 50);
	path.fillColor = new paper.Color('#ff0000');
}
const svg = () => scope.project.exportSVG({ asString: true }) as string;

/** Alpha at (x, 200) of the SVG drawn on a wider picture that shows what leaves the sheet. */
async function alphaAt(text: string, x: number): Promise<number> {
	const img = new Image();
	const wider = text
		.replace(/(<svg\b[^>]*?) width="400" height="400" viewBox="0,0,400,400"/, '$1')
		.replace('<svg', '<svg width="600" height="400" viewBox="-100 0 600 400"');
	img.src = `data:image/svg+xml,${encodeURIComponent(wider)}`;
	await img.decode();
	const c = document.createElement('canvas');
	c.width = 600;
	c.height = 400;
	const ctx = c.getContext('2d')!;
	ctx.drawImage(img, 0, 0);
	return ctx.getImageData(x + 100, 200, 1, 1).data[3];
}

describe('clipToView', () => {
	beforeEach(() => {
		scope = new paper.PaperScope();
		scope.setup(new paper.Size(400, 400));
	});

	it('leaves a drawing inside the view as it is', () => {
		circle(200);
		const before = svg();
		clipToView(scope);
		expect(svg()).toBe(before);
	});

	it('cuts what goes past the view', async () => {
		circle(200);
		circle(400);
		expect(await alphaAt(svg(), 420)).toBe(255);
		clipToView(scope);
		const text = svg();
		expect(text.match(/<clipPath\b/g)).toHaveLength(1);
		expect(text).toMatch(/<clipPath[^>]*><path/);
		expect(await alphaAt(text, 420)).toBe(0);
		expect(await alphaAt(text, 380)).toBe(255);
		expect(await alphaAt(text, 200)).toBe(255);
	});

	it('does nothing on an empty drawing', () => {
		clipToView(scope);
		expect(scope.project.activeLayer.children).toHaveLength(0);
	});
});
