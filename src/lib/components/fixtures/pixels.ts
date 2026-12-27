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

/**
 * True when the picture equals itself moved by `step` pixels, across and down. The browser
 * smooths the edges of equal shapes a little differently from place to place, so a few edge
 * pixels may differ: at most 1 in 1000 (measured: 1 in 37 000 for an exact grid, 1 in 33 for
 * one half a pixel off).
 */
export function repeatsEvery({ width, height, data }: ImageData, step: number): boolean {
	const differ = (a: number, b: number) => {
		for (let c = 0; c < 4; c++) if (Math.abs(data[a + c] - data[b + c]) > 64) return true;
		return false;
	};
	let different = 0;
	for (let y = 0; y < height - step; y++) {
		for (let x = 0; x < width - step; x++) {
			const here = (y * width + x) * 4;
			if (differ(here, here + step * 4) || differ(here, here + step * width * 4)) different++;
		}
	}
	return different <= ((width - step) * (height - step)) / 1000;
}
