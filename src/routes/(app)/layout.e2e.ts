import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const BLACK = '#000000';
const WHITE = '#ffffff';

/** The four rings of the June mark on a square tela. */
const composition = {
	$version: 4,
	data: {
		baseRadius: 5,
		ringIncrement: 2,
		copies: 8,
		ringHeight: 0.12,
		aspectRatio: '1:1',
		monochromePalettes: [{ primary: BLACK, secondary: WHITE, background: WHITE }],
		fullPalettes: [{ colors: ['#aa0000', '#00bb00'] }],
		rings: [1, 3, 5, 7].map((curve, i) => ({
			id: `r${i}`,
			curveId: `builtin-${curve}`,
			arrivalCurveId: null,
			morphT: 0,
			color: i % 2 ? BLACK : WHITE
		}))
	}
};

/** Opens Composizione, in Italian, on a save made before the layout was its own setting. */
async function open(page: Page, saved: Record<string, unknown> = {}) {
	await page.goto('/composition');
	await expect(page.getByTestId('nav-composition')).toBeVisible();
	await page.evaluate(
		(entries) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			for (const [key, value] of entries) localStorage.setItem(key, value);
		},
		Object.entries({ composition, ...saved }).map(([k, v]) => [k, JSON.stringify(v)] as const)
	);
	await page.reload();
	await expect(page.getByTestId('layout-single')).toBeVisible();
}

const storedJson = (page: Page, key: string) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

/** Clicks an export button and returns the downloaded file. */
async function download(page: Page, name: string): Promise<Buffer> {
	const event = page.waitForEvent('download');
	await page.getByRole('button', { name }).click();
	return readFile(await (await event).path());
}

/** Size of a PNG and the bounds of its drawn (non-transparent) pixels. */
function pngMark(page: Page, bytes: Buffer) {
	return page.evaluate(async (base64) => {
		const img = new Image();
		img.src = `data:image/png;base64,${base64}`;
		await img.decode();
		const c = document.createElement('canvas');
		c.width = img.naturalWidth;
		c.height = img.naturalHeight;
		const ctx = c.getContext('2d')!;
		ctx.drawImage(img, 0, 0);
		const { data } = ctx.getImageData(0, 0, c.width, c.height);
		let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
		for (let y = 0; y < c.height; y++) {
			for (let x = 0; x < c.width; x++) {
				if (data[(y * c.width + x) * 4 + 3] === 0) continue;
				x0 = Math.min(x0, x);
				y0 = Math.min(y0, y);
				x1 = Math.max(x1, x);
				y1 = Math.max(y1, y);
			}
		}
		const w = x1 - x0 + 1;
		const h = y1 - y0 + 1;
		return { width: c.width, height: c.height, side: Math.max(w, h), cx: x0 + w / 2 };
	}, bytes.toString('base64'));
}

/** Bounds of an SVG's drawing, in its viewBox units. */
function svgMark(page: Page, text: string) {
	return page.evaluate((svg) => {
		const host = document.createElement('div');
		host.innerHTML = svg;
		document.body.appendChild(host);
		const box = (host.querySelector('svg')!.firstElementChild as SVGGraphicsElement).getBBox();
		host.remove();
		return { side: Math.max(box.width, box.height), cx: box.x + box.width / 2 };
	}, text);
}

/**
 * Whether a picture equals itself moved by `step` pixels, across and down. As in
 * lib/components/fixtures/pixels.ts, 1 pixel in 1000 may differ: the browser smooths the
 * edges of equal shapes a little differently from place to place.
 */
function repeatsEvery(page: Page, dataUrl: string, step: number) {
	return page.evaluate(
		async ([src, by]) => {
			const img = new Image();
			img.src = src;
			await img.decode();
			const c = document.createElement('canvas');
			c.width = img.naturalWidth;
			c.height = img.naturalHeight;
			const ctx = c.getContext('2d')!;
			// Nearly transparent pixels have unreliable colours: compare them on white.
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, c.width, c.height);
			ctx.drawImage(img, 0, 0);
			const { width, height, data } = ctx.getImageData(0, 0, c.width, c.height);
			const differ = (a: number, b: number) =>
				[0, 1, 2].some((k) => Math.abs(data[a + k] - data[b + k]) > 64);
			let different = 0;
			for (let y = 0; y < height - by; y++) {
				for (let x = 0; x < width - by; x++) {
					const here = (y * width + x) * 4;
					if (differ(here, here + by * 4) || differ(here, here + by * width * 4)) different++;
				}
			}
			return different <= ((width - by) * (height - by)) / 1000;
		},
		[dataUrl, step] as const
	);
}

const picture = (page: Page) =>
	page
		.getByTestId('app-canvas')
		.locator('canvas')
		.evaluate((c: HTMLCanvasElement) => c.toDataURL());

async function typeIn(page: Page, testid: string, value: string) {
	const input = page.getByTestId(testid);
	await input.fill(value);
	await input.press('Enter');
}

test('an old save with the kaleidoscope on opens in Caleidoscopio, and is saved', async ({
	page
}) => {
	await open(page, {
		'bettona-kaleidoscope': { $version: 1, data: { enabled: true, sectors: 12 } }
	});
	await expect(page.getByTestId('layout-kaleidoscope')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByLabel('Settori', { exact: true })).toHaveValue('12');
	expect((await storedJson(page, 'bettona-layout'))?.data?.mode).toBe('kaleidoscope');
});

test('Singolo at 50 % is the same in PNG and SVG', async ({ page }) => {
	await open(page, {
		'composition-background': { $version: 1, data: { include: false, color: WHITE } }
	});
	await expect(page.getByTestId('single-size-input')).toHaveValue('89');
	await typeIn(page, 'single-size-input', '50');

	const png = await pngMark(page, await download(page, 'Esporta PNG'));
	expect({ width: png.width, height: png.height }).toEqual({ width: 1080, height: 1080 });
	expect(Math.abs(png.side - 540)).toBeLessThanOrEqual(3);
	expect(Math.abs(png.cx - 540)).toBeLessThanOrEqual(3);

	const text = (await download(page, 'Esporta SVG')).toString('utf8');
	expect(text.match(/<svg\b[^>]*>/)![0]).toContain('width="1080"');
	const svg = await svgMark(page, text);
	expect(Math.abs(svg.side - 300)).toBeLessThanOrEqual(2);
	expect(Math.abs(svg.cx - 300)).toBeLessThanOrEqual(2);
});

test('size and offset survive a reload and are undone with Cmd/Ctrl+Z', async ({ page }) => {
	await open(page);
	await typeIn(page, 'single-size-input', '60');
	await page.getByTestId('single-offset-toggle').click();
	await typeIn(page, 'single-offset-x-input', '20');
	await page.reload();
	await expect(page.getByTestId('single-size-input')).toHaveValue('60');
	// A moved mark opens the offset part by itself.
	await expect(page.getByTestId('single-offset-x-input')).toHaveValue('20');

	await typeIn(page, 'single-size-input', '70');
	await typeIn(page, 'single-offset-x-input', '-10');
	await page.locator('body').click();
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('single-offset-x-input')).toHaveValue('20');
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('single-size-input')).toHaveValue('60');
});

test('a C3 save opens unchanged, and Pattern exports a regular grid', async ({ page }) => {
	await open(page, {
		'composition-background': { $version: 1, data: { include: false, color: WHITE } },
		'bettona-layout': {
			$version: 1,
			data: { mode: 'single', single: { size: 0.5, offsetX: 0, offsetY: 0 } }
		}
	});
	await expect(page.getByTestId('single-size-input')).toHaveValue('50');
	await page.getByTestId('layout-pattern').click();
	await expect(page.getByTestId('pattern-size-input')).toHaveValue('25');
	await expect(page.getByTestId('pattern-spacing-input')).toHaveValue('10');

	const png = await download(page, 'Esporta PNG');
	expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080]);
	const url = `data:image/png;base64,${png.toString('base64')}`;
	// 25 % of 1080 px plus 10 % of that.
	expect(await repeatsEvery(page, url, 297)).toBe(true);
	expect(await repeatsEvery(page, url, 200)).toBe(false);

	const svg = (await download(page, 'Esporta SVG')).toString('utf8');
	expect(svg.match(/<use\b/g)).toHaveLength(25);
});

test('the pattern survives a reload and is undone with Cmd/Ctrl+Z', async ({ page }) => {
	await open(page);
	await page.getByTestId('layout-pattern').click();
	await typeIn(page, 'pattern-size-input', '40');
	await typeIn(page, 'pattern-spacing-input', '0');
	await page.reload();
	await expect(page.getByTestId('layout-pattern')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByTestId('pattern-size-input')).toHaveValue('40');
	await expect(page.getByTestId('pattern-spacing-input')).toHaveValue('0');

	await typeIn(page, 'pattern-spacing-input', '20');
	await page.locator('body').click();
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('pattern-spacing-input')).toHaveValue('0');
});

test('Play moves every mark of the pattern together; Anelli shows one mark', async ({ page }) => {
	await page.goto('/paths');
	// The Bettona mark comes with its morph already animated.
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('nav-composition').click();
	await page.getByTestId('layout-pattern').click();
	await page.getByTestId('nav-animate').click();
	const still = await picture(page);
	expect(await repeatsEvery(page, still, 165)).toBe(true);

	await page.getByTestId('timeline-play').click();
	await expect.poll(() => picture(page)).not.toBe(still);
	const moving = await picture(page);
	expect(await repeatsEvery(page, moving, 165)).toBe(true);
	expect(await repeatsEvery(page, moving, 100)).toBe(false);

	await page.getByTestId('nav-editor').click();
	await expect(page).toHaveURL(/editor/);
	// The canvas changes a moment after the address: the pages cross-fade.
	await expect.poll(async () => repeatsEvery(page, await picture(page), 165)).toBe(false);
});
