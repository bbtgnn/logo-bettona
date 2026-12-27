/** The pixels of a canvas, or of an image given as a URL, drawn at `width` if given. */
export async function pixelsOf(
	source: HTMLCanvasElement | string,
	width?: number
): Promise<ImageData> {
	const img = new Image();
	img.src = typeof source === 'string' ? source : source.toDataURL();
	await img.decode();
	const c = document.createElement('canvas');
	c.width = width ?? img.naturalWidth;
	c.height = Math.round((c.width * img.naturalHeight) / img.naturalWidth);
	const ctx = c.getContext('2d')!;
	ctx.drawImage(img, 0, 0, c.width, c.height);
	return ctx.getImageData(0, 0, c.width, c.height);
}

/**
 * True when `a` moved by (dx, dy) is `b`, where they overlap. The browser smooths the edges of
 * equal shapes a little differently from place to place, so a few edge pixels may differ: at
 * most 1 in 1000 (measured: 1 in 37 000 for an exact grid, 1 in 33 for one half a pixel off).
 */
function matches(a: ImageData, b: ImageData, dx: number, dy: number): boolean {
	const { width, height } = a;
	if (b.width !== width || b.height !== height) return false;
	let different = 0;
	let compared = 0;
	for (let y = Math.max(0, -dy); y < Math.min(height, height - dy); y++) {
		for (let x = Math.max(0, -dx); x < Math.min(width, width - dx); x++) {
			const from = (y * width + x) * 4;
			const to = ((y + dy) * width + x + dx) * 4;
			compared++;
			for (let c = 0; c < 4; c++) {
				// Colours count as much as they show: those of near transparent pixels are noise.
				const weightA = c < 3 ? a.data[from + 3] / 255 : 1;
				const weightB = c < 3 ? b.data[to + 3] / 255 : 1;
				if (Math.abs(a.data[from + c] * weightA - b.data[to + c] * weightB) > 64) {
					different++;
					break;
				}
			}
		}
	}
	return different <= compared / 1000;
}

/** True when the two pictures are the same. */
export const samePicture = (a: ImageData, b: ImageData) => matches(a, b, 0, 0);

/** True when the picture equals itself moved by (dx, dy) pixels. */
export const movedBy = (image: ImageData, dx: number, dy: number) => matches(image, image, dx, dy);

/** True when the picture equals itself moved by `step` pixels, across and down. */
export const repeatsEvery = (image: ImageData, step: number) =>
	movedBy(image, step, 0) && movedBy(image, 0, step);
