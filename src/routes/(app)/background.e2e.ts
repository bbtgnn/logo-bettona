import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const BLACK = '#000000';
const WHITE = '#ffffff';
const NAVY = '#123456';

/** Four rings of the June mark, two mono palettes (white and navy backgrounds), one Tavolozza. */
const composition = {
	$version: 4,
	data: {
		baseRadius: 5,
		ringIncrement: 2,
		copies: 8,
		ringHeight: 0.12,
		aspectRatio: '1:1',
		monochromePalettes: [
			{ primary: BLACK, secondary: WHITE, background: WHITE },
			{ primary: BLACK, secondary: WHITE, background: NAVY }
		],
		fullPalettes: [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#0000cc', '#cccc00'] }],
		rings: [1, 3, 5, 7].map((curve, i) => ({
			id: `r${i}`,
			curveId: `builtin-${curve}`,
			arrivalCurveId: null,
			morphT: 0,
			color: i % 2 ? BLACK : WHITE
		}))
	}
};

/** Opens Composizione, in Italian, on the June mark saved before the background was its own. */
async function open(page: Page, colorMode: { mode: string; palette: number }) {
	await page.goto('/composition');
	await expect(page.getByTestId('nav-composition')).toBeVisible();
	await page.evaluate(
		([c, m]) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem('composition', c);
			localStorage.setItem('color-mode', m);
		},
		[JSON.stringify(composition), JSON.stringify({ $version: 2, data: colorMode })]
	);
	await page.reload();
	await expect(page.getByTestId('background-hex')).toBeVisible();
}

const storedJson = (page: Page, key: string) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const canvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas').first();
const hex = (page: Page) => page.getByTestId('background-hex');

/** The canvas pixel two pixels in from its top-left corner, as #rrggbb. */
async function canvasCorner(page: Page): Promise<string> {
	return canvas(page).evaluate((el) => {
		const c = el as HTMLCanvasElement;
		const copy = document.createElement('canvas');
		copy.width = c.width;
		copy.height = c.height;
		const ctx = copy.getContext('2d')!;
		ctx.drawImage(c, 0, 0);
		const [r, g, b] = ctx.getImageData(2, 2, 1, 1).data;
		return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
	});
}

/** The exported PNG's pixel two pixels in from its top-left corner, as [r, g, b, a]. */
async function exportedCorner(page: Page): Promise<number[]> {
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Esporta PNG' }).click();
	const bytes = (await readFile(await (await download).path())).toString('base64');
	return page.evaluate(async (b64) => {
		const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
		const image = await createImageBitmap(blob);
		const c = document.createElement('canvas');
		c.width = image.width;
		c.height = image.height;
		const ctx = c.getContext('2d')!;
		ctx.drawImage(image, 0, 0);
		return Array.from(ctx.getImageData(2, 2, 1, 1).data);
	}, bytes);
}

const picker = (page: Page) => page.getByLabel('Colore sfondo', { exact: true });
const include = (page: Page) => page.getByLabel('Includi sfondo');

test('an old save keeps its background', async ({ page }) => {
	await open(page, { mode: 'palette', palette: 1 });
	await expect(hex(page)).toHaveValue('#123456');
	expect(await storedJson(page, 'composition-background')).toEqual({
		$version: 1,
		data: { include: true, color: NAVY }
	});
	await expect.poll(() => canvasCorner(page)).toBe(NAVY);
});

test('in Tavolozza the colour is editable and survives a reload', async ({ page }) => {
	await open(page, { mode: 'palette', palette: 0 });
	await expect(picker(page)).toBeEnabled();
	await picker(page).fill('#336699');
	await expect(hex(page)).toHaveValue('#336699');
	await page.reload();
	await expect(hex(page)).toHaveValue('#336699');
	await expect.poll(() => canvasCorner(page)).toBe('#336699');
});

test('Includi off gives a transparent PNG, on gives the colour', async ({ page }) => {
	await open(page, { mode: 'monochrome', palette: 1 });
	await include(page).uncheck();
	expect((await exportedCorner(page))[3]).toBe(0);
	await page.reload();
	await expect(include(page)).not.toBeChecked();
	await include(page).check();
	expect(await exportedCorner(page)).toEqual([0x12, 0x34, 0x56, 255]);
});

test('changing palette in Marchio leaves the background', async ({ page }) => {
	await open(page, { mode: 'monochrome', palette: 1 });
	await page.getByTestId('nav-editor').click();
	const palettes = page.getByRole('button', { name: /^(Tavolozza|Palette) \d/ });
	await palettes.first().click();
	await expect(palettes.first()).toHaveAttribute('aria-pressed', 'true');
	await expect
		.poll(async () => (await storedJson(page, 'color-mode')).data)
		.toEqual({ mode: 'monochrome', palette: 0 });
	await page.getByTestId('nav-composition').click();
	await expect(hex(page)).toHaveValue('#123456');
	await expect.poll(() => canvasCorner(page)).toBe(NAVY);
});
