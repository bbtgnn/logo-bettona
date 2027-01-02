import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

type Shape = { cmds: string[]; crds: number[] };

// Not one of the base curves. Every segment is monotonic, so its bounds are its end points
// (x 20..180, y 50..150), and the points editor puts the anchors at known places.
const ARCH: Shape = {
	cmds: ['M', 'C', 'C'],
	crds: [20, 150, 50, 150, 70, 50, 100, 50, 130, 50, 150, 150, 180, 150]
};
// Base curve 1, as the library holds it: the shape of `builtin-0` in
// src/lib/state/builtin-curves.ts, which `savedNow` links. It tells where its points are drawn.
const CURVE_1: Shape = {
	cmds: ['M', 'C', 'C'],
	crds: [
		20, 134.8309709191255, 52, 134.72570776123075, 39.43817613081838, 95.94731430356411,
		68.68899521531102, 75.99677928888472, 90.43200751345759, 61.16694744979107, 146,
		62.76723670515267, 180, 65.60443479127704
	]
};

const base = {
	baseRadius: 5,
	ringIncrement: 2,
	copies: 8,
	aspectRatio: '1:1',
	monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
	fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }]
};
const ring = { color: '#000000', morphT: 0, ringHeight: 0.12 };

/** A project as the previous version saved it: version 1, each ring carries its shape. */
const savedBefore = JSON.stringify({
	$version: 1,
	data: {
		...base,
		rings: [
			{ id: 'r1', ...ring, templatePath: ARCH, secondaryTemplatePath: null },
			{ id: 'r2', ...ring, templatePath: ARCH, secondaryTemplatePath: null }
		]
	}
});

/** The same two rings in the current format, both on the base curve `builtin-0`. */
const savedNow = JSON.stringify({
	$version: 2,
	data: {
		...base,
		rings: [
			{ id: 'r1', ...ring, curveId: 'builtin-0', arrivalCurveId: null },
			{ id: 'r2', ...ring, curveId: 'builtin-0', arrivalCurveId: null }
		]
	}
});

async function seed(page: Page, composition: string) {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate((saved) => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		localStorage.setItem('composition', saved);
	}, composition);
	await page.reload();
	await expect(page.getByTestId('ring-row-1')).toBeVisible();
}

const stored = (page: Page, key: string) =>
	page.evaluate((k) => {
		const raw = localStorage.getItem(k);
		return raw ? JSON.parse(raw) : null;
	}, key);

type StoredRing = { curveId: string | null };
const storedRings = async (page: Page): Promise<StoredRing[]> =>
	(await stored(page, 'composition')).data.rings;
type StoredCurve = { id: string; name: string; path: Shape; gridOptions?: { frame?: object } };
const storedCurves = async (page: Page): Promise<StoredCurve[]> =>
	(await stored(page, 'path-library')).data.entries;

/** The SVG that Composition exports for the current marks. */
async function exportedSvg(page: Page): Promise<string> {
	await page.getByTestId('nav-composition').click();
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Esporta SVG' }).click();
	return readFile(await (await download).path(), 'utf8');
}

/** Where the points editor draws each anchor of `shape`, in CSS pixels of its canvas. */
function anchorsOn(shape: Shape, box: { width: number; height: number }) {
	const points: [number, number][] = [];
	let at = 0;
	for (const cmd of shape.cmds) {
		const n = cmd === 'C' ? 3 : cmd === 'Q' ? 2 : 1;
		points.push([shape.crds[at + 2 * (n - 1)], shape.crds[at + 2 * (n - 1) + 1]]);
		at += 2 * n;
	}
	const xs = [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0]))];
	const ys = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];
	// The editor fits the curve's bounds into the canvas minus a 16 px padding, centred.
	const scale = (Math.min(box.width, box.height) - 32) / Math.max(xs[1] - xs[0], ys[1] - ys[0]);
	return points.map(([x, y]) => ({
		x: box.width / 2 + (x - (xs[0] + xs[1]) / 2) * scale,
		y: box.height / 2 + (y - (ys[0] + ys[1]) / 2) * scale
	}));
}

/** Drags anchor `anchor` of the curve drawn in `canvas` by `dy` px, with several moves. */
async function dragAnchor(page: Page, canvas: Locator, shape: Shape, anchor: number, dy: number) {
	await canvas.scrollIntoViewIfNeeded();
	const box = (await canvas.boundingBox())!;
	const at = anchorsOn(shape, box)[anchor];
	const [x, y] = [box.x + at.x, box.y + at.y];
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const part of [1 / 3, 2 / 3, 1]) await page.mouse.move(x, y + dy * part, { steps: 3 });
	await page.mouse.up();
}

async function openCard(page: Page, name: string) {
	// The curve of the ring comes after its name.
	const trigger = page.getByRole('button', { name: new RegExp(`^${name}\\b`) });
	if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
}

/** Closes the notices of the converted project and of an export, so that the next one is alone. */
async function dismissNotices(page: Page) {
	const close = page.getByTestId('toast-dismiss');
	await expect(async () => {
		// One at a time, from the first: the others move up when it goes.
		if ((await close.count()) > 0) await close.first().click({ timeout: 1000 });
		await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 100 });
	}).toPass();
}

/** Opens the points editor of a curve in Tracciati and returns its canvas. */
async function openCurveEditor(page: Page, id: string) {
	await page.getByTestId('nav-paths').click();
	await dismissNotices(page);
	await page.getByTestId(`custom-name-${id}`).click();
	return page.getByTestId('tracciati-editor').locator('canvas');
}

test('a project saved by the previous version opens with the same picture', async ({ page }) => {
	await seed(page, savedBefore);
	await expect(page.getByTestId('toast')).toContainText('Ora gli anelli usano le curve');

	await expect.poll(async () => (await stored(page, 'composition'))?.$version).toBe(4);
	const [first, second] = await storedRings(page);
	expect(first.curveId).toBeTruthy();
	expect(second.curveId).toBe(first.curveId);
	const linked = (await storedCurves(page)).find((c) => c.id === first.curveId);
	expect(linked?.path).toEqual(ARCH);
	expect(await stored(page, 'bettona-backup:composition:v1')).toEqual(JSON.parse(savedBefore));
	await expect(page.getByTestId('history-undo')).toBeDisabled();

	const curves = (await storedCurves(page)).length;
	await page.reload();
	await expect(page.getByTestId('ring-row-1')).toBeVisible();
	await expect(page.getByTestId('toast')).toHaveCount(0);
	expect((await storedCurves(page)).length).toBe(curves);
	expect((await storedRings(page)).map((r) => r.curveId)).toEqual([first.curveId, first.curveId]);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('editing a curve in Tracciati changes every ring that uses it', async ({ page }) => {
	await seed(page, savedBefore);
	const [{ curveId }] = await storedRings(page);
	const before = await exportedSvg(page);

	const canvas = await openCurveEditor(page, curveId!);
	await dragAnchor(page, canvas, ARCH, 0, -30);
	await expect
		.poll(async () => (await storedCurves(page)).find((c) => c.id === curveId)?.path)
		.not.toEqual(ARCH);

	await page.getByTestId('nav-editor').click();
	await openCard(page, 'Anello 1');
	await openCard(page, 'Anello 2');
	const first = page.getByTestId('ring-curve-info-0');
	const second = page.getByTestId('ring-curve-info-1');
	await expect(first).toContainText('usata anche da Anello 2');
	await expect(second).toContainText('usata anche da Anello 1');
	const name = (await storedCurves(page)).find((c) => c.id === curveId)!.name;
	await expect(first).toContainText(name);
	await expect(second).toContainText(name);
	expect((await storedRings(page)).map((r) => r.curveId)).toEqual([curveId, curveId]);

	expect(await exportedSvg(page)).not.toBe(before);
});

test('dragging a point of a base curve in a ring makes one copy for that ring', async ({
	page
}) => {
	await seed(page, savedNow);
	await openCard(page, 'Anello 1');
	await expect(page.getByTestId('ring-curve-info-0')).toContainText('Curva 1');

	await page.getByTestId('ring-shape-edit-0').click();
	const canvas = page.getByTestId('curve-editor-panel').locator('canvas');
	await dragAnchor(page, canvas, CURVE_1, 1, 30);
	await expect(page.getByTestId('curve-editor-panel')).toContainText('Modifica «Curva 1 (copia)»');
	await page.getByTestId('curve-editor-panel-done').click();

	const first = page.getByTestId('ring-curve-info-0');
	await expect(first).toContainText('Curva 1 (copia)');
	await expect(page.getByTestId('toast')).toBeVisible();
	const [ring1, ring2] = await storedRings(page);
	expect(ring1.curveId).not.toBe('builtin-0');
	expect(ring2.curveId).toBe('builtin-0');
	// Any copy counts, whatever its number: one per move of the drag would be many.
	const copies = (await storedCurves(page)).filter((c) => c.name.includes('(copia)'));
	expect(copies.map((c) => c.name)).toEqual(['Curva 1 (copia)']);

	await openCard(page, 'Anello 2');
	await expect(page.getByTestId('ring-curve-info-1')).toContainText('Curva 1');
	await expect(page.getByTestId('ring-curve-info-1')).not.toContainText('(copia)');

	await page.getByTestId('history-undo').click();
	await expect(first).toContainText('Curva 1');
	await expect(first).not.toContainText('(copia)');
	expect((await storedRings(page)).map((r) => r.curveId)).toEqual(['builtin-0', 'builtin-0']);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('a drag that goes on after Undo makes one new copy, with its frame', async ({ page }) => {
	await seed(page, savedNow);
	await openCard(page, 'Anello 1');
	await page.getByTestId('ring-shape-edit-0').click();
	const panel = page.getByTestId('curve-editor-panel');
	const canvas = panel.locator('canvas');
	await canvas.scrollIntoViewIfNeeded();
	const box = (await canvas.boundingBox())!;
	const at = anchorsOn(CURVE_1, box)[1];
	const [x, y] = [box.x + at.x, box.y + at.y];
	const copies = async () =>
		(await storedCurves(page)).filter((curve) => curve.name.includes('(copia)'));

	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + 15, { steps: 3 });
	await expect(panel).toContainText('Modifica «Curva 1 (copia)»');
	await expect.poll(async () => (await copies()).length).toBe(1);
	const [first] = await copies();
	await page.keyboard.press('ControlOrMeta+z');
	await expect(panel).not.toContainText('(copia)');
	await page.mouse.move(x, y + 30, { steps: 3 });
	await page.mouse.up();

	await expect(panel).toContainText('Modifica «Curva 1 (copia)»');
	await expect.poll(async () => (await copies()).length).toBe(1);
	const [second] = await copies();
	expect(second.gridOptions?.frame).toBeDefined();
	expect(second.gridOptions?.frame).toEqual(first.gridOptions?.frame);
});

test('deleting a curve in use keeps the mark, and Undo brings the curve back', async ({ page }) => {
	await seed(page, savedBefore);
	const [{ curveId }] = await storedRings(page);
	const before = await exportedSvg(page);

	await page.getByTestId('nav-paths').click();
	await dismissNotices(page);
	await page.getByTestId(`custom-delete-${curveId}`).click();
	await expect(page.getByTestId(`custom-curve-${curveId}`)).toBeHidden();
	await expect(page.getByTestId('toast').filter({ hasText: 'Copia propria per' })).toBeVisible();

	const [first, second] = await storedRings(page);
	expect(first.curveId).not.toBe(second.curveId);
	for (const { curveId: id } of [first, second]) {
		expect((await storedCurves(page)).some((c) => c.id === id)).toBe(true);
	}
	expect(await exportedSvg(page)).toBe(before);

	await page.getByTestId('toast-action').click();
	await expect
		.poll(async () => (await storedRings(page)).map((r) => r.curveId))
		.toEqual([curveId, curveId]);
	const curves = await storedCurves(page);
	expect(curves.some((c) => c.id === curveId)).toBe(true);
	expect(curves.filter((c) => c.name.includes('(copia)'))).toHaveLength(0);
	expect(await exportedSvg(page)).toBe(before);
});

test('the first arrow on a base curve keeps the point in use, and one Undo takes back both', async ({
	page
}) => {
	await seed(page, savedNow);
	await openCard(page, 'Anello 1');
	await page.getByTestId('ring-shape-edit-0').click();
	const panel = page.getByTestId('curve-editor-panel');
	const point = panel.getByRole('button', { name: 'Punto 2', exact: true });
	await expect(panel.getByRole('heading')).toBeFocused();
	for (let i = 0; i < 6 && !(await point.evaluate((e) => e === document.activeElement)); i++) {
		await page.keyboard.press('Tab');
	}
	await expect(point).toBeFocused();
	const y = panel.getByTestId('curve-point-y');
	const before = Number(await y.inputValue());
	await page.keyboard.press('ArrowDown');
	await expect(panel).toContainText('Modifica «Curva 1 (copia)»');
	await expect(point).toBeFocused();
	await expect.poll(async () => Number(await y.inputValue())).toBeGreaterThan(before);
	await page.keyboard.press('ArrowDown');
	await expect(point).toBeFocused();

	await page.waitForTimeout(500); // the step closes after 400 ms
	await page.keyboard.press('ControlOrMeta+z');
	await expect(panel).toContainText('Modifica «Curva 1»');
	await expect(point).toBeFocused();
	await expect(y).toHaveValue(String(before));
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	expect((await storedRings(page)).map((r) => r.curveId)).toEqual(['builtin-0', 'builtin-0']);
});

/** The middle of what the keyboard uses for a point: where the point is drawn. */
async function middleOf(point: Locator) {
	const box = (await point.boundingBox())!;
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('a press on a base curve confirms the value being typed without moving the canvas', async ({
	page
}) => {
	await seed(page, savedNow);
	await openCard(page, 'Anello 1');
	await page.getByTestId('ring-shape-edit-0').click();
	const panel = page.getByTestId('curve-editor-panel');
	const point = (n: number) => panel.getByRole('button', { name: `Punto ${n}`, exact: true });
	const first = await middleOf(point(1));
	await page.mouse.click(first.x, first.y);
	await panel.getByTestId('curve-point-x').fill('30');

	const third = await middleOf(point(3));
	await page.mouse.move(third.x, third.y);
	await page.mouse.down();
	await page.mouse.move(third.x - 4, third.y);
	await expect(panel).toContainText('Modifica «Curva 1 (copia)»');
	const dragged = await middleOf(point(3));
	expect(Math.hypot(dragged.x - third.x + 4, dragged.y - third.y)).toBeLessThan(1);
	await page.mouse.up();

	await expect(panel.getByTestId('curve-point-y')).toHaveValue('65.6'); // of point 3, as it was
	await point(1).focus();
	await expect(panel.getByTestId('curve-point-x')).toHaveValue('30');
});

test('a handle out of the canvas does not shift the drawing when it is in use', async ({
	page
}) => {
	await seed(page, savedNow);
	await openCard(page, 'Anello 1');
	await page.getByTestId('ring-shape-edit-0').click();
	const panel = page.getByTestId('curve-editor-panel');
	const canvas = panel.locator('canvas');
	const handle = panel.getByRole('button', { name: 'Maniglia in uscita del punto 2' });
	await expect(panel.getByRole('heading')).toBeFocused();
	await panel.getByRole('button', { name: 'Punto 2', exact: true }).focus();
	for (let i = 0; i < 10; i++) await page.keyboard.press('Shift+ArrowRight');
	const before = (await canvas.boundingBox())!;
	for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');
	await expect(handle).toBeFocused();
	expect((await canvas.boundingBox())!.x).toBe(before.x);
	expect((await middleOf(handle)).x).toBeLessThanOrEqual(before.x + before.width);
});

test.describe('with a finger', () => {
	test.use({ viewport: { width: 1024, height: 1366 }, isMobile: true, hasTouch: true });

	test('the nearest of a point and its handle answers', async ({ page }) => {
		// Point 2 has a handle 8 units from it: about 15 px.
		const close = { ...ARCH, crds: ARCH.crds.with(8, 108) };
		await seed(page, savedBefore.replaceAll(JSON.stringify(ARCH), JSON.stringify(close)));
		const drawn = async () =>
			(await storedCurves(page)).find(({ id }) => !id.startsWith('builtin'))!;
		const curve = await drawn();
		await openCurveEditor(page, curve.id);
		const editor = page.getByTestId('tracciati-editor');
		const point = editor.getByRole('button', { name: 'Punto 2', exact: true });
		const handle = editor.getByRole('button', { name: 'Maniglia in uscita del punto 2' });
		await expect(point).toBeVisible();
		await point.scrollIntoViewIfNeeded();
		const [p, h] = [await middleOf(point), await middleOf(handle)];
		expect(h.x - p.x).toBeGreaterThan(12);
		expect(h.x - p.x).toBeLessThan(20);
		const pressed = async () => [
			await point.getAttribute('aria-pressed'),
			await handle.getAttribute('aria-pressed')
		];
		await page.touchscreen.tap(p.x, p.y - 40);
		expect(await pressed()).toEqual(['false', 'false']);
		await page.touchscreen.tap(h.x + 8, h.y);
		await expect.poll(pressed).toEqual(['false', 'true']);
		await page.touchscreen.tap(p.x - 8, p.y);
		await expect.poll(pressed).toEqual(['true', 'false']);
		await page.touchscreen.tap(h.x, h.y + 18);
		await expect.poll(pressed).toEqual(['false', 'true']);
		// A tap moves nothing.
		expect((await drawn()).path).toEqual(curve.path);
	});
});

test('a mark on a curve that is no longer a base one keeps it, as a custom curve', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	// As it was saved with eleven base curves; the shape of the tenth is in the code.
	await page.evaluate(
		({ composition, library }) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem('composition', composition);
			localStorage.setItem('path-library', library);
		},
		{
			composition: savedNow.replace('builtin-0', 'builtin-9'),
			library: JSON.stringify({
				$version: 2,
				data: {
					entries: Array.from({ length: 11 }, (_, i) => ({
						id: `builtin-${i}`,
						name: `Curva ${i + 1}`,
						createdAt: 0,
						path: CURVE_1,
						builtin: true
					}))
				}
			})
		}
	);
	await page.goto('/paths');

	await expect(page.locator('[data-testid^="base-curve-"]')).toHaveCount(8);
	await expect(page.locator('[data-testid^="custom-name-"]')).toHaveText(['Curva 10 ×1']);
	await page.getByTestId('custom-name-builtin-9').click();
	const header = page.getByTestId('tracciati-curve-header');
	await expect(header).toHaveText('Curva 10 · curva personalizzata · usata da: Anello 1');

	await page.getByTestId('custom-rename-builtin-9').click();
	await page.getByTestId('custom-rename-input-builtin-9').fill('Mia');
	await page.keyboard.press('Enter');
	await expect(header).toContainText('Mia ·');
	await page.reload();
	await page.getByTestId('custom-name-builtin-9').click();
	await expect(header).toHaveText('Mia · curva personalizzata · usata da: Anello 1');
	expect(errors).toEqual([]);
});
