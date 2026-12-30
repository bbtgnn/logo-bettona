import { expect, test, type Locator, type Page } from '@playwright/test';

/** What the app must keep on every screen: nothing cut, nothing covered, the mark in sight. */

type Size = [width: number, height: number];
const PHONE: Size = [390, 844];
const SMALL_PHONE: Size = [320, 568];
const TABLET: Size = [820, 1180];
const DESKTOP: Size = [1280, 720];

const SECTIONS = ['paths', 'editor', 'composition', 'animate'] as const;
type Section = (typeof SECTIONS)[number];

// As a phone is: the canvases are drawn at twice their size.
test.use({ hasTouch: true, deviceScaleFactor: 2 });

let errors: string[] = [];
test.beforeEach(({ page }) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** A section on a screen of this size, in Italian, with the Bettona mark. */
async function open(
	page: Page,
	section: Section,
	[width, height]: Size,
	stores: Record<string, unknown> = {}
) {
	await page.setViewportSize({ width, height });
	await page.goto('/editor');
	await expect(page.getByTestId('empty-mark-bettona')).toBeVisible();
	await page.evaluate((entries) => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
	}, Object.entries(stores));
	await page.reload();
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('toast-dismiss').click();
	await expect(page.getByTestId('toast')).toHaveCount(0);
	await goTo(page, section);
}

async function goTo(page: Page, section: Section) {
	await page.getByTestId(`nav-${section}`).click();
	await expect(page).toHaveURL(new RegExp(`/${section}$`));
	await expect(page.getByTestId(`nav-${section}`)).toHaveAttribute('aria-current', 'page');
	await settled(page);
}

/** The panel has slid in place, and the sections have faded into each other. */
async function settled(page: Page) {
	await page.evaluate(async () => {
		await new Promise(requestAnimationFrame);
		await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
	});
}

const panel = (page: Page) => page.getByTestId('app-panel');
const content = (page: Page) => page.getByTestId('app-content');
const toggle = (page: Page) => page.getByTestId('panel-toggle');
const canvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas');

async function togglePanel(page: Page) {
	await toggle(page).tap();
	await settled(page);
}

async function box(item: Locator) {
	const { x, y, width, height } = (await item.boundingBox())!;
	return { left: x, top: y, right: x + width, bottom: y + height, width, height };
}

/** Whole inside the window, as measured and not only by the browser's rounding. */
async function expectInWindow(page: Page, item: Locator, name: string) {
	const { width, height } = page.viewportSize()!;
	const b = await box(item);
	expect(b.left, `${name}, left`).toBeGreaterThanOrEqual(-0.5);
	expect(b.top, `${name}, top`).toBeGreaterThanOrEqual(-0.5);
	expect(b.right, `${name}, right`).toBeLessThanOrEqual(width + 0.5);
	expect(b.bottom, `${name}, bottom`).toBeLessThanOrEqual(height + 0.5);
}

for (const size of [[1024, 768], TABLET, [768, 1024], PHONE, [360, 640], SMALL_PHONE] as Size[]) {
	test(`nothing goes out of the window (${size.join('×')})`, async ({ page }) => {
		await open(page, 'paths', size);
		for (const section of SECTIONS) {
			await goTo(page, section);
			await expect(panel(page)).toBeInViewport();
			// Nothing to scroll sideways, neither the page nor what scrolls by itself in it.
			const tooWide = await page.evaluate(() =>
				[
					document.documentElement,
					document.querySelector('[data-testid=app-content]')!,
					document.querySelector('[data-testid=sidebar-content]')!
				].map((e) => e.scrollWidth - e.clientWidth)
			);
			expect(tooWide, section).toEqual([0, 0, 0]);
			for (const [name, item] of [
				['panel-toggle', toggle(page)],
				['Undo', page.getByTestId('history-undo')],
				['language', page.getByTestId('language-switcher')],
				['About', page.getByTestId('header-about-link')]
			] as const) {
				await expectInWindow(page, item, `${section}, ${name}`);
			}
		}
	});
}

/** Caleidoscopio with all its settings in the timeline: more tracks than it shows at once. */
const KALEIDOSCOPE_TRACKS = [
	'globalRotation',
	'tileRotation',
	'carpetRotation',
	'scale',
	'offsetDistance',
	'tileSize'
].map((name) => `kaleidoscope.${name}`);
const MANY_TRACKS = {
	'bettona-layout': { $version: 3, data: { mode: 'kaleidoscope' } },
	'bettona-keyframes': {
		tracks: Object.fromEntries(
			KALEIDOSCOPE_TRACKS.map((paramId) => [
				paramId,
				{
					paramId,
					enabled: true,
					keyframes: [0, 1].map((time) => ({
						id: `${paramId}-${time}`,
						time,
						value: 1,
						interp: 'linear',
						handleOut: { dx: 0.33, dy: 0 },
						handleIn: { dx: -0.33, dy: 0 }
					}))
				}
			])
		)
	}
};

test('on a phone the mark stays in sight above the panel', async ({ page }) => {
	await open(page, 'editor', PHONE, MANY_TRACKS);
	for (const [section, least] of [
		['editor', 280],
		['animate', 160]
	] as const) {
		await goTo(page, section);
		// Open on arrival, as on a desktop.
		await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
		await expectInWindow(page, panel(page), `${section}, panel`);
		await expectInWindow(page, canvas(page), `${section}, canvas`);
		const [mark, below] = [await box(canvas(page)), await box(panel(page))];
		expect(mark.bottom, section).toBeLessThanOrEqual(below.top);
		expect(mark.width, section).toBeGreaterThanOrEqual(least);
		expect(below.width).toBe(PHONE[0]);
	}
	const play = await box(page.getByTestId('timeline-play'));
	expect(play.bottom).toBeLessThanOrEqual((await box(panel(page))).top);

	await togglePanel(page);
	await expect(panel(page)).not.toBeInViewport();
	const last = page.getByTestId(`track-remove-${KALEIDOSCOPE_TRACKS.at(-1)}`);
	await last.scrollIntoViewIfNeeded();
	await expectInWindow(page, last, 'last track');
	await last.tap();
	await expect(last).toHaveCount(0);
});

test('on a tablet the mark has more room than the panel', async ({ page }) => {
	await open(page, 'editor', TABLET);
	expect((await box(canvas(page))).width).toBeGreaterThanOrEqual(440);
	expect((await box(panel(page))).width).toBeLessThanOrEqual(330);
	await page.setViewportSize({ width: 1280, height: 720 });
	await expect.poll(async () => (await box(panel(page))).width).toBe(448);
});

for (const size of [
	[667, 375],
	[844, 390]
] as Size[]) {
	test(`a phone lying down keeps the panel beside the mark (${size.join('×')})`, async ({
		page
	}) => {
		await open(page, 'editor', size);
		await expectInWindow(page, panel(page), 'panel');
		await expectInWindow(page, canvas(page), 'canvas');
		const mark = await box(canvas(page));
		expect(mark.left).toBeGreaterThanOrEqual((await box(panel(page))).right);
		expect(mark.width).toBeGreaterThanOrEqual(260);
	});
}

test('the panel comes back as it was', async ({ page }) => {
	await open(page, 'editor', PHONE);
	const part = panel(page).getByRole('button', { name: 'Marchio', exact: true });
	await part.tap();
	await expect(part).toHaveAttribute('aria-expanded', 'false');
	const scroller = page.getByTestId('sidebar-content');
	// Every ring open, for something to scroll.
	for (const index of [0, 1, 2]) {
		await page
			.getByTestId(`ring-row-${index}`)
			.locator('[data-slot="collapsible-trigger"]')
			.click();
	}
	await scroller.evaluate((e) => (e.scrollTop = 200));
	await togglePanel(page);
	await expect(panel(page)).not.toBeInViewport();
	await togglePanel(page);
	await expect(part).toHaveAttribute('aria-expanded', 'false');
	expect(await scroller.evaluate((e) => e.scrollTop)).toBe(200);

	await page.setViewportSize({ width: 844, height: 390 });
	await expect.poll(async () => (await box(panel(page))).left).toBe(0);
	await expect.poll(async () => (await box(panel(page))).top).toBe(0);
	await expect(part).toHaveAttribute('aria-expanded', 'false');
});

for (const size of [DESKTOP, PHONE]) {
	test(`a closed panel is skipped by Tab (${size.join('×')})`, async ({ page }) => {
		await open(page, 'editor', size);
		await togglePanel(page);
		await toggle(page).focus();
		await page.keyboard.press('Tab');
		// Undo is off after a reload only if nothing was done: the mark was just loaded.
		await expect(page.getByTestId('history-undo')).toBeFocused();
		await toggle(page).focus();
		for (let i = 0; i < 3; i++) {
			await page.keyboard.press('Shift+Tab');
			const inside = await panel(page).evaluate((e) => e.contains(document.activeElement));
			expect(inside).toBe(false);
		}
	});

	test(`the strip about a newer version leaves room (${size.join('×')})`, async ({ page }) => {
		await open(page, 'animate', size);
		await page.evaluate(() => {
			const newValue = JSON.stringify({ $version: 99, data: {} });
			window.dispatchEvent(new StorageEvent('storage', { key: 'composition', newValue }));
		});
		const strip = page.getByRole('alert');
		await expect(strip).toBeVisible();
		await settled(page);
		const { bottom } = await box(strip);
		await expect
			.poll(async () => (await box(page.locator('header'))).top)
			.toBeGreaterThanOrEqual(bottom - 0.5);
		expect((await box(canvas(page))).top).toBeGreaterThanOrEqual(bottom);
		expect((await box(panel(page))).top).toBeGreaterThanOrEqual(bottom - 0.5);
		await expectInWindow(page, panel(page), 'panel');
		await expectInWindow(page, content(page), 'content');
		if (size === PHONE) {
			expect((await box(content(page))).bottom).toBeLessThanOrEqual(
				(await box(panel(page))).top + 0.5
			);
		}
	});
}

/** Opens every closed part of the panel, also the ones that were inside a closed one. */
async function unfold(page: Page) {
	const closed = panel(page).locator('[aria-expanded="false"]:not([aria-haspopup])');
	for (let i = 0; i < 40 && (await closed.count()) > 0; i++) await closed.first().click();
	await expect(closed).toHaveCount(0);
}

/** What sticks out of the panel or of its own box, and the titles that touch their note. */
function cutInPanel(page: Page): Promise<string[]> {
	return panel(page).evaluate((aside) => {
		const edge = aside.getBoundingClientRect();
		const found: string[] = [];
		const nameOf = (e: HTMLElement) =>
			(e.getAttribute('aria-label') || e.innerText || e.dataset.testid || e.tagName)
				.trim()
				.replace(/\s+/g, ' ')
				.slice(0, 40);
		for (const e of aside.querySelectorAll<HTMLElement>(
			'button, a, input, select, canvas, h2, label, span, p'
		)) {
			const box = e.getBoundingClientRect();
			if (box.width < 2 || e.closest('.sr-only') || !e.checkVisibility()) continue;
			if (box.right > edge.right || box.left < edge.left) found.push(`out: ${nameOf(e)}`);
			// Without a text of its own it cannot lose a piece of it: a slider's handle is a larger
			// target than it looks.
			const isText = e.innerText?.trim() && getComputedStyle(e).display !== 'inline';
			if (isText && e.scrollWidth > e.clientWidth + 1) {
				found.push(`cut: ${nameOf(e)} (${e.clientWidth} of ${e.scrollWidth})`);
			}
		}
		for (const line of aside.querySelectorAll('[data-testid^="effect-card-"] > div:first-child')) {
			const [title, note] = line.children;
			if (!note) continue;
			const text = document.createRange();
			text.selectNodeContents(title);
			const [a, b] = [text.getBoundingClientRect(), note.getBoundingClientRect()];
			if (a.right > b.left && a.bottom > b.top) found.push(`touches: ${title.textContent}`);
		}
		return found;
	});
}

for (const size of [TABLET, PHONE, SMALL_PHONE]) {
	test(`no text or button is cut in the panel (${size.join('×')})`, async ({ page }) => {
		await open(page, 'paths', size);
		for (const section of SECTIONS) {
			await goTo(page, section);
			await unfold(page);
			expect(await cutInPanel(page), section).toEqual([]);
		}
	});
}

test('the points editor is whole', async ({ page }) => {
	await open(page, 'editor', TABLET);
	await unfold(page);
	await page.getByTestId('ring-shape-edit-0').click();
	const editor = page.getByTestId('curve-editor-panel');
	for (const [width, height] of [TABLET, PHONE, [360, 640], SMALL_PHONE] as Size[]) {
		await page.setViewportSize({ width, height });
		await settled(page);
		await expect
			.poll(async () => {
				const [inside, around] = [await box(editor.locator('canvas')), await box(panel(page))];
				return inside.left >= around.left && inside.right <= around.right;
			}, `${width} px`)
			.toBe(true);
		const done = page.getByTestId('curve-editor-panel-done');
		await done.scrollIntoViewIfNeeded();
		await expectInWindow(page, done, `Fatto, ${width} px`);
	}
});

test('Tracciati is whole on a small phone', async ({ page }) => {
	await open(page, 'paths', SMALL_PHONE);
	await togglePanel(page);
	for (const testid of ['tracciati-editor', 'tracciati-in-mark']) {
		for (const item of [
			page.getByTestId(testid),
			page.getByTestId(testid).locator('canvas').first()
		]) {
			const { left, right } = await box(item);
			expect(left, testid).toBeGreaterThanOrEqual(0);
			expect(right, testid).toBeLessThanOrEqual(SMALL_PHONE[0]);
		}
	}
	// The same room, with no ring to show yet.
	await page.getByTestId('history-undo').tap();
	const empty = await box(page.getByTestId('tracciati-in-mark'));
	expect(empty.left).toBeGreaterThanOrEqual(0);
	expect(empty.right).toBeLessThanOrEqual(SMALL_PHONE[0]);
});
