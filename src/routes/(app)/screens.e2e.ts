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

type Stores = Record<string, unknown>;

/** Anelli on a screen of this size, in Italian, from this saved data. */
async function load(page: Page, [width, height]: Size, stores: Stores = {}) {
	await page.setViewportSize({ width, height });
	await page.goto('/editor');
	await expect(page.getByTestId('empty-mark-bettona')).toBeVisible();
	await page.evaluate((entries) => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
	}, Object.entries(stores));
	await page.reload();
}

/** A section on a screen of this size, in Italian, with the Bettona mark. */
async function open(page: Page, section: Section, size: Size, stores: Stores = {}) {
	await load(page, size, stores);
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
/** On a phone, what scrolls between the header and the panel. */
const scroller = (page: Page) => page.getByTestId('app-scroller');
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

for (const size of [
	[1024, 768],
	TABLET,
	[768, 1024],
	PHONE,
	[360, 640],
	SMALL_PHONE,
	// Lying down.
	[640, 360],
	[568, 320],
	// With the keyboard of the phone up, where it takes room from the page.
	[390, 380],
	// 1280 × 1024 at 400 %.
	[320, 256]
] as Size[]) {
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
					document.querySelector('[data-testid=app-scroller]')!,
					document.querySelector('[data-testid=sidebar-content]')!
				].map((e) => e.scrollWidth - e.clientWidth)
			);
			expect(tooWide, section).toEqual([0, 0, 0, 0]);
			for (const [name, item] of [
				['panel-toggle', toggle(page)],
				['Undo', page.getByTestId('history-undo')],
				['language', page.getByTestId('language-switcher')],
				['About', page.getByTestId('header-about-link')]
			] as const) {
				await expectInWindow(page, item, `${section}, ${name}`);
			}
			await expect.poll(() => isOnTop(toggle(page)), section).toBe(true);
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
	await expect.poll(async () => (await box(panel(page))).width).toBe(360);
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

for (const size of [TABLET, PHONE, SMALL_PHONE]) {
	test(`the names of the sections are whole and apart (${size.join('×')})`, async ({ page }) => {
		await open(page, 'paths', size);
		for (const [language, expected] of [
			['it', ['Tracciati', 'Anelli', 'Composizione', 'Animazione']],
			['en', ['Paths', 'Rings', 'Composition', 'Animate']]
		] as const) {
			await page.evaluate((l) => localStorage.setItem('PARAGLIDE_LOCALE', l), language);
			await page.reload();
			await expect(page.getByTestId('nav-editor')).toHaveText(expected[1]);
			await settled(page);
			const names = await page.getByTestId('workspace-nav').evaluate((nav) =>
				[...nav.querySelectorAll('a')].map((link) => {
					const text = document.createRange();
					text.selectNodeContents(link);
					const [name, tab] = [text.getBoundingClientRect(), link.getBoundingClientRect()];
					const whole = name.left >= tab.left && name.right <= tab.right;
					return { text: link.innerText.trim(), left: name.left, right: name.right, whole };
				})
			);
			expect(names.map(({ text }) => text)).toEqual(expected);
			expect(names.filter(({ whole }) => !whole)).toEqual([]);
			for (let i = 1; i < names.length; i++) {
				expect(names[i].left - names[i - 1].right, names[i].text).toBeGreaterThanOrEqual(5);
			}
		}
	});
}

test('the name of a value of the timeline is whole on a small phone', async ({ page }) => {
	await open(page, 'animate', SMALL_PHONE);
	await page.locator('[data-keyframe]').first().click();
	const name = page.getByTestId('timeline-inspector').getByText('Valore', { exact: true });
	await expect(name).toBeVisible();
	expect(await name.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
});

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

test('the editor does not speak of Shift to a finger', async ({ page }) => {
	await open(page, 'paths', TABLET);
	await page.getByTestId('tracciati-create').tap();
	await expect(page.getByTestId('grid-snap-toggle')).toBeVisible();
	await expect(page.getByText('Maiusc: vincola a 45°')).toBeHidden();
});

for (const size of [DESKTOP, TABLET, PHONE, SMALL_PHONE]) {
	test(`no title goes under the cross of a side sheet, as wide as a phone (${size.join('×')})`, async ({
		page
	}) => {
		await open(page, 'editor', size);
		for (const [section, opener] of [
			['editor', 'ring-shape-change-0'],
			['animate', 'morph-change-0'],
			['paths', 'tracciati-apply']
		] as const) {
			if (section !== 'editor') await goTo(page, section);
			if (section === 'paths' && size[0] < 640) await togglePanel(page);
			if (section === 'editor') await page.locator('[data-ring-title]').first().click();
			if (section === 'animate') {
				await page.getByTestId('effect-card-morph').getByText('Avanzate').click();
			}
			await page.getByTestId(opener).click();
			const sheet = page.getByRole('dialog');
			await expect(sheet).toBeVisible();
			await settled(page);
			if (size[0] < 640) expect.soft((await box(sheet)).left, section).toBe(0);
			const under = await sheet.evaluate((e) => {
				const cross = e.querySelector('[data-slot="sheet-close"], :scope > button:last-of-type')!;
				const { left, bottom } = cross.getBoundingClientRect();
				const found: string[] = [];
				for (const line of e.querySelectorAll('[data-slot="sheet-header"] > *')) {
					const words = document.createRange();
					words.selectNodeContents(line);
					for (const at of words.getClientRects()) {
						if (at.right > left && at.top < bottom) found.push(line.textContent!.trim());
					}
				}
				return found;
			});
			expect.soft(under, section).toEqual([]);
			await page.keyboard.press('Escape');
			await expect(sheet).toBeHidden();
		}
	});
}

for (const size of [[1280, 600], PHONE, SMALL_PHONE] as Size[]) {
	test(`the library scrolls to its last curve, with the preview in sight (${size.join('×')})`, async ({
		page
	}) => {
		await open(page, 'editor', size);
		await page.locator('[data-ring-title]').first().click();
		await page.getByTestId('ring-shape-change-0').click();
		const sheet = page.getByRole('dialog');
		await expect(sheet).toBeVisible();
		await settled(page);

		const last = page.locator('[data-testid^="library-picker-entry-"]').last();
		await last.scrollIntoViewIfNeeded();
		await last.hover();
		const preview = await box(page.getByTestId('path-preview').locator('canvas'));
		const [sheetBox, lastBox] = [await box(sheet), await box(last)];
		expect(lastBox.bottom).toBeLessThanOrEqual(preview.top);
		expect(preview.left).toBeGreaterThanOrEqual(0);
		expect(preview.right).toBeLessThanOrEqual(size[0]);
		expect(preview.bottom).toBeLessThanOrEqual(size[1]);
		await expectInWindow(page, page.getByTestId('library-picker-confirm'), 'Applica');

		const first = await box(page.locator('[data-testid^="library-picker-entry-"]').first());
		expect(first.left - sheetBox.left).toBeGreaterThanOrEqual(16);
		const third = await box(page.locator('[data-testid^="library-picker-entry-"]').nth(2));
		expect(sheetBox.right - third.right).toBeGreaterThanOrEqual(16);
	});
}

for (const size of [[1440, 900], [1280, 600], SMALL_PHONE] as Size[]) {
	for (const section of ['composition', 'animate'] as const) {
		test(`the export is always in sight (${section}, ${size.join('×')})`, async ({ page }) => {
			await open(page, section, size);
			const scroller = page.getByTestId('sidebar-content');
			const foot = page.locator('[data-panel-foot]');
			const buttons = foot.getByRole('button', { name: /^Esporta (SVG|PNG|video)/ });
			const inSight = async (when: string) => {
				await expect(buttons).toHaveCount(section === 'composition' ? 2 : 1);
				for (const button of await buttons.all()) await expectInWindow(page, button, when);
			};
			await inSight('at the top');
			await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
			await inSight('at the end');
			const [panelBox, footBox] = [await box(scroller), await box(foot)];
			expect(footBox.height).toBeLessThanOrEqual(panelBox.height / 3);

			// A control that gets the focus, as with Tab, is not under it.
			const covered = await page.evaluate(() => {
				const list = document.querySelector('[data-testid="sidebar-content"]')!;
				const under = list.querySelector('[data-panel-foot]')!;
				const found: string[] = [];
				const all = list.querySelectorAll<HTMLElement>(
					'a, button, input, select, [role="slider"], [tabindex="0"]'
				);
				list.scrollTo(0, 0);
				let reached = 0;
				for (const control of all) {
					if (under.contains(control) || !control.checkVisibility()) continue;
					control.focus();
					if (document.activeElement !== control) continue;
					reached += 1;
					const bottom = control.getBoundingClientRect().bottom;
					if (bottom > under.getBoundingClientRect().top)
						found.push(control.getAttribute('aria-label') ?? control.textContent ?? control.id);
				}
				return { found, reached };
			});
			expect(covered.found).toEqual([]);
			expect(covered.reached).toBeGreaterThan(8);

			// The section with the details can be closed.
			await scroller.getByRole('button', { name: /^Esporta( video)?$/, expanded: true }).click();
			await inSight('with its section closed');
		});
	}
}

/** The controls of the page that a notice is over, even in part. */
function coveredByNotice(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const notices = [...document.querySelectorAll('[data-testid="toast"]')];
		const controls = document.querySelectorAll<HTMLElement>(
			'a, button, input, select, label, [role="slider"]'
		);
		const found: string[] = [];
		for (const control of controls) {
			if (notices.some((notice) => notice.contains(control)) || !control.checkVisibility())
				continue;
			const b = control.getBoundingClientRect();
			for (const notice of notices) {
				const a = notice.getBoundingClientRect();
				const [x, y] = [
					Math.min(a.right, b.right) - Math.max(a.left, b.left),
					Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
				];
				if (x > 0 && y > 0) found.push(control.getAttribute('aria-label') ?? control.innerText);
			}
		}
		return found;
	});
}

/** Nothing is over the middle of it. */
const isOnTop = (item: Locator) =>
	item.evaluate((e) => {
		const { x, y, width, height } = e.getBoundingClientRect();
		return e.contains(document.elementFromPoint(x + width / 2, y + height / 2));
	});

/** A project from before the curves were in the library: opening it gives the longest notice. */
const OLD_PROJECT = {
	composition: {
		baseRadius: 5,
		ringIncrement: 2,
		copies: 8,
		aspectRatio: '1:1',
		rings: [
			{
				id: 'r1',
				color: '#000000',
				templatePath: { cmds: ['M', 'L', 'L'], crds: [20, 100, 90, 60, 180, 100] },
				secondaryTemplatePath: null,
				morphT: 0,
				ringHeight: 0.12
			}
		],
		monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
		fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }]
	}
};

test('Annulla of a notice can be pressed with the panel open', async ({ page }) => {
	await open(page, 'editor', PHONE);
	await page.getByTestId('mark-clear').tap();
	const undo = page.getByTestId('toast-action');
	await expect(undo).toHaveText('Annulla');
	expect(await isOnTop(undo)).toBe(true);
	await undo.tap();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
	await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
	await expectInWindow(page, panel(page), 'panel');
});

test('a notice leaves the keyframe controls free', async ({ page }) => {
	await open(page, 'animate', DESKTOP);
	await page.locator('[data-testid^="kf-"]').first().click();
	await expect(page.getByTestId('timeline-inspector')).toBeVisible();
	await page.getByTestId('timeline-duration').fill('100000');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('toast')).toBeVisible();
	expect(await coveredByNotice(page)).toEqual([]);
});

for (const size of [DESKTOP, TABLET, PHONE]) {
	test(`a long notice covers no control (${size.join('×')})`, async ({ page }) => {
		await load(page, size, OLD_PROJECT);
		await expect(page.getByTestId('toast')).toContainText('Ora gli anelli usano le curve');
		await expectInWindow(page, page.getByTestId('toast'), 'notice');
		expect(await coveredByNotice(page)).toEqual([]);
	});
}

test('a long notice fits a small phone', async ({ page }) => {
	const notice = page.getByTestId('toast');
	await load(page, SMALL_PHONE, OLD_PROJECT);
	await expect(notice).toContainText('Ora gli anelli usano le curve');
	await expectInWindow(page, notice, 'long text');
	await expectInWindow(page, page.getByTestId('toast-dismiss'), 'long text, close');
	await page.getByTestId('toast-dismiss').tap();

	await goTo(page, 'paths');
	await page.getByTestId('tracciati-apply').scrollIntoViewIfNeeded();
	await page.getByTestId('tracciati-apply').tap();
	await page.getByTestId('apply-confirm').tap();
	await expect(notice).toContainText('Anello 2');
	await expectInWindow(page, notice, 'two buttons');
	for (const testid of ['toast-action', 'toast-secondary-action', 'toast-dismiss']) {
		const button = page.getByTestId(testid);
		await expectInWindow(page, button, testid);
		await expect.poll(() => isOnTop(button), testid).toBe(true);
		// Its text is whole.
		expect(await button.evaluate((e) => e.scrollWidth - e.clientWidth), testid).toBe(0);
	}
	await page.getByTestId('toast-secondary-action').tap();
	await expect(page).toHaveURL(/\/editor$/);
});

test('a notice stays above a side panel', async ({ page }) => {
	await open(page, 'paths', PHONE);
	await page.getByTestId('tracciati-create').tap();
	await page.getByTestId('tracciati-apply').scrollIntoViewIfNeeded();
	await page.getByTestId('tracciati-apply').tap();
	await page.getByTestId('apply-confirm').tap();
	await expect(page.getByTestId('toast')).toContainText('Anello 5');
	await page.getByTestId('tracciati-apply').tap();
	await expect(page.getByTestId('apply-confirm')).toBeVisible();
	await settled(page);
	const undo = page.getByTestId('toast-action');
	expect(await isOnTop(undo)).toBe(true);
	await undo.tap();
	await expect(page.getByTestId('toast')).toHaveCount(0);
	await expect.poll(() => storedRingCount(page)).toBe(4);
});

const storedRingCount = (page: Page) =>
	page.evaluate(() => JSON.parse(localStorage.getItem('composition')!).data.rings.length);

/** Starts recording a video of 20 s: more than a test needs. */
async function record(page: Page, size: Size) {
	await open(page, 'animate', size);
	await page.getByTestId('timeline-duration').fill('20');
	await page.keyboard.press('Enter');
	await page.getByTestId('export-video').scrollIntoViewIfNeeded();
	await settled(page);
	const parts = [canvas(page), page.getByTestId('timeline-panel'), page.locator('header')];
	const before = await Promise.all(parts.map(box));
	await page.getByTestId('export-video').tap();
	await expect(page.getByRole('progressbar')).toBeVisible();
	return { parts, before };
}

for (const size of [DESKTOP, PHONE]) {
	test(`Interrompi is there with the panel closed (${size.join('×')})`, async ({ page }) => {
		let downloads = 0;
		page.on('download', () => downloads++);
		await record(page, size);
		await togglePanel(page);
		const bar = page.getByRole('progressbar');
		const percent = async () => Number(await bar.getAttribute('aria-valuenow'));
		await expect.poll(percent).toBeGreaterThan(2);
		const stop = page.getByTestId('export-video-cancel');
		await expectInWindow(page, stop, 'Interrompi');
		await expectInWindow(page, bar, 'progress');
		await expectInWindow(page, page.getByText(/^Registro il video… \d+%$/), 'percentage');
		expect(await isOnTop(stop)).toBe(true);
		await stop.tap();
		await expect(bar).toHaveCount(0);
		await expect(toggle(page)).toBeFocused();
		await expect(page.getByTestId('language-switcher')).toBeEnabled();
		expect(downloads).toBe(0);
	});
}

for (const size of [DESKTOP, PHONE, SMALL_PHONE]) {
	test(`the mark does not move when a recording starts (${size.join('×')})`, async ({ page }) => {
		const { parts, before } = await record(page, size);
		expect(await Promise.all(parts.map(box))).toEqual(before);
		await page.getByTestId('export-video-cancel').tap();
		await expect(page.getByTestId('export-video')).toBeFocused();
		expect(await Promise.all(parts.map(box))).toEqual(before);
	});
}

/** Four points: the Bettona mark's arrival shapes have three, so they would go. */
const ZIGZAG_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L5 10 L15 10 L20 0"/></svg>';

/**
 * "Usa questa curva" for a new curve, on the Bettona mark: ring 1 has no arrival shape to lose,
 * ring 2 has a long name, and rings 2 to 4 would lose their arrival shape.
 */
async function openApplySheet(page: Page, size: Size) {
	await open(page, 'editor', size);
	await expect.poll(() => page.evaluate(() => localStorage.getItem('composition'))).toContain('"r');
	await page.evaluate(() => {
		const saved = JSON.parse(localStorage.getItem('composition')!);
		saved.data.rings[0].arrivalCurveId = null;
		saved.data.rings[1].name = 'Petali interni larghi';
		localStorage.setItem('composition', JSON.stringify(saved));
	});
	await page.reload();
	await expect(page.getByTestId('ring-row-1')).toContainText('Petali interni larghi');
	await goTo(page, 'paths');
	await page.getByTestId('tracciati-import-input').setInputFiles({
		name: 'Zigzag.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(ZIGZAG_SVG)
	});
	await expect(page.getByTestId('tracciati-curve-header')).toContainText('Zigzag');
	await page.getByTestId('tracciati-apply').scrollIntoViewIfNeeded();
	await page.getByTestId('tracciati-apply').tap();
	await expect(page.getByTestId('apply-confirm')).toBeVisible();
	await settled(page);
}

const ringTitle = (page: Page, index: number) =>
	page.getByTestId(`apply-target-existing-${index}`).getByText(/^Anello/);

for (const size of [PHONE, SMALL_PHONE]) {
	test(`ring names are whole when a curve is used (${size.join('×')})`, async ({ page }) => {
		await openApplySheet(page, size);
		await expect(ringTitle(page, 1)).toHaveText('Anello 2 «Petali interni larghi»');
		for (const index of [0, 1, 2, 3]) {
			await page.getByTestId(`apply-target-existing-${index}`).scrollIntoViewIfNeeded();
			const lost = await ringTitle(page, index).evaluate((e) => e.scrollWidth - e.clientWidth);
			expect(lost, `name ${index + 1}`).toBeLessThanOrEqual(0);
			for (const part of ['apply-shape-now', 'apply-shape-next']) {
				await expectInWindow(page, page.getByTestId(`${part}-${index}`), `${part} ${index + 1}`);
			}
			const warning = page.getByTestId(`apply-morph-warning-${index}`);
			await expect(warning).toHaveCount(index === 0 ? 0 : 1);
			if (index > 0) await expectInWindow(page, warning, `warning ${index + 1}`);
		}
		const confirm = page.getByTestId('apply-confirm');
		await confirm.scrollIntoViewIfNeeded();
		await expectInWindow(page, confirm, 'Applica');
		expect(await isOnTop(confirm)).toBe(true);
	});
}

test('beside the page each ring is on one line when a curve is used', async ({ page }) => {
	await openApplySheet(page, DESKTOP);
	for (const index of [0, 1, 2, 3]) {
		const middles = [];
		for (const part of [
			ringTitle(page, index),
			page.getByTestId(`apply-shape-now-${index}`),
			page.getByTestId(`apply-shape-next-${index}`)
		]) {
			const { top, bottom } = await box(part);
			middles.push((top + bottom) / 2);
		}
		expect(Math.max(...middles) - Math.min(...middles), `ring ${index + 1}`).toBeLessThan(2);
	}
	// In a column, whether the ring has the warning or not.
	const shapes = [0, 1].map((index) => page.getByTestId(`apply-shape-now-${index}`));
	const [first, second] = await Promise.all(shapes.map(box));
	expect(first.left).toBe(second.left);
});

test('on a phone the header does not hide what takes the focus', async ({ page }) => {
	await open(page, 'animate', PHONE);
	const hidden = await scroller(page).evaluate((scroller) => {
		const header = document.querySelector('header')!.getBoundingClientRect();
		const found: string[] = [];
		for (const control of scroller.querySelectorAll<HTMLElement>(
			'[data-testid="timeline-panel"] :is(button, input, select):not(:disabled)'
		)) {
			// From below, as going back with Shift+Tab.
			scroller.scrollTop = scroller.scrollHeight;
			control.focus();
			const { top } = control.getBoundingClientRect();
			if (top < header.bottom) found.push(control.getAttribute('aria-label') ?? control.innerText);
		}
		return found;
	});
	expect(hidden).toEqual([]);
});

for (const [size, least] of [
	[[1440, 900], 780],
	[[2560, 1440], 1300]
] as [Size, number][]) {
	test(`the mark takes the room there is (${size.join('×')})`, async ({ page }) => {
		await open(page, 'editor', size);
		for (const section of ['editor', 'composition'] as const) {
			await goTo(page, section);
			await expect
				.poll(async () => (await box(canvas(page))).width, section)
				.toBeGreaterThan(least);
			const { width, height } = await box(canvas(page));
			expect(Math.abs(width - height), section).toBeLessThanOrEqual(1);
			await expectInWindow(page, canvas(page), section);
			const scrolls = await page.evaluate(() => {
				const { scrollHeight, clientHeight } = document.documentElement;
				return scrollHeight - clientHeight;
			});
			expect(scrolls, section).toBe(0);
		}
	});
}

for (const size of [DESKTOP, [1440, 900]] as Size[]) {
	test(`the panel takes 360 px, and what is in it fits (${size.join('×')})`, async ({ page }) => {
		await open(page, 'paths', size);
		for (const locale of ['it', 'en']) {
			await page.evaluate((l) => localStorage.setItem('PARAGLIDE_LOCALE', l), locale);
			await page.reload();
			for (const section of SECTIONS) {
				await goTo(page, section);
				expect((await box(panel(page))).width, `${section}, ${locale}`).toBe(360);
				await unfold(page);
				expect(await cutInPanel(page), `${section}, ${locale}`).toEqual([]);
			}
		}
	});
}
