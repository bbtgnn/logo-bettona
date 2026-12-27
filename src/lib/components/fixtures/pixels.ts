/** The pixels of a canvas, or of an image given as a data URL. */
export async function pixelsOf(source: HTMLCanvasElement | string): Promise<ImageData> {
	const img = new Image();
	img.src = typeof source === 'string' ? source : source.toDataURL();
	await img.decode();
	const c = document.createElement('canvas');
	c.width = img.naturalWidth;
	c.height = img.naturalHeight;
	const ctx = c.getContext('2d')!;
	ctx.drawImage(img, 0, 0);
	return ctx.getImageData(0, 0, c.width, c.height);
}

// The browser smooths the edges of equal shapes a little differently from place to place (up
// to 30 of 255 measured). A shape a quarter of a pixel off would exceed this.
const EDGE_TOLERANCE = 64;

/** True when the picture equals itself moved by `step` pixels, across and down. */
export function repeatsEvery({ width, height, data }: ImageData, step: number): boolean {
	const same = (a: number, b: number) => {
		for (let c = 0; c < 4; c++) {
			if (Math.abs(data[a + c] - data[b + c]) > EDGE_TOLERANCE) return false;
		}
		return true;
	};
	for (let y = 0; y < height - step; y++) {
		for (let x = 0; x < width - step; x++) {
			const here = (y * width + x) * 4;
			if (!same(here, here + step * 4) || !same(here, here + step * width * 4)) return false;
		}
	}
	return true;
}
