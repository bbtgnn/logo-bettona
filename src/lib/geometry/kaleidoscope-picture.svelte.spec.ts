import { describe, it, expect } from 'vitest';
import {
	generateKaleidoscopeSVG,
	renderKaleidoscopeToCanvas,
	type KaleidoscopeFrame,
	type KaleidoscopeParams
} from './kaleidoscope';
import { pixelsOf, samePicture } from '$lib/components/fixtures/pixels';

// What the kaleidoscope really paints, on a browser's canvas: both adapters, pixel by pixel.

const TILE = 600;
const PARAMS: KaleidoscopeParams = {
	sectors: 8,
	repeat: 1,
	offsetDistance: 0,
	scale: 1,
	tileSize: 3,
	tileRotation: 0,
	carpetRotation: 0,
	globalRotation: 7,
	circularMask: true,
	backgroundColor: '#3366cc',
	drawBackground: false
};

/** A tile painted with these rectangles, one over the other, as a bitmap and as an SVG. */
function tileOf(...rects: { color: string; width: number }[]) {
	const bitmap = Object.assign(document.createElement('canvas'), { width: TILE, height: TILE });
	const ctx = bitmap.getContext('2d')!;
	let shapes = '';
	for (const { color, width } of rects) {
		ctx.fillStyle = color;
		ctx.fillRect(0, 0, width, TILE);
		shapes += `<rect width="${width}" height="${TILE}" fill="${color}"/>`;
	}
	const svg = `<svg viewBox="0 0 ${TILE} ${TILE}" xmlns="http://www.w3.org/2000/svg">${shapes}</svg>`;
	return { bitmap, svg };
}
/** Black everywhere: any light the kaleidoscope lets through is a defect. */
const SOLID = tileOf({ color: '#000000', width: TILE });
/** White over black, as in the Bettona mark: any black that shows is a defect. */
const COVERED = tileOf({ color: '#000000', width: TILE }, { color: '#ffffff', width: TILE });
/** Black on one side: one wedge is full, the next is empty. */
const HALF = tileOf({ color: '#000000', width: TILE / 2 });

/** The same kaleidoscope as the preview and the PNG draw it, and as the SVG does. */
async function pictures(
	params: KaleidoscopeParams,
	frame: KaleidoscopeFrame,
	{ tile = SOLID, svgFrame = frame } = {}
) {
	const canvas = Object.assign(document.createElement('canvas'), frame);
	renderKaleidoscopeToCanvas(canvas.getContext('2d')!, tile.bitmap, TILE, TILE, params, frame);
	const svg = generateKaleidoscopeSVG(tile.svg, params, svgFrame);
	return {
		canvas: await pixelsOf(canvas),
		svg: await pixelsOf(`data:image/svg+xml,${encodeURIComponent(svg)}`, frame.width)
	};
}

const pixelAt = ({ data, width }: ImageData, x: number, y: number) =>
	Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4));

/** How many pixels of the disc are not this colour, opaque, but for its smoothed rim. */
function flaws({ data, width, height }: ImageData, color: [number, number, number]): number {
	const radius = Math.min(width, height) / 2 - 3;
	const wanted = [...color, 255];
	let count = 0;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const inside = Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2) <= radius;
			const i = (y * width + x) * 4;
			if (inside && wanted.some((v, c) => Math.abs(data[i + c] - v) > 5)) count++;
		}
	}
	return count;
}

describe('the kaleidoscope, as it is painted', () => {
	it.each([4, 8, 14, 24])('%i wedges leave no line between them', async (sectors) => {
		const both = await pictures({ ...PARAMS, sectors }, { width: 600, height: 600 });
		expect([flaws(both.canvas, [0, 0, 0]), flaws(both.svg, [0, 0, 0])]).toEqual([0, 0]);
	});

	it.each([4, 8, 14, 24])('%i wedges show nothing of a colour that is covered', async (sectors) => {
		const params = { ...PARAMS, sectors };
		const both = await pictures(params, { width: 600, height: 600 }, { tile: COVERED });
		expect([flaws(both.canvas, [255, 255, 255]), flaws(both.svg, [255, 255, 255])]).toEqual([0, 0]);
	});

	it('a large PNG and the SVG cut the drawing at the same place', async () => {
		// The SVG is written for a tela of 600 units, whatever the size of the PNG.
		const both = await pictures(
			PARAMS,
			{ width: 2400, height: 2400 },
			{ tile: HALF, svgFrame: { width: 600, height: 600 } }
		);
		expect(samePicture(both.canvas, both.svg)).toBe(true);
	});

	it('the background reaches the corners, whatever the mask', async () => {
		const frame = { width: 400, height: 600 };
		const on = await pictures({ ...PARAMS, drawBackground: true }, frame);
		expect(pixelAt(on.canvas, 2, 2)).toEqual([51, 102, 204, 255]);
		expect(pixelAt(on.svg, 2, 2)).toEqual([51, 102, 204, 255]);
		const off = await pictures(PARAMS, frame);
		expect(pixelAt(off.canvas, 2, 2)[3]).toBe(0);
		expect(pixelAt(off.svg, 2, 2)[3]).toBe(0);
	});

	it('the background stays behind the drawing', async () => {
		const { canvas } = await pictures(
			{ ...PARAMS, drawBackground: true },
			{ width: 400, height: 600 }
		);
		expect(pixelAt(canvas, 200, 300)).toEqual([0, 0, 0, 255]);
	});
});
