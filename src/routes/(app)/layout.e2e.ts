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
	await page.getByTestId('single-offset-toggle').click();
	await expect(page.getByTestId('single-offset-x-input')).toHaveValue('20');

	await typeIn(page, 'single-size-input', '70');
	await typeIn(page, 'single-offset-x-input', '-10');
	await page.locator('body').click();
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('single-offset-x-input')).toHaveValue('20');
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('single-size-input')).toHaveValue('60');
});
