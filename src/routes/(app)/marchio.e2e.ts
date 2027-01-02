import { expect, test, type Locator, type Page } from '@playwright/test';

/** What the designer works on, and its curve: all in one place, beside the mark. */

type Shape = { cmds: string[]; crds: number[] };

// Every segment is monotonic, so its bounds are its end points (x 20..180, y 50..150) and
// the points editor puts the anchors at known places.
const ARCH: Shape = {
	cmds: ['M', 'C', 'C'],
	crds: [20, 150, 50, 150, 70, 50, 100, 50, 130, 50, 150, 150, 180, 150]
};
const TWO_POINTS: Shape = { cmds: ['M', 'C'], crds: [10, 90, 40, 20, 70, 20, 100, 90] };
const WIDE: Shape = { cmds: ['M', 'C'], crds: [0, 80, 30, 10, 80, 10, 120, 80] };
const THREE_POINTS: Shape = { cmds: ['M', 'L', 'L'], crds: [0, 0, 50, 50, 100, 0] };
const WAVE_SVG = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 C10 20 30 20 40 0"/></svg>';

const ring = (id: string, curveId: string, arrivalCurveId: string | null = null) => ({
	id,
	color: '#000000',
	morphT: arrivalCurveId ? 0.5 : 0,
	ringHeight: 0.12,
	curveId,
	arrivalCurveId
});
const ARCH_CURVE = { id: 'u1', name: 'Arco', createdAt: 1, path: ARCH };

/** Opens Marchio, in Italian, on a project with these rings and curves of the designer. */
async function seed(page: Page, rings: object[], curves: object[] = []) {
	await page.goto('/editor');
	await expect(page.getByTestId('rings-add')).toBeVisible();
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
	await expect(page.getByTestId('rings-add')).toBeVisible();
}

/** The Bettona mark: four rings, each with an arrival shape. */
async function openBettona(page: Page) {
	await seed(page, []);
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('toast-dismiss').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
}

const title = (page: Page, index: number) =>
	page.getByTestId(`ring-row-${index}`).locator('[data-ring-title]');
const tile = (page: Page, id: string) => page.getByTestId(`curve-tile-${id}`);
const mine = (page: Page) => page.getByTestId('curve-custom').locator('[data-curve-tile]');
const notice = (page: Page) => page.getByTestId('toast');
const undo = (page: Page) => page.getByTestId('history-undo');
const mark = (page: Page) => page.getByTestId('app-canvas').locator('canvas');
const editor = (page: Page) => page.getByTestId('curve-editor-panel');
const editorCanvas = (page: Page) => editor(page).locator('canvas');
/** The canvas's own pixels: a screenshot has the rounded corners of its box too. */
const pixels = (canvas: Locator) => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());

const storedRings = (page: Page) =>
	page.evaluate(
		() =>
			JSON.parse(localStorage.getItem('composition')!).data.rings as {
				curveId: string;
				arrivalCurveId: string | null;
			}[]
	);
const curveIds = async (page: Page) => (await storedRings(page)).map((r) => r.curveId);
const storedPath = (page: Page, id: string) =>
	page.evaluate((curveId) => {
		const entries = JSON.parse(localStorage.getItem('path-library')!).data.entries;
		return entries.find((e: { id: string }) => e.id === curveId)?.path;
	}, id);

const importFile = (page: Page, name: string, content: string) =>
	page.getByTestId('curve-import-input').setInputFiles({
		name,
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(content)
	});

test.describe('from the Bettona mark', () => {
	/** Nothing opens over the page, and the section stays the same. */
	const sameplace = async (page: Page) => {
		await expect(page).toHaveURL(/\/editor$/);
		await expect(page.getByRole('dialog')).toHaveCount(0);
	};

	test('another curve on a ring is two presses', async ({ page }) => {
		await openBettona(page);
		await title(page, 1).click();
		await tile(page, 'builtin-0').click();
		await expect.poll(async () => (await curveIds(page))[1]).toBe('builtin-0');
		await sameplace(page);
	});

	test('a new ring is two presses, and the third is its curve changed again', async ({ page }) => {
		await openBettona(page);
		await page.getByTestId('rings-add').click();
		await tile(page, 'builtin-4').click();
		await expect.poll(async () => (await curveIds(page)).length).toBe(5);
		expect((await curveIds(page))[4]).toBe('builtin-4');
		await expect(title(page, 4)).toHaveAttribute('aria-current', 'true');
		await tile(page, 'builtin-5').click();
		await expect.poll(async () => (await curveIds(page))[4]).toBe('builtin-5');
		expect(await curveIds(page)).toHaveLength(5);
		await sameplace(page);
	});

	test('the editor of the curve in use is two presses', async ({ page }) => {
		await openBettona(page);
		await title(page, 1).click();
		await page.getByTestId('curve-edit').click();
		await expect(editor(page)).toContainText('Modifica «Curva 4»');
		await sameplace(page);
	});

	test('a curve is in the mark while the pointer is on it, and leaves no step of Undo', async ({
		page
	}) => {
		await openBettona(page);
		await page.reload(); // the steps are those of this visit
		await title(page, 1).click();
		await expect(title(page, 1)).toHaveAttribute('aria-current', 'true');
		await page.mouse.move(700, 5);
		await page.waitForTimeout(300);
		const before = await pixels(mark(page));
		await tile(page, 'builtin-0').hover();
		await expect.poll(async () => (await pixels(mark(page))) === before).toBe(false);
		await page.mouse.move(700, 5);
		await expect.poll(async () => (await pixels(mark(page))) === before).toBe(true);
		await page.waitForTimeout(500); // a step closes after 400 ms
		await expect(undo(page)).toBeDisabled();
	});
});

test('the first curve makes Ring 1 with one press', async ({ page }) => {
	await seed(page, []);
	await expect(page.getByTestId('curve-chooser')).toContainText('Curva del nuovo anello');
	await tile(page, 'builtin-2').click();
	await expect.poll(() => curveIds(page)).toEqual(['builtin-2']);
	await expect(title(page, 0)).toHaveAttribute('aria-current', 'true');
	await undo(page).click();
	await expect.poll(async () => (await storedRings(page)).length).toBe(0);
	await expect(page.getByTestId('curve-chooser')).toContainText('Curva del nuovo anello');
});

test('with the pointer still after a press, the mark has the curve that was pressed', async ({
	page
}) => {
	await seed(page, []);
	const box = (await tile(page, 'builtin-5').boundingBox())!;
	const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.35];
	await page.mouse.move(x, y, { steps: 3 });
	await page.mouse.click(x, y);
	await expect.poll(() => curveIds(page)).toEqual(['builtin-5']);
	// The list grew, and another curve is under the pointer now.
	expect((await tile(page, 'builtin-5').boundingBox())!.y).toBeGreaterThan(box.y + 20);
	await page.waitForTimeout(300);
	const shown = await pixels(mark(page));
	// Away from the curves, and the ring is still in evidence: the same picture.
	await page.mouse.move(700, 5);
	await page.waitForTimeout(300);
	expect((await pixels(mark(page))) === shown).toBe(true);

	await page.mouse.move(x, y);
	await tile(page, 'builtin-5').hover();
	await page.keyboard.press('ControlOrMeta+z');
	await expect.poll(() => curveIds(page)).toEqual([]);
	await expect(page.getByTestId('empty-mark')).toBeVisible();
});

test('a double click on a curve applies that curve', async ({ page }) => {
	await seed(page, []);
	const box = (await tile(page, 'builtin-5').boundingBox())!;
	await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height * 0.35, { delay: 30 });
	await page.waitForTimeout(300);
	expect(await curveIds(page)).toEqual(['builtin-5']);
});

test('a curve that breaks the morph is said before and after, and can be undone', async ({
	page
}) => {
	await seed(
		page,
		[ring('r1', 'u1', 'u2')],
		[
			{ id: 'u1', name: 'Petali', createdAt: 1, path: TWO_POINTS },
			{ id: 'u2', name: 'Larga', createdAt: 2, path: WIDE },
			{ id: 'u3', name: 'Tre punti', createdAt: 3, path: THREE_POINTS }
		]
	);
	await title(page, 0).click();
	await expect(page.getByTestId('curve-note')).toHaveText('In Animazione diventa Larga');
	await tile(page, 'u3').hover();
	await expect(page.getByTestId('curve-note')).toHaveText('Tre punti: perde la forma di arrivo');
	await tile(page, 'u3').click();

	await expect(notice(page)).toContainText('Forma di arrivo tolta');
	await expect
		.poll(() => storedRings(page))
		.toMatchObject([{ curveId: 'u3', arrivalCurveId: null }]);
	await notice(page).getByTestId('toast-action').click();
	await expect
		.poll(() => storedRings(page))
		.toMatchObject([{ curveId: 'u1', arrivalCurveId: 'u2' }]);
});

test('a curve says which other rings use it', async ({ page }) => {
	await seed(page, [ring('r1', 'builtin-0'), ring('r2', 'builtin-3')]);
	await title(page, 0).click();
	await expect(tile(page, 'builtin-3')).toHaveText(/Curva 4\s*Anello 2/);
	await expect(tile(page, 'builtin-3')).toHaveAccessibleName('Curva 4 · usata da: Anello 2');
	await expect(tile(page, 'builtin-0')).toHaveText('Curva 1');
	await expect(tile(page, 'builtin-1')).toHaveText('Curva 2');
});

test('the chosen ring is still there after another section or language', async ({ page }) => {
	await seed(page, [ring('r1', 'builtin-0'), ring('r2', 'builtin-7')]);
	await title(page, 1).click();
	const chooser = page.getByTestId('curve-chooser');
	await expect(chooser).toContainText('Curva di Anello 2');
	await page.getByTestId('nav-composition').click();
	await expect(chooser).toHaveCount(0);
	await page.getByTestId('nav-editor').click();
	await expect(chooser).toContainText('Curva di Anello 2');
	await page.getByTestId('language-switcher').selectOption('en');
	await expect(chooser).toContainText('Curve of Ring 2');
	await expect(tile(page, 'builtin-7')).toContainText('Curve 8');
});

test('a new curve, and an imported one, are of the ring at once and in sight', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 600 });
	const curves = Array.from({ length: 12 }, (_, i) => ({
		...ARCH_CURVE,
		id: `u${i}`,
		name: `Curva mia ${i}`,
		createdAt: i
	}));
	await seed(page, [ring('r1', 'builtin-0')], curves);
	await title(page, 0).click();
	const last = mine(page).last();
	const grid = page.getByTestId('curve-custom');
	const inUseAndInSight = async (count: number) => {
		await expect(mine(page)).toHaveCount(count);
		await expect(last).toHaveAttribute('aria-pressed', 'true');
		await expect(last).toBeInViewport({ ratio: 1 });
	};
	await page.getByTestId('curve-create').click();
	await inUseAndInSight(13);

	await grid.evaluate((e) => e.scrollTo(0, 0));
	await importFile(page, 'onda.svg', WAVE_SVG);
	await inUseAndInSight(14);
	await expect(page.getByTestId('ring-curve-name-0')).toHaveText('onda');
	// The curve and its use are one step.
	await undo(page).click();
	await expect(mine(page)).toHaveCount(13);
	await expect(page.getByTestId('ring-curve-name-0')).toHaveText('Nuova curva 1');
});

test('a file that is not an SVG says so and never leaves the computer', async ({ page }) => {
	await seed(page, []);
	const events: string[] = [];
	page.on('request', (request) => events.push(request.url()));
	page.on('pageerror', (error) => events.push(error.message));
	await importFile(page, 'nota.svg', 'una nota privata');
	await expect(notice(page)).toContainText('«nota.svg» non è un file SVG leggibile.');
	await expect(page.getByTestId('curve-custom')).toHaveCount(0);
	expect(await storedRings(page)).toEqual([]);
	expect(events).toEqual([]);
});

test('importing a circle leaves the page working', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await seed(page, []);
	await importFile(
		page,
		'cerchio.svg',
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>'
	);
	const name = page.getByTestId('ring-curve-name-0');
	await expect(name).toHaveText('cerchio');
	await page.getByTestId('curve-edit').click();
	await expect(editor(page)).toContainText('Modifica «cerchio»');
	await page.getByTestId('curve-editor-panel-done').click();
	await tile(page, 'builtin-6').click();
	await expect(name).toHaveText('Curva 7');

	await page.reload();
	await title(page, 0).click();
	await mine(page).click();
	await expect(name).toHaveText('cerchio');
	await tile(page, 'builtin-7').click();
	await expect(name).toHaveText('Curva 8');
	expect(errors).toEqual([]);
});

test('a library saved without frames is not written by looking at it', async ({ page }) => {
	const gridOptions = { visible: true, snap: true, density: 6 };
	await seed(page, [ring('r1', 'u1')], [{ ...ARCH_CURVE, gridOptions }]);
	const raw = () => page.evaluate(() => localStorage.getItem('path-library'));
	const saved = await raw();
	await title(page, 0).click();
	await page.getByTestId('curve-edit').click();
	await expect(editor(page)).toContainText('Arco');
	await page.getByTestId('curve-editor-panel-done').click();
	await page.getByTestId('nav-composition').click();
	await expect(page).toHaveURL(/\/composition/);
	await page.getByTestId('nav-editor').click();
	await expect(tile(page, 'u1')).toBeVisible();
	expect(await raw()).toBe(saved);
});

test.describe('the points of a curve', () => {
	const openEditor = async (page: Page) => {
		await title(page, 0).click();
		await page.getByTestId('curve-edit').click();
		await expect(editorCanvas(page)).toBeVisible();
	};
	const close = (page: Page) => page.getByTestId('curve-editor-panel-done').click();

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

	/** Drags the first anchor of ARCH, in several moves, as a hand does. */
	async function dragFirstAnchor(page: Page, dx: number, dy: number) {
		const { x, y } = await firstAnchor(editorCanvas(page));
		await page.mouse.move(x, y);
		await page.mouse.down();
		for (const part of [1 / 3, 2 / 3, 1]) {
			await page.mouse.move(x + dx * part, y + dy * part, { steps: 3 });
		}
		await page.mouse.up();
	}

	test('a snapped curve stays on its grid', async ({ page }) => {
		await seed(page, [ring('r1', 'u1')], [ARCH_CURVE]);
		const picture = () => pixels(editorCanvas(page));
		const shows = (expected: string) =>
			expect.poll(async () => (await picture()) === expected).toBe(true);
		const grid = page.getByTestId('grid-visible-toggle');
		const redo = page.getByTestId('history-redo');

		await openEditor(page);
		await page.getByTestId('grid-snap-toggle').click();
		await expect(undo(page)).toBeEnabled();
		const start = await picture();
		await dragFirstAnchor(page, 82, 10);
		await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
		const placed = await picture();
		expect(placed === start).toBe(false);

		await grid.click();
		await expect(grid).not.toBeChecked();
		await grid.click();
		await shows(placed);
		await close(page);
		await openEditor(page);
		await shows(placed);

		// The grid was switched after the drag: Undo passes there first.
		await expect(async () => {
			await undo(page).click();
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
		await openEditor(page);
		await shows(placed);

		await close(page);
		await page.getByTestId('curve-menu-u1').click();
		await page.getByTestId('curve-duplicate-u1').click();
		await mine(page).last().click();
		await expect(page.getByTestId('ring-curve-name-0')).toHaveText('Arco (copia)');
		await openEditor(page);
		await shows(placed);
	});

	test('a drag that goes on after Undo leaves the curve in place', async ({ page }) => {
		await seed(page, [ring('r1', 'u1')], [ARCH_CURVE]);
		const picture = () => pixels(editorCanvas(page));
		await openEditor(page);
		const { x, y } = await firstAnchor(editorCanvas(page));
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

	test('Undo in the middle of a drag shows the curve as it was, once released', async ({
		page
	}) => {
		await seed(page, [ring('r1', 'u1')], [ARCH_CURVE]);
		const picture = () => pixels(editorCanvas(page));
		await openEditor(page);
		const { x, y } = await firstAnchor(editorCanvas(page));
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

	test('the editor says what Shift does, and which side is outside', async ({ page }) => {
		await seed(page, [ring('r1', 'u1')], [ARCH_CURVE]);
		await openEditor(page);
		const snap = (await page.getByTestId('grid-snap-toggle').boundingBox())!;
		const hint = (await page.getByText('Maiusc: vincola a 45°').boundingBox())!;
		expect(hint.x).toBeGreaterThan(snap.x + snap.width);
		expect(Math.abs(hint.y + hint.height / 2 - (snap.y + snap.height / 2))).toBeLessThan(2);

		const canvas = (await editorCanvas(page).boundingBox())!;
		const outside = (await editor(page).getByText('esterno', { exact: true }).boundingBox())!;
		const inside = (await editor(page).getByText('interno', { exact: true }).boundingBox())!;
		expect(outside.y).toBeGreaterThanOrEqual(canvas.y);
		expect(outside.y + outside.height).toBeLessThanOrEqual(canvas.y + 17);
		expect(inside.y).toBeGreaterThanOrEqual(canvas.y + canvas.height - 17);
		expect(inside.y + inside.height).toBeLessThanOrEqual(canvas.y + canvas.height + 1);
	});

	test('on a phone the mark is whole in sight while a curve is chosen and shaped', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await seed(page, [ring('r1', 'u1'), ring('r2', 'builtin-3')], [ARCH_CURVE]);
		const whole = async () => {
			await expect(mark(page)).toBeInViewport({ ratio: 1 });
			await expect(page.getByTestId('panel-toggle')).toHaveAttribute('aria-expanded', 'true');
			// Nor is it under the panel.
			const panel = (await page.getByTestId('app-panel').boundingBox())!;
			const canvas = (await mark(page).boundingBox())!;
			expect(canvas.y + canvas.height).toBeLessThanOrEqual(panel.y + 1);
		};
		await title(page, 0).click();
		await whole();
		await mine(page).first().scrollIntoViewIfNeeded();
		await whole();
		await tile(page, 'builtin-5').click();
		await whole();
		await tile(page, 'u1').click();

		await page.getByTestId('curve-edit').click();
		const before = await pixels(mark(page));
		await dragFirstAnchor(page, 0, -40);
		await expect.poll(() => storedPath(page, 'u1')).not.toEqual(ARCH);
		await expect.poll(async () => (await pixels(mark(page))) === before).toBe(false);
		await whole();
	});
});
