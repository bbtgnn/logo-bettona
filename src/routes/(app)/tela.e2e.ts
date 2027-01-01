import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const BLACK = '#000000';
const WHITE = '#ffffff';

/** The four rings of the June mark, saved with a given old aspect ratio. */
const composition = (aspectRatio: string) => ({
	$version: 4,
	data: {
		baseRadius: 5,
		ringIncrement: 2,
		copies: 8,
		ringHeight: 0.12,
		aspectRatio,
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
});

/** Opens Composizione, in Italian, on a save made before the tela had a destination. */
async function open(page: Page, aspectRatio: string, canvasFormat?: unknown) {
	await page.goto('/composition');
	await expect(page.getByTestId('nav-composition')).toBeVisible();
	await page.evaluate(
		([c, f]) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem('composition', c);
			if (f !== null) localStorage.setItem('canvas-format', f);
		},
		[
			JSON.stringify(composition(aspectRatio)),
			canvasFormat === undefined ? null : JSON.stringify(canvasFormat)
		] as const
	);
	await page.reload();
	await expect(page.getByTestId('tela-destination-screen')).toBeVisible();
}

const storedJson = (page: Page, key: string) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const pressed = (page: Page, id: string) =>
	expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true');
const selectedText = (page: Page, id: string) =>
	page.locator(`#${id}`).evaluate((el) => {
		const s = el as HTMLSelectElement;
		return s.options[s.selectedIndex]?.textContent?.trim();
	});

/** Clicks an export button and returns the downloaded file, which must have this name. */
async function download(page: Page, button: string, name: string): Promise<Buffer> {
	const event = page.waitForEvent('download');
	await page.getByRole('button', { name: button }).click();
	const file = await event;
	expect(file.suggestedFilename()).toBe(name);
	return readFile(await file.path());
}

/** A PNG's size from its IHDR chunk. */
function pngSize(bytes: Buffer): { width: number; height: number } {
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('a tall tela keeps its proportions in a low window', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 560 });
	await open(page, '9:16');
	const canvas = page.getByTestId('app-canvas').locator('canvas').first();
	await expect(canvas).toBeInViewport({ ratio: 1 });
	const { width, height } = (await canvas.boundingBox())!;
	expect(Math.abs(width / height - 9 / 16)).toBeLessThanOrEqual(0.01);
	expect(height).toBeGreaterThan(400);
});

test('an old print format opens in Stampa, converted with a backup', async ({ page }) => {
	const old = { $version: 1, data: { printFormat: 'a4', orientation: 'landscape' } };
	await open(page, '1:1', old);
	await pressed(page, 'tela-destination-print');
	expect(await selectedText(page, 'tela-print-format')).toBe('A4');
	await pressed(page, 'tela-orientation-landscape');
	await expect(page.getByText('3508 × 2480 px', { exact: true })).toBeVisible();
	expect((await storedJson(page, 'canvas-format')).$version).toBe(2);
	expect(await storedJson(page, 'bettona-backup:canvas-format:v1')).toEqual(old);
});

test('an old 4:5 canvas opens as the portrait post and exports 1080×1350', async ({ page }) => {
	await open(page, '4:5');
	await pressed(page, 'tela-destination-screen');
	expect(await selectedText(page, 'tela-screen-format')).toBe('1080×1350 · Post verticale');
	await expect(page.getByTestId('export-summary')).toHaveText('PNG 1080 × 1350 px · SVG');
	const png = await download(page, 'Esporta PNG', 'marchio-singolo-1080x1350.png');
	expect(pngSize(png)).toEqual({ width: 1080, height: 1350 });
});

test('Stampa A4 at 300 DPI exports a 2480×3508 PNG and a 210×297 mm SVG', async ({ page }) => {
	await open(page, '1:1');
	await page.getByTestId('tela-destination-print').click();
	await page.locator('#tela-print-format').selectOption('a4');
	await page.locator('#tela-dpi').selectOption('300');
	await expect(page.getByText('SVG in mm: 210 × 297 (pronto per la stampa)')).toBeVisible();
	const png = await download(page, 'Esporta PNG', 'marchio-singolo-a4-300dpi.png');
	expect(pngSize(png)).toEqual({ width: 2480, height: 3508 });
	const svg = (await download(page, 'Esporta SVG', 'marchio-singolo-a4.svg')).toString('utf8');
	const root = svg.match(/<svg\b[^>]*>/)![0];
	expect(root).toContain('width="210mm"');
	expect(root).toContain('height="297mm"');
});

test('a large sheet says that it is being made, then the name of its file', async ({ page }) => {
	await open(page, '1:1');
	await page.getByTestId('tela-destination-print').click();
	await page.locator('#tela-print-format').selectOption('a3');
	await page.locator('#tela-dpi').selectOption('600');
	const button = page.getByRole('button', { name: 'Esporta PNG' });
	// What the button says from the click on: a fast machine shows it for a moment only.
	const said = await button.evaluateHandle((el) => {
		const texts: string[] = [];
		const note = () =>
			texts.push(`${el.textContent?.trim()} ${(el as HTMLButtonElement).disabled}`);
		const options = { childList: true, characterData: true, subtree: true, attributes: true };
		new MutationObserver(note).observe(el, options);
		return texts;
	});
	const png = await download(page, 'Esporta PNG', 'marchio-singolo-a3-600dpi.png');
	expect(pngSize(png)).toEqual({ width: 7016, height: 9921 });
	await expect(page.getByTestId('toast')).toHaveText('Esportato «marchio-singolo-a3-600dpi.png»');
	expect(await said.jsonValue()).toContain('Preparo… true');
	await expect(button).toBeEnabled();
	await expect(button).toBeFocused();
});

test('the tela survives a reload and a change is undone with Cmd/Ctrl+Z', async ({ page }) => {
	await open(page, '1:1');
	await page.getByTestId('tela-destination-print').click();
	await page.locator('#tela-print-format').selectOption('a3');
	await page.getByTestId('tela-orientation-landscape').click();
	await page.locator('#tela-dpi').selectOption('150');
	await page.reload();
	await pressed(page, 'tela-destination-print');
	expect(await selectedText(page, 'tela-print-format')).toBe('A3');
	await pressed(page, 'tela-orientation-landscape');
	expect(await selectedText(page, 'tela-dpi')).toBe('150 DPI');

	await page.getByTestId('tela-destination-screen').click();
	await pressed(page, 'tela-destination-screen');
	await page.locator('body').click();
	await page.keyboard.press('ControlOrMeta+z');
	await pressed(page, 'tela-destination-print');
});
