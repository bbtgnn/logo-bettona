import { expect, test, type Page } from '@playwright/test';

const BLACK = '#000000';
const WHITE = '#ffffff';
const PALETTE = ['#aa0000', '#00bb00', '#0000cc'];

const settings = () => ({
	baseRadius: 5,
	ringIncrement: 2,
	copies: 8,
	ringHeight: 0.12,
	aspectRatio: '1:1',
	monochromePalettes: [{ primary: BLACK, secondary: WHITE, background: WHITE }],
	fullPalettes: [{ colors: PALETTE }]
});
const curves = [1, 3, 5, 7];

type SavedRing = { id: string; color: string; colorOverride?: string };

/** Four rings of the June mark, with these scheme colours and exceptions. */
function saved(version: number, rings: Array<{ color: string; colorOverride?: string }>) {
	return {
		$version: version,
		data: {
			...settings(),
			rings: rings.map((r, i) => ({
				id: `r${i}`,
				curveId: `builtin-${curves[i]}`,
				arrivalCurveId: null,
				morphT: 0,
				...r
			}))
		}
	};
}

const mode = (version: number, m: string) => ({ $version: version, data: { mode: m, palette: 0 } });

/** Opens Marchio, in Italian, on this saved composition and colour mode. */
async function open(page: Page, composition: object, colorMode: object = mode(2, 'monochrome')) {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(
		([c, m]) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem('composition', c);
			localStorage.setItem('color-mode', m);
		},
		[JSON.stringify(composition), JSON.stringify(colorMode)]
	);
	await page.reload();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
}

const storedJson = (page: Page, key: string) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const storedRings = async (page: Page): Promise<SavedRing[]> =>
	(await storedJson(page, 'composition')).data.rings;
const colorsById = (rings: SavedRing[]) => Object.fromEntries(rings.map((r) => [r.id, r.color]));
const canvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas').first();

const june = [{ color: WHITE }, { color: BLACK }, { color: WHITE }, { color: BLACK }];

test('adding a ring keeps the colours of the others', async ({ page }) => {
	await open(page, saved(4, june));
	await page.getByTestId('rings-add').click();
	await page.getByTestId('curve-tile-builtin-4').click();
	await expect.poll(async () => (await storedRings(page)).length).toBe(5);
	const rings = await storedRings(page);
	expect(rings.map((r) => r.color)).toEqual([WHITE, BLACK, WHITE, BLACK, WHITE]);
});

test('reordering in Tavolozza keeps the colours', async ({ page }) => {
	const rings = PALETTE.concat(PALETTE[0]).map((color) => ({ color }));
	await open(page, saved(4, rings), mode(2, 'palette'));
	const before = colorsById(await storedRings(page));
	// Past the middle of the row: it goes after it.
	const targetPosition = { x: 60, y: 26 };
	await page.getByTestId('ring-row-0').dragTo(page.getByTestId('ring-row-2'), { targetPosition });
	await expect
		.poll(async () => (await storedRings(page)).map((r) => r.id))
		.toEqual(['r1', 'r2', 'r0', 'r3']);
	expect(colorsById(await storedRings(page))).toEqual(before);
});

test('a ring colour exception, back to the scheme, and Undo', async ({ page }) => {
	await open(page, saved(4, june));
	await page.waitForTimeout(300);
	const plain = await canvas(page).screenshot();
	await page.getByRole('button', { name: /^Anello 2\b/ }).click();
	await expect(page.getByTestId('ring-color-1-state')).toHaveText('eredita');

	await page.getByTestId('ring-color-1-input').fill('#ff0000');
	await expect(page.getByTestId('ring-color-1-state')).toHaveText('*');
	await expect.poll(async () => (await storedRings(page))[1].colorOverride).toBe('#ff0000');
	await page.waitForTimeout(300);
	expect((await canvas(page).screenshot()).equals(plain)).toBe(false);

	await page.waitForTimeout(500);
	await page.getByTestId('ring-color-1-reset').click();
	await expect(page.getByTestId('ring-color-1-state')).toHaveText('eredita');
	await expect.poll(async () => (await storedRings(page))[1].colorOverride ?? null).toBeNull();

	await page.getByTestId('history-undo').click();
	await expect(page.getByTestId('ring-color-1-state')).toHaveText('*');
});

for (const scheme of ['monochrome', 'palette'] as const) {
	test(`Undo gives back a deleted palette in use and the ring colours (${scheme})`, async ({
		page
	}) => {
		const composition = saved(4, june);
		composition.data.monochromePalettes.push({
			primary: '#ff0000',
			secondary: '#00ff00',
			background: WHITE
		});
		composition.data.fullPalettes.push({ colors: ['#101010', '#202020'] });
		await open(page, composition, mode(2, scheme));
		const before = await storedRings(page);
		await page.getByTestId('palette-delete-0').click();
		await expect(page.getByTestId('toast')).toContainText('Tavolozza eliminata');
		await expect
			.poll(async () => (await storedRings(page)).map((r) => r.color))
			.not.toEqual(before.map((r) => r.color));
		await page.getByTestId('toast-action').click();
		await expect.poll(async () => storedRings(page)).toEqual(before);
		await expect(page.getByTestId(/^palette-delete/)).toHaveCount(2);
	});
}

test('a wrong colour in the field does not take away the next click', async ({ page }) => {
	await open(page, saved(4, june), mode(2, 'palette'));
	const field = page.getByTestId('palette-colors-input');
	const palettes = page.getByTestId(/^palette-row/);
	await expect(palettes).toHaveCount(1);
	// Leaving the field shows the message while the button is being pressed: it must not move.
	await field.fill('#ff0000, verdeacqua, #00ff00');
	await page.getByRole('button', { name: 'Nuova tavolozza' }).click();
	await expect(palettes).toHaveCount(2);
	await expect(page.getByTestId('palette-colors-error')).toHaveCount(0);
});

test('Riapplica schema gives the scheme colours and keeps exceptions', async ({ page }) => {
	const off = [
		{ color: '#123456' },
		{ color: '#123456', colorOverride: '#ff0000' },
		{ color: '#123456' },
		{ color: '#123456' }
	];
	await open(page, saved(4, off));
	await page.getByTestId('colors-reapply').click();
	await expect
		.poll(async () => (await storedRings(page)).map((r) => r.color))
		.toEqual([WHITE, BLACK, WHITE, BLACK]);
	expect((await storedRings(page))[1].colorOverride).toBe('#ff0000');
});

test('a save in the old Manual mode opens with the same look', async ({ page }) => {
	const free = ['#ff0000', BLACK, '#00ff00', '#0000ff'];
	const asExceptions = saved(4, [
		{ color: WHITE, colorOverride: '#ff0000' },
		{ color: BLACK },
		{ color: WHITE, colorOverride: '#00ff00' },
		{ color: BLACK, colorOverride: '#0000ff' }
	]);
	await open(page, asExceptions);
	await page.waitForTimeout(300);
	const expected = await canvas(page).screenshot();

	const manual = saved(
		3,
		free.map((color) => ({ color }))
	);
	await open(page, manual, mode(1, 'manual'));
	await page.waitForTimeout(300);
	expect((await canvas(page).screenshot()).equals(expected)).toBe(true);
	await expect(page.getByTestId('history-undo')).toBeDisabled();

	const rings = await storedRings(page);
	expect(rings.map((r) => r.colorOverride ?? null)).toEqual([
		'#ff0000',
		null,
		'#00ff00',
		'#0000ff'
	]);
	expect((await storedJson(page, 'composition')).$version).toBe(4);
	expect(await storedJson(page, 'color-mode')).toEqual(mode(2, 'monochrome'));
	expect(await storedJson(page, 'bettona-backup:composition:v3')).toEqual(manual);
	expect(await storedJson(page, 'bettona-backup:color-mode:v1')).toEqual(mode(1, 'manual'));
	await expect(page.getByTestId('colors-mode-monochrome')).toHaveAttribute('aria-pressed', 'true');
});

test('while a colour is chosen every ring is seen in full', async ({ page }) => {
	await open(page, saved(4, june));
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	await page.mouse.move(0, 0);
	/** How dark the darkest point of the mark is on the ring beside the chosen one: 0 is black. */
	const darkest = () =>
		canvas(page).evaluate((c: HTMLCanvasElement) => {
			const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
			let least = 255;
			for (let i = 0; i < data.length; i += 4) {
				if (data[i + 3] === 255)
					least = Math.min(least, Math.max(data[i], data[i + 1], data[i + 2]));
			}
			return least;
		});
	await expect.poll(darkest).toBeGreaterThan(100);
	await page.getByTestId('ring-color-0-hex').focus();
	await expect.poll(darkest).toBeLessThan(10);
	await page.getByTestId('ring-height-0-input').focus();
	await expect.poll(darkest).toBeGreaterThan(100);
});
