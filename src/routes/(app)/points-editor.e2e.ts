import { expect, test, type Locator, type Page } from '@playwright/test';

/** The points editor beside the mark: its room, the ring it is on, and the finger on it. */

/** Marchio, in Italian, with the Bettona mark: four rings on base curves, each with an arrival. */
async function openBettona(page: Page, width: number, height: number) {
	await page.setViewportSize({ width, height });
	await page.goto('/editor');
	await expect(page.getByTestId('empty-mark-bettona')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.reload();
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('toast-dismiss').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
}

const ringTitle = (page: Page, index: number) =>
	page.getByTestId(`ring-row-${index}`).locator('[data-ring-title]');
const mark = (page: Page) => page.getByTestId('app-canvas').locator('canvas');
const editor = (page: Page) => page.getByTestId('curve-editor-panel');
const drawing = (page: Page) => editor(page).locator('canvas');
const done = (page: Page) => page.getByTestId('curve-editor-panel-done');
const point = (page: Page, n: number) =>
	editor(page).getByRole('button', { name: `Punto ${n}`, exact: true });

async function editRing(page: Page, index: number) {
	await ringTitle(page, index).click();
	await page.getByTestId('curve-edit').click();
	await expect(drawing(page)).toBeVisible();
}

const widthOf = async (item: Locator) => (await item.boundingBox())!.width;
async function middleOf(item: Locator) {
	const { x, y, width, height } = (await item.boundingBox())!;
	return { x: x + width / 2, y: y + height / 2 };
}

test.describe('the drawing takes the room the mark does not use', () => {
	for (const [width, height, least] of [
		[1280, 720, 455],
		[1440, 900, 560],
		[1920, 1080, 630]
	]) {
		test(`beside a mark as large as before (${width}×${height})`, async ({ page }) => {
			await openBettona(page, width, height);
			const before = await widthOf(mark(page));
			await editRing(page, 1);
			expect(await widthOf(drawing(page))).toBeGreaterThanOrEqual(least);
			expect(Math.abs((await widthOf(mark(page))) - before)).toBeLessThanOrEqual(1);
			// All of it, without scrolling.
			expect(await editor(page).evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);
			await expect(mark(page)).toBeInViewport({ ratio: 1 });
			await done(page).click();
			expect(await widthOf(page.getByTestId('app-panel'))).toBe(360);
		});
	}

	test('half of an upright tablet', async ({ page }) => {
		await openBettona(page, 820, 1180);
		await editRing(page, 1);
		expect(await widthOf(drawing(page))).toBeGreaterThanOrEqual(370);
		expect(await widthOf(mark(page))).toBeGreaterThanOrEqual(370);
	});

	test('whole on a phone, with the whole mark', async ({ page }) => {
		await openBettona(page, 390, 844);
		await editRing(page, 1);
		// Its box: the canvas goes under the line around it.
		await expect(page.getByTestId('curve-editor').locator('> div').first()).toBeInViewport({
			ratio: 1
		});
		await expect(mark(page)).toBeInViewport({ ratio: 1 });
		expect(await editor(page).evaluate((e) => e.scrollTop)).toBe(0);
	});

	for (const [width, height] of [
		[1280, 720],
		[1440, 900]
	]) {
		for (const ratio of ['1:1', '16:9']) {
			test(`in Animazione too (Tela ${ratio}, ${width}×${height})`, async ({ page }) => {
				await openBettona(page, width, height);
				await page.getByTestId('nav-composition').click();
				if (ratio !== '1:1') {
					await page.getByTestId('tela-free-toggle').click();
					await page.locator('#tela-free-ratio').selectOption(ratio);
				}
				await page.getByTestId('nav-animate').click();
				await page.getByTestId('effect-advanced-morph').click();
				await expect(page.getByTestId('timeline-panel')).toBeVisible();
				const before = await widthOf(mark(page).first());
				await page.getByTestId('morph-edit-0').click();
				await expect(drawing(page)).toBeVisible();
				expect(await widthOf(drawing(page))).toBeGreaterThan(400);
				expect(Math.abs((await widthOf(mark(page).first())) - before)).toBeLessThanOrEqual(1);
			});
		}
	}
});

test('a window that changes size during a drag leaves the point where it is let go', async ({
	page
}) => {
	await openBettona(page, 1440, 900);
	await editRing(page, 1);
	const from = await middleOf(point(page, 2));
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + 30, from.y + 20, { steps: 3 });
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.mouse.move(from.x + 40, from.y + 40, { steps: 3 });
	const held = await middleOf(point(page, 2));
	expect(Math.hypot(held.x - from.x - 40, held.y - from.y - 40)).toBeLessThan(1);
	const value = page.getByTestId('curve-point-x');
	const placed = await value.inputValue();
	await page.mouse.up();
	await expect.poll(() => widthOf(drawing(page))).toBeLessThan(480);
	await expect(value).toHaveValue(placed);
});

test('the panel has its width back when Undo takes the ring away', async ({ page }) => {
	await openBettona(page, 1440, 900);
	await page.getByTestId('rings-add').click();
	await page.getByTestId('curve-tile-builtin-5').click();
	await page.getByTestId('curve-edit').click();
	expect(await widthOf(page.getByTestId('app-panel'))).toBeGreaterThan(560);
	await page.keyboard.press('ControlOrMeta+z');
	await expect(editor(page)).toHaveCount(0);
	expect(await widthOf(page.getByTestId('app-panel'))).toBe(360);
});

test('closed and opened again with the panel, the editor is as it was', async ({ page }) => {
	await openBettona(page, 1440, 900);
	await editRing(page, 1);
	const at = await middleOf(point(page, 2));
	await page.mouse.click(at.x, at.y);
	await page.keyboard.press('ControlOrMeta+b');
	await expect.poll(async () => (await page.getByTestId('app-content').boundingBox())!.x).toBe(0);
	await page.keyboard.press('ControlOrMeta+b');
	await expect.poll(async () => (await editor(page).boundingBox())!.x).toBe(0);
	await expect(point(page, 2)).toHaveAttribute('aria-pressed', 'true');
	expect(await widthOf(drawing(page))).toBeGreaterThan(560);
});

test.describe('the editor is on the chosen ring', () => {
	/** A place of a ring in the mark: on the vertical through the centre, `part` of the way up. */
	async function pressMark(page: Page, part: number) {
		const { x, y, width, height } = (await mark(page).boundingBox())!;
		await page.mouse.click(x + width / 2, y + (height / 2) * (1 - part));
	}
	const curveIds = (page: Page) =>
		page.evaluate(() =>
			JSON.parse(localStorage.getItem('composition')!).data.rings.map(
				(ring: { curveId: string }) => ring.curveId
			)
		);
	const BETTONA = ['builtin-1', 'builtin-3', 'builtin-5', 'builtin-7'];

	test('a ring pressed in the mark brings its curve', async ({ page }) => {
		await openBettona(page, 1440, 900);
		await editRing(page, 1);
		await pressMark(page, 0.78);
		const heading = editor(page).getByRole('heading');
		await expect(heading).toHaveText('Modifica «Curva 8»');
		await expect(editor(page)).toContainText('Anello 4');
		await expect(heading).toBeFocused();

		const at = await middleOf(point(page, 2));
		await page.mouse.move(at.x, at.y);
		await page.mouse.down();
		await page.mouse.move(at.x + 20, at.y + 20, { steps: 3 });
		await page.mouse.up();
		await expect.poll(async () => (await curveIds(page))[3]).not.toBe('builtin-7');
		expect((await curveIds(page)).slice(0, 3)).toEqual(BETTONA.slice(0, 3));

		// A press outside the rings is a press beside the editor, and no more.
		await pressMark(page, 0.99);
		await expect(heading).toHaveText('Modifica «Curva 8 (copia)»');
		await done(page).click();
		await expect(editor(page)).toHaveCount(0);
		await expect(ringTitle(page, 3)).toHaveAttribute('aria-current', 'true');
		await expect(page.getByTestId('curve-edit')).toBeFocused();
	});

	test('a value being typed goes to the curve it was typed for', async ({ page }) => {
		await openBettona(page, 1440, 900);
		await editRing(page, 1);
		const at = await middleOf(point(page, 2));
		await page.mouse.click(at.x, at.y);
		const x = page.getByTestId('curve-point-x');
		const typed = String(Number(await x.inputValue()) + 3);
		await x.fill(typed);
		await pressMark(page, 0.78);
		await expect(editor(page)).toContainText('Anello 4');
		await expect.poll(async () => (await curveIds(page))[1]).not.toBe('builtin-3');
		expect((await curveIds(page))[3]).toBe('builtin-7');
		await done(page).click();
		await editRing(page, 1);
		await point(page, 2).focus();
		await expect(x).toHaveValue(typed);
	});

	test('it does not wait in Marchio for who comes back', async ({ page }) => {
		await openBettona(page, 1440, 900);
		await editRing(page, 1);
		await page.getByTestId('header-about-link').click();
		await expect(page).toHaveURL(/about/);
		await page.goBack();
		await expect(ringTitle(page, 1)).toBeVisible();
		await expect(editor(page)).toHaveCount(0);
	});
});

test.describe('with a finger', () => {
	test.use({ hasTouch: true });

	/** Touches sent to the browser, which scrolls the page as with a real finger. */
	async function swipe(page: Page, from: { x: number; y: number }, dy: number, fingers = 1) {
		const browser = await page.context().newCDPSession(page);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', by = 0) =>
			browser.send('Input.dispatchTouchEvent', {
				type,
				touchPoints:
					type === 'touchEnd'
						? []
						: Array.from({ length: fingers }, (_, i) => ({ x: from.x + 40 * i, y: from.y + by }))
			});
		await touch('touchStart');
		for (let i = 1; i <= 10; i++) {
			await touch('touchMove', (dy * i) / 10);
			await page.evaluate(() => new Promise(requestAnimationFrame));
		}
		await touch('touchEnd');
		await page.waitForTimeout(300);
	}
	const scrolled = (page: Page) => editor(page).evaluate((e) => e.scrollTop);
	const places = (page: Page) =>
		editor(page)
			.locator('[data-curve-point]')
			.evaluateAll((all) => all.map((e) => e.getAttribute('style')));

	test('the drawing scrolls the panel, and a point follows the finger', async ({ page }) => {
		await openBettona(page, 320, 568);
		await editRing(page, 1);
		const box = (await drawing(page).boundingBox())!;
		const start = await places(page);
		const empty = { x: box.x + box.width * 0.7, y: box.y + box.height * 0.12 };

		await swipe(page, empty, -30, 2);
		expect(await places(page)).toEqual(start);
		await editor(page).evaluate((e) => e.scrollTo(0, 0));

		await swipe(page, await middleOf(point(page, 2)), 30);
		expect(await scrolled(page)).toBe(0);
		const moved = await places(page);
		expect(moved).not.toEqual(start);

		await swipe(page, empty, -90);
		expect(await scrolled(page)).toBeGreaterThan(40);
		expect(await places(page)).toEqual(moved);
	});

	for (const language of ['it', 'en']) {
		test(`no control covers another on the smallest phone (${language})`, async ({ page }) => {
			await openBettona(page, 320, 568);
			await page.getByTestId('language-switcher').selectOption(language);
			await editRing(page, 1);
			await editor(page).locator('[data-curve-point="1-anchor"]').focus();
			await page.getByTestId('curve-editor-advanced').click();
			await expect(page.getByTestId('curve-editor-fit')).toBeVisible();
			const wrong = await editor(page).evaluate((panel) => {
				const controls = [
					...panel.querySelectorAll<HTMLElement>(
						'button:not([data-curve-point]), label:has(input), input[type=range]'
					)
				].filter((e) => e.getClientRects().length > 0);
				const boxes = controls.map((e) => ({
					name: e.dataset.testid ?? e.textContent!.trim(),
					...e.getBoundingClientRect().toJSON()
				}));
				const found = boxes.filter((b) => b.height < 43.5).map((b) => `${b.name}: ${b.height}`);
				for (const [i, a] of boxes.entries()) {
					if (a.right > panel.clientWidth) found.push(`${a.name} out`);
					for (const b of boxes.slice(i + 1)) {
						const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
						const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
						if (across > 0.5 && down > 0.5) found.push(`${a.name} over ${b.name}`);
					}
				}
				return found;
			});
			expect(wrong).toEqual([]);
		});
	}
});
