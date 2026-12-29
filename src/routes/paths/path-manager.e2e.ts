import { test, expect, type Locator, type Page } from '@playwright/test';

test('lands on Tracciati library and creates a custom curve', async ({ page }) => {
	await page.goto('/');
	await page.evaluate(() => localStorage.clear());
	await page.reload();

	await expect(page).toHaveURL(/\/paths/);
	// base curves are seeded, listed and the canvas shows a preview
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await expect(page.getByTestId('base-curve-builtin-0')).toBeVisible();
	await expect(page.getByTestId('tracciati-preview')).toBeVisible();

	// creating a custom curve adds a CustomCurveItem row
	await expect(page.locator('[data-testid^="custom-curve-"]')).toHaveCount(0);
	await page.getByTestId('tracciati-create').click();
	await expect(page.locator('[data-testid^="custom-curve-"]')).toHaveCount(1);
});

type Shape = { cmds: string[]; crds: number[] };

// Every segment is monotonic, so its bounds are its end points (x 20..180, y 50..150) and
// the points editor puts the anchors at known places.
const ARCH: Shape = {
	cmds: ['M', 'C', 'C'],
	crds: [20, 150, 50, 150, 70, 50, 100, 50, 130, 50, 150, 150, 180, 150]
};

const ring = (id: string, curveId: string) => ({
	id,
	color: '#000000',
	morphT: 0,
	ringHeight: 0.12,
	curveId,
	arrivalCurveId: null
});

/** Opens Tracciati, in Italian, on a project with these rings and user curves. */
async function seed(page: Page, rings: object[], curves: object[] = []) {
	await page.goto('/paths');
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.evaluate(
		({ rings, curves }) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem(
				'path-library',
				JSON.stringify({ $version: 2, data: { entries: curves } })
			);
			localStorage.setItem(
				'composition',
				JSON.stringify({
					$version: 2,
					data: {
						baseRadius: 5,
						ringIncrement: 2,
						copies: 8,
						aspectRatio: '1:1',
						monochromePalettes: [
							{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }
						],
						fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }],
						rings
					}
				})
			);
		},
		{ rings, curves }
	);
	await page.reload();
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
}

const header = (page: Page) => page.getByTestId('tracciati-curve-header');
const markPreview = (page: Page) => page.getByTestId('tracciati-in-mark').locator('canvas');
const editorCanvas = (page: Page) => page.getByTestId('tracciati-editor').locator('canvas');
const storedPath = (page: Page, id: string) =>
	page.evaluate((curveId) => {
		const entries = JSON.parse(localStorage.getItem('path-library')!).data.entries;
		return entries.find((e: { id: string }) => e.id === curveId)?.path;
	}, id);

/** Where the page shows the first anchor of ARCH, before any edit. */
async function firstAnchor(canvas: Locator) {
	await canvas.scrollIntoViewIfNeeded();
	const box = (await canvas.boundingBox())!;
	// The editor fits the curve's bounds into the canvas minus a 16 px padding, centred.
	const scale = (Math.min(box.width, box.height) - 32) / 160;
	return {
		x: box.x + box.width / 2 + (20 - 100) * scale,
		y: box.y + box.height / 2 + (150 - 100) * scale
	};
}

/** Drags the first anchor of ARCH by `dy` px (and `dx`), in several moves, as a hand does. */
async function dragFirstAnchor(page: Page, canvas: Locator, dy: number, dx = 0) {
	const { x, y } = await firstAnchor(canvas);
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const part of [1 / 3, 2 / 3, 1]) {
		await page.mouse.move(x + dx * part, y + dy * part, { steps: 3 });
	}
	await page.mouse.up();
}

test('the header names the rings that use the curve', async ({ page }) => {
	await seed(page, [ring('r1', 'builtin-0'), ring('r2', 'builtin-3')]);
	await page.getByTestId('base-curve-builtin-3').click();
	await expect(header(page)).toHaveText('Curva 4 · curva di base · usata da: Anello 2');
	await expect(page.getByTestId('curve-uses-builtin-3')).toHaveText('×1');
	await expect(page.getByTestId('curve-uses-builtin-1')).toHaveCount(0);
});

test('dragging a point changes the mark live', async ({ page }) => {
	await seed(page, [ring('r1', 'u1')], [{ id: 'u1', name: 'Arco', createdAt: 1, path: ARCH }]);
	await page.getByTestId('custom-name-u1').click();
	await expect(header(page)).toContainText('usata da: Anello 1');
	const before = await markPreview(page).screenshot();

	await dragFirstAnchor(page, editorCanvas(page), -40);

	await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
	await expect.poll(async () => (await markPreview(page).screenshot()).equals(before)).toBe(false);
	await page.getByTestId('history-undo').click();
	await expect.poll(() => storedPath(page, 'u1')).toEqual(ARCH);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('a snapped curve stays on its grid', async ({ page }) => {
	await seed(page, [], [{ id: 'u1', name: 'Arco', createdAt: 1, path: ARCH }]);
	const canvas = editorCanvas(page);
	// The canvas's own pixels: a screenshot has the rounded corners of its box too, which the
	// browser does not always draw the same.
	const picture = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
	const shows = (expected: string) =>
		expect.poll(async () => (await picture()) === expected).toBe(true);
	const grid = page.getByTestId('grid-visible-toggle');
	const undo = page.getByTestId('history-undo');
	const redo = page.getByTestId('history-redo');

	await page.getByTestId('custom-name-u1').click();
	await page.getByTestId('grid-snap-toggle').click();
	await expect(undo).toBeEnabled();
	const start = await picture();
	await dragFirstAnchor(page, canvas, 10, 82);
	await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
	const placed = await picture();
	expect(placed === start).toBe(false);

	await grid.click();
	await expect(grid).toHaveAttribute('aria-checked', 'false');
	await grid.click();
	await shows(placed);
	await page.getByTestId('base-curve-builtin-8').click();
	await page.getByTestId('custom-name-u1').click();
	await shows(placed);

	// The grid was switched after the drag: Undo passes there first.
	await expect(async () => {
		await undo.click();
		await expect.poll(() => storedPath(page, 'u1'), { timeout: 500 }).toEqual(ARCH);
	}).toPass();
	await shows(start);
	await expect(async () => {
		if (await redo.isEnabled()) await redo.click();
		await expect(redo).toBeDisabled({ timeout: 100 });
	}).toPass();
	await shows(placed);

	await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
	await page.reload();
	await page.getByTestId('custom-name-u1').click();
	await shows(placed);

	await page.getByTestId('custom-duplicate-u1').click();
	await page.locator('[data-testid^="custom-name-"]').last().click();
	await expect(header(page)).toContainText('Arco (copia)');
	await shows(placed);
});

test('a drag that goes on after Undo leaves the curve in place', async ({ page }) => {
	await seed(page, [], [{ id: 'u1', name: 'Arco', createdAt: 1, path: ARCH }]);
	const canvas = editorCanvas(page);
	const picture = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
	await page.getByTestId('custom-name-u1').click();

	const { x, y } = await firstAnchor(canvas);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 40, y - 20, { steps: 3 });
	await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
	await page.keyboard.press('ControlOrMeta+z');
	await expect.poll(() => storedPath(page, 'u1')).toEqual(ARCH);
	await page.mouse.move(x + 82, y - 40, { steps: 3 });
	await page.mouse.up();
	await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);

	// Switching the grid draws the curve again.
	const placed = await picture();
	const grid = page.getByTestId('grid-visible-toggle');
	await grid.click();
	await expect.poll(async () => (await picture()) === placed).toBe(false);
	await grid.click();
	await expect.poll(async () => (await picture()) === placed).toBe(true);
});

test('Undo in the middle of a drag shows the curve as it was, once released', async ({ page }) => {
	await seed(page, [], [{ id: 'u1', name: 'Arco', createdAt: 1, path: ARCH }]);
	const canvas = editorCanvas(page);
	const picture = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
	await page.getByTestId('custom-name-u1').click();
	const { x, y } = await firstAnchor(canvas);
	const start = await picture();

	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 40, y - 20, { steps: 3 });
	await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
	await page.keyboard.press('ControlOrMeta+z');
	await expect.poll(() => storedPath(page, 'u1')).toEqual(ARCH);
	expect((await picture()) === start).toBe(false);
	await page.mouse.up();
	await expect.poll(async () => (await picture()) === start).toBe(true);
});

test('a library saved without frames is not written by looking at it', async ({ page }) => {
	const gridOptions = { visible: true, snap: true, density: 6 };
	await seed(page, [], [{ id: 'u1', name: 'Arco', createdAt: 1, path: ARCH, gridOptions }]);
	const raw = () => page.evaluate(() => localStorage.getItem('path-library'));
	const saved = await raw();
	await page.getByTestId('custom-name-u1').click();
	await expect(header(page)).toContainText('Arco');
	await page.getByTestId('nav-editor').click();
	await expect(page).toHaveURL(/\/editor/);
	await page.getByTestId('nav-paths').click();
	await expect(page.getByTestId('custom-name-u1')).toBeVisible();
	expect(await raw()).toBe(saved);
});

test('a base curve cannot be edited, only duplicated', async ({ page }) => {
	await seed(page, [ring('r1', 'builtin-0')]);
	await page.getByTestId('base-curve-builtin-0').click();
	await expect(page.getByTestId('tracciati-editor').getByTestId('grid-snap-toggle')).toHaveCount(0);

	await page.getByTestId('tracciati-duplicate-to-edit').click();
	await expect(header(page)).toHaveText(
		'Curva 1 (copia) · curva personalizzata · non usata nel marchio'
	);
	await expect(page.getByTestId('tracciati-editor').getByTestId('grid-snap-toggle')).toBeVisible();
	await expect(page.getByText('Tratteggiata: diventerebbe un nuovo anello esterno')).toBeVisible();
});

test('the chosen curve is still there after another section or language', async ({ page }) => {
	await seed(page, [ring('r1', 'builtin-0')]);
	await page.getByTestId('base-curve-builtin-8').click();
	await expect(header(page)).toContainText('Curva 9 ·');
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('ring-row-0')).toBeVisible();
	await page.getByTestId('nav-paths').click();
	await expect(header(page)).toContainText('Curva 9 ·');
	await page.getByTestId('language-switcher').selectOption('en');
	await expect(header(page)).toContainText('Curve 9 ·');
});

test('importing an SVG adds a curve', async ({ page }) => {
	await seed(page, []);
	await page.getByTestId('tracciati-import-input').setInputFiles({
		name: 'onda.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 C10 20 30 20 40 0"/></svg>'
		)
	});
	await expect(header(page)).toHaveText('onda · curva personalizzata · non usata nel marchio');
	await expect(page.locator('[data-testid^="custom-curve-"]')).toHaveCount(1);
});

test('a file that is not an SVG says so and never leaves the computer', async ({ page }) => {
	await seed(page, []);
	const events: string[] = [];
	page.on('request', (request) => events.push(request.url()));
	page.on('pageerror', (error) => events.push(error.message));
	await page.getByTestId('tracciati-import-input').setInputFiles({
		name: 'nota.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from('una nota privata')
	});
	await expect(page.getByTestId('toast')).toContainText('«nota.svg» non è un file SVG leggibile.');
	await expect(page.locator('[data-testid^="custom-curve-"]')).toHaveCount(0);
	expect(events).toEqual([]);
});

test('importing a circle leaves the page working', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await seed(page, []);
	await page.getByTestId('tracciati-import-input').setInputFiles({
		name: 'cerchio.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>'
		)
	});
	await expect(header(page)).toContainText('cerchio');
	await page.getByTestId('base-curve-builtin-9').click();
	await expect(header(page)).toContainText(/^Curva 10 /);

	await page.reload();
	await page.locator('[data-testid^="custom-name-"]').click();
	await expect(header(page)).toContainText('cerchio');
	await page.getByTestId('base-curve-builtin-8').click();
	await expect(header(page)).toContainText(/^Curva 9 /);
	expect(errors).toEqual([]);
});

test('editor and mark sit side by side on a 1280 × 720 screen, without scrolling', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await seed(
		page,
		[ring('r1', 'builtin-0')],
		[{ id: 'u1', name: 'Arco', createdAt: 1, path: ARCH }]
	);
	await page.getByTestId('custom-name-u1').click();
	const editor = (await editorCanvas(page).boundingBox())!;
	const mark = (await markPreview(page).boundingBox())!;
	expect(mark.y).toBe(editor.y);
	expect(mark.x).toBeGreaterThan(editor.x + editor.width);
	const [scrollHeight, innerHeight] = await page.evaluate(() => [
		document.documentElement.scrollHeight,
		window.innerHeight
	]);
	expect(scrollHeight).toBeLessThanOrEqual(innerHeight);
	await expect(page.getByTestId('tracciati-apply')).toBeInViewport();
});
