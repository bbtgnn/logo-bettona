import { expect, test, type Page } from '@playwright/test';

/** The look decided in DESIGN.md, read from the computed styles of the real page. */

const SECTIONS = ['editor', 'composition', 'animate'] as const;
/** Something only that section has: the address changes a moment before the page does. */
const LANDMARKS = {
	editor: 'work-whole',
	composition: 'export-summary',
	animate: 'timeline-play'
};
const FOUR_PIXELS = '4px';

/** Opens Marchio, in Italian, with the Bettona mark: rings 1 and 3 are white. */
async function openBettona(page: Page) {
	await page.addInitScript(() => localStorage.setItem('PARAGLIDE_LOCALE', 'it'));
	await page.goto('/editor');
	await page.getByTestId('empty-mark-bettona').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
}

async function openSection(page: Page, section: (typeof SECTIONS)[number]) {
	// Pressed again, the tab of this section would fade the page into itself.
	const tab = page.getByTestId(`nav-${section}`);
	if ((await tab.getAttribute('aria-current')) !== 'page') await tab.click();
	await expect(page).toHaveURL(new RegExp(`/${section}$`));
	await expect(page.getByTestId(LANDMARKS[section])).toBeVisible();
}

/** A kaleidoscope that turns, for the timeline to have a track. Before the page is opened. */
async function keepTurning(page: Page) {
	const paramId = 'kaleidoscope.globalRotation';
	const handles = { handleOut: { dx: 0.33, dy: 0 }, handleIn: { dx: -0.33, dy: 0 } };
	const kept = {
		'bettona-layout': { $version: 3, data: { mode: 'kaleidoscope' } },
		'bettona-keyframes': {
			tracks: {
				[paramId]: {
					paramId,
					enabled: true,
					keyframes: [0, 0.5, 1].map((time) => ({
						id: `k${time}`,
						time,
						value: time * 180,
						interp: 'bezier',
						...handles
					}))
				}
			}
		}
	};
	await page.addInitScript((stores) => {
		for (const [key, value] of Object.entries(stores)) {
			localStorage.setItem(key, JSON.stringify(value));
		}
	}, kept);
}

/** Opens every closed part of the panel, also the ones that were inside a closed one. */
async function unfold(page: Page) {
	const closed = page
		.getByTestId('app-panel')
		.locator('[aria-expanded="false"]:not([aria-haspopup])');
	for (let i = 0; i < 40 && (await closed.count()) > 0; i++) await closed.first().click();
	await expect(closed).toHaveCount(0);
}

/** The sections have faded into each other: until then a picture of them covers the page. */
async function settled(page: Page) {
	await page.evaluate(async () => {
		await new Promise(requestAnimationFrame);
		await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
	});
}

type Look = { what: string; radius: string; edge: number; fill: number };

/**
 * The visible elements that match: their radius, and how much their edge and their fill stand
 * out from the ground they lie on (contrast ratio).
 */
function looks(page: Page, selector: string): Promise<Look[]> {
	return page.locator(selector).evaluateAll((elements) => {
		const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		// Paints the colours one over the other and reads what is seen.
		const seen = (colors: string[]) => {
			pen.fillStyle = '#fff';
			pen.fillRect(0, 0, 1, 1);
			for (const color of colors) {
				pen.fillStyle = color;
				pen.fillRect(0, 0, 1, 1);
			}
			return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
		};
		const light = (rgb: number[]) => {
			const [r, g, b] = rgb
				.map((v) => v / 255)
				.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const contrast = (a: number[], b: number[]) => {
			const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
			return (high + 0.05) / (low + 0.05);
		};
		return elements
			.filter((e) => e.checkVisibility() && e.getBoundingClientRect().width > 0)
			.map((element) => {
				const grounds: string[] = [];
				for (let e = element.parentElement; e; e = e.parentElement) {
					grounds.unshift(getComputedStyle(e).backgroundColor);
				}
				const style = getComputedStyle(element);
				const ground = seen(grounds);
				return {
					what: element.getAttribute('data-testid') ?? element.outerHTML.slice(0, 120),
					radius: style.borderRadius,
					edge: contrast(seen([...grounds, style.borderTopColor]), ground),
					fill: contrast(seen([...grounds, style.backgroundColor]), ground)
				};
			});
	});
}

/** The colours with a hue in the edges, grounds and shadows of the visible elements: none, if all is black or grey. */
function hues(page: Page, selector: string): Promise<string[]> {
	return page.locator(selector).evaluateAll((elements) => {
		const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		const tinted = (color: string) => {
			if (color === 'auto') return true; // the browser's own blue
			pen.clearRect(0, 0, 1, 1);
			pen.fillStyle = color;
			pen.fillRect(0, 0, 1, 1);
			const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
			return Math.max(r, g, b) - Math.min(r, g, b) > 2;
		};
		const visible = elements.filter((e) => e.checkVisibility());
		if (visible.length === 0) return ['nothing to look at'];
		return visible.flatMap((element) => {
			const style = getComputedStyle(element);
			return [
				style.borderTopColor,
				style.backgroundColor,
				style.accentColor,
				...(style.boxShadow.match(/[a-z]+\([^)]*\)/g) ?? [])
			].filter(tinted);
		});
	});
}

const CONTROLS = [
	'[data-slot=button]',
	'[data-slot=input]',
	'[data-slot=slider-thumb]',
	'select',
	'[type=checkbox]',
	'[data-testid^=ring-row]',
	'[data-testid^=ring-swatch]'
].join(', ');

test('every control has 4 px corners', async ({ page }) => {
	await openBettona(page);
	const notice = await looks(page, '[data-testid=toast]');
	expect(notice.map(({ radius }) => radius)).toEqual([FOUR_PIXELS]);

	for (const section of SECTIONS) {
		await openSection(page, section);
		const controls = await looks(page, CONTROLS);
		expect(controls.length, section).toBeGreaterThan(3);
		expect(
			controls.filter(({ radius }) => radius !== FOUR_PIXELS).map(({ what }) => what),
			section
		).toEqual([]);
	}

	await openSection(page, 'editor');
	await page.getByTestId('ring-menu-0').click();
	const menu = await looks(page, '[data-slot=dropdown-menu-content], [role=menuitem]');
	expect(menu.length).toBeGreaterThan(1);
	expect(menu.filter(({ radius }) => radius !== FOUR_PIXELS)).toEqual([]);
});

test('the Tela has the square corners of the file', async ({ page }) => {
	await openBettona(page);
	const [tela] = await looks(page, '[data-testid=app-content] canvas');
	expect(tela.radius).toBe('0px');
});

test('no control has the blue of the browser', async ({ page }) => {
	await openBettona(page);
	await openSection(page, 'animate');
	for (const control of ['[type=checkbox]', 'select']) {
		expect(await hues(page, control), control).toEqual([]);
	}
	await openSection(page, 'composition');
	for (const control of ['select', '[type=checkbox]']) {
		await page.locator(control).first().focus();
		await page.waitForTimeout(200); // the colours of a field change in 150 ms
		expect(await hues(page, control), `${control}, focused`).toEqual([]);
	}
	await openSection(page, 'animate');
	await page.getByTestId('effect-advanced-morph').click();
	await page.getByTestId('morph-change-0').click();
	expect(await hues(page, '[type=radio]')).toEqual([]);
});

test('the section you are in has a line under it and no block', async ({ page }) => {
	await openBettona(page);
	for (const size of [
		[1280, 800],
		[320, 568]
	]) {
		await page.setViewportSize({ width: size[0], height: size[1] });
		for (const section of SECTIONS) {
			await openSection(page, section);
			await settled(page);
			const seen = await page.getByTestId('workspace-nav').evaluate((nav) => {
				const probe = document.createElement('i');
				document.body.append(probe);
				const named = (name: string) => {
					probe.style.color = `var(--${name})`;
					return getComputedStyle(probe).color;
				};
				const [foreground, primary, muted] = ['foreground', 'primary', 'muted-foreground'].map(
					named
				);
				const plain = (e: Element) => {
					const { backgroundColor, boxShadow, borderTopWidth } = getComputedStyle(e);
					return (
						`${backgroundColor} ${boxShadow} ${borderTopWidth}` === 'rgba(0, 0, 0, 0) none 0px'
					);
				};
				const links = [...nav.querySelectorAll('a')];
				const active = links.filter((link) => link.ariaCurrent === 'page');
				const line = nav.querySelector('a [aria-hidden=true]')!;
				const [under, tab] = [line.getBoundingClientRect(), active[0].getBoundingClientRect()];
				const look = {
					active: active.length,
					plain: [nav, ...links].every(plain),
					ink: getComputedStyle(active[0]).color === foreground,
					weight: getComputedStyle(active[0]).fontWeight,
					others: links
						.filter((link) => link !== active[0])
						.every((link) => {
							const { color, fontWeight } = getComputedStyle(link);
							return color === muted && fontWeight === '400';
						}),
					line: getComputedStyle(line).backgroundColor === primary,
					thick: under.height,
					below: Math.abs(under.bottom - tab.bottom) <= 1 && active[0].contains(line),
					wide: under.width > tab.width / 2
				};
				probe.remove();
				return look;
			});
			expect(seen, `${section} ${size}`).toEqual({
				active: 1,
				plain: true,
				ink: true,
				weight: '600',
				others: true,
				line: true,
				thick: 2,
				below: true,
				wide: true
			});
		}
	}
});

/** The characters drawn as icons in what is in sight: none, but for sizes (1080 × 1080) and uses (×3). */
const charactersAsIcons = (page: Page) =>
	page.evaluate(() =>
		document.body.innerText
			.split('\n')
			.filter((line) =>
				/[⏱↺↻▸▾▼▶×−+→←✕✓]|\p{Regional_Indicator}/u.test(
					line.replace(/[\d.,]+ ?× ?[\d.,]+/g, '').replace(/×\d+/g, '')
				)
			)
	);

for (const language of ['it', 'en']) {
	test(`no character stands for an icon (${language})`, async ({ page }) => {
		await keepTurning(page);
		await page.goto('/editor');
		await page.evaluate((l) => localStorage.setItem('PARAGLIDE_LOCALE', l), language);
		await page.reload();
		await expect(page.getByTestId('empty-mark-bettona')).toBeVisible();
		expect(await charactersAsIcons(page), 'empty').toEqual([]);
		await page.getByTestId('empty-mark-bettona').click();
		for (const section of SECTIONS) {
			await openSection(page, section);
			await unfold(page);
			expect(await charactersAsIcons(page), section).toEqual([]);
		}
		// Without an arrival shape the row has a button to add one, and its sheet one to make it.
		await page.getByTestId('morph-row-0').scrollIntoViewIfNeeded();
		await page.getByTestId('morph-remove-0').click();
		await page.getByTestId('morph-create-0').click();
		await expect(page.getByTestId('arrival-create')).toBeVisible();
		expect(await charactersAsIcons(page), 'arrival').toEqual([]);
		await page.goto('/about');
		await expect(page.getByTestId('about-back-link')).toBeVisible();
		expect(await charactersAsIcons(page), 'about').toEqual([]);
	});
}

test('the icon of Undo is only of Undo', async ({ page }) => {
	await openBettona(page);
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	await page.getByTestId('ring-height-0-input').fill('0.3');
	await page.keyboard.press('Enter');
	await page.getByTestId('ring-color-0-hex').fill('#264653');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('ring-height-0-reset')).toBeVisible();
	await expect(page.getByTestId('ring-color-0-reset')).toBeVisible();
	const shape = (testid: string) => page.getByTestId(testid).locator('svg path').getAttribute('d');
	const undo = await shape('history-undo');
	expect(await page.locator(`path[d="${undo}"]`).count()).toBe(1);
	expect(await shape('ring-height-0-reset')).toBe(await shape('ring-color-0-reset'));
});

test('the stopwatch has an edge when it is off, and says what a press does', async ({ page }) => {
	await openBettona(page);
	await openSection(page, 'animate');
	const stopwatches = '#app-panel button[aria-label^="Anima "]';
	const off = await looks(page, `${stopwatches}[aria-pressed=false]`);
	expect(off.length).toBeGreaterThan(3);
	expect(off.filter(({ edge }) => edge < 3)).toEqual([]);
	const blend = page.getByTestId('effect-card-morph').getByRole('button', {
		name: 'Anima Anello 1 · Miscela'
	});
	await expect(blend).toHaveAttribute('title', "Togli l'animazione");
	await blend.click();
	await expect(blend).toHaveAttribute('title', 'Anima questo parametro');
});

test('no slider of the browser is left', async ({ page }) => {
	await openBettona(page);
	for (const section of SECTIONS) {
		await openSection(page, section);
		await unfold(page);
		await expect(page.locator('input[type=range]'), section).toHaveCount(0);
	}
	expect(await page.locator('[data-slot=slider-thumb]').count()).toBeGreaterThan(10);
});

test('a handle at the lowest value stays within its slider, also in what was closed', async ({
	page
}) => {
	await openBettona(page);
	await openSection(page, 'composition');
	await page.getByRole('button', { name: 'Caleidoscopio', exact: true }).click();
	const rotation = page.getByTestId('param-kaleidoscope.tileRotation-slider');
	await expect(rotation).toBeHidden();
	await unfold(page);
	await expect(rotation).toBeVisible();
	const out = () =>
		page.locator('[data-slider-field]').evaluateAll((fields) =>
			fields
				.filter((field) => field.checkVisibility())
				.filter((field) => {
					const [slider, thumb] = ['slider', 'slider-thumb'].map((slot) =>
						field.querySelector(`[data-slot=${slot}]`)!.getBoundingClientRect()
					);
					return thumb.left < slider.left - 0.5 || thumb.right > slider.right + 0.5;
				})
				.map((field) => field.querySelector('label')!.textContent)
		);
	await expect.poll(out).toEqual([]);
});

for (const width of [1280, 390]) {
	test(`the note of an animated value is clear of its slider (${width} px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await keepTurning(page);
		await openBettona(page);
		await openSection(page, 'composition');
		const field = page.locator('[data-slider-field]', { hasText: 'Rotazione globale' });
		const thumb = (await field.locator('[data-slot=slider-thumb]').boundingBox())!;
		const note = (await field.getByText('È nella timeline').boundingBox())!;
		expect(note.y - (thumb.y + thumb.height)).toBeGreaterThanOrEqual(3);
	});
}

test('no field takes the blue of the browser when it is used', async ({ page }) => {
	await openBettona(page);
	for (const section of ['editor', 'composition', 'animate'] as const) {
		await openSection(page, section);
		const typed = 'input:not([type=file], [type=color])';
		const fields = page.locator(`${typed}, select`).locator('visible=true');
		const count = await fields.count();
		expect(count, section).toBeGreaterThan(1);
		for (let i = 0; i < count; i++) {
			// Again if needed: SvelteKit takes the focus away when a change of section ends.
			await expect(async () => {
				await fields.nth(i).focus();
				await page.waitForTimeout(200); // the colours of a field change in 150 ms
				expect(await hues(page, ':focus'), `${section}, field ${i}`).toEqual([]);
			}).toPass({ timeout: 3000 });
		}
	}
});

test('the edge of a control can be seen', async ({ page }) => {
	await openBettona(page);
	const outlined = '[data-slot=button].bg-background, input:not([type=file], :checked), select';
	for (const section of ['editor', 'composition', 'animate'] as const) {
		await openSection(page, section);
		if (section === 'editor') await page.getByRole('button', { name: /^Anello 1/ }).click();
		const controls = await looks(page, outlined);
		expect(controls.length, section).toBeGreaterThan(1);
		expect(
			controls.filter(({ edge }) => edge < 3).map(({ what, edge }) => `${what} ${edge.toFixed(2)}`),
			section
		).toEqual([]);
	}

	await openSection(page, 'editor');
	const white = await looks(page, '[data-testid=ring-swatch-2]');
	const thumbs = await looks(page, '[data-slot=slider-thumb]');
	expect([...white, ...thumbs].filter(({ edge }) => edge < 3)).toEqual([]);
	const tracks = await looks(page, '[data-slot=slider-track]');
	expect(tracks.length).toBeGreaterThan(1);
	expect(tracks.filter(({ fill }) => fill < 3)).toEqual([]);
});

test('the signals can be seen on the darkest ground', async ({ page }) => {
	await openBettona(page);
	await page.evaluate(() => {
		const ground = document.createElement('div');
		ground.className = 'bg-muted';
		for (const signal of ['selection', 'trim', 'level']) {
			const mark = document.createElement('div');
			mark.className = `bg-signal-${signal}`;
			mark.dataset.testid = `signal-${signal}`;
			mark.style.height = '4px';
			ground.append(mark);
		}
		document.body.append(ground);
	});
	const signals = await looks(page, '[data-testid^=signal-]');
	expect(signals).toHaveLength(3);
	expect(signals.filter(({ fill }) => fill < 3).map(({ what }) => what)).toEqual([]);
});

/** What is wrong with the line around what has the focus; null when it is right or nothing has it. */
function focusLine(page: Page): Promise<{ what: string; wrong: string | null } | null> {
	return page.evaluate(() => {
		const element = document.activeElement;
		if (!element || element === document.body) return null;
		const what =
			element.getAttribute('data-testid') ??
			element.getAttribute('aria-label') ??
			element.textContent!.trim().slice(0, 40);
		const style = getComputedStyle(element);
		const ink = getComputedStyle(document.body).color;
		const line = `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`;
		if (line !== `2px solid ${ink}`) return { what, wrong: line };
		if (style.boxShadow !== 'none' && / 0px 0px 0px [1-9]/.test(style.boxShadow)) {
			return { what, wrong: `a halo too: ${style.boxShadow}` };
		}
		const offset = parseFloat(style.outlineOffset);
		// Inside the edge, a line of the colour of what it lies on cannot be seen.
		if (offset < 0 && style.backgroundColor === ink) return { what, wrong: 'ink on ink' };
		// Turned by 45°, as a keyframe, the line goes further out.
		const reach = Math.max(0, 2 + offset) * (style.rotate === 'none' ? 1 : Math.SQRT2);
		const box = element.getBoundingClientRect();
		for (let e = element.parentElement; e && e !== document.body; e = e.parentElement) {
			const { overflowX, overflowY } = getComputedStyle(e);
			if (overflowX === 'visible' && overflowY === 'visible') continue;
			const edge = e.getBoundingClientRect();
			// Half a pixel of rounding is not a cut.
			const cut =
				box.left - reach < edge.left - 0.5 ||
				box.right + reach > edge.right + 0.5 ||
				box.top - reach < edge.top - 0.5 ||
				box.bottom + reach > edge.bottom + 0.5;
			if (cut) return { what, wrong: `cut by ${e.getAttribute('data-testid') ?? e.className}` };
		}
		return { what, wrong: null };
	});
}

test('the focus is a 2 px line, wherever Tab goes', async ({ page }) => {
	await keepTurning(page);
	await openBettona(page);
	await page.addStyleTag({ content: '* { transition: none !important; }' });
	for (const section of ['the whole mark', ...SECTIONS] as const) {
		if (section !== 'the whole mark') await openSection(page, section);
		if (section === 'editor') await page.getByRole('button', { name: /^Anello 1/ }).click();
		if (section === 'animate') await expect(page.getByTestId('kf-k0.5')).toBeVisible();
		// Again if needed: SvelteKit takes the focus away when a change of section ends.
		const start = page.getByTestId('nav-editor');
		await expect(async () => {
			await start.focus();
			await page.waitForTimeout(100);
			await expect(start).toBeFocused({ timeout: 100 });
		}).toPass();
		const wrong = new Set<string>();
		let stops = 0;
		for (; stops < 200; stops++) {
			await page.keyboard.press('Tab');
			const line = await focusLine(page);
			if (line === null) break;
			if (line.wrong) wrong.add(`${line.what}: ${line.wrong}`);
		}
		expect(stops, section).toBeGreaterThan(15);
		expect([...wrong], section).toEqual([]);
	}
});

test('the item in use in a menu has the line too', async ({ page }) => {
	await openBettona(page);
	await page.addStyleTag({ content: '* { animation: none !important; }' });
	await page.getByTestId('ring-menu-0').focus();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('ring-duplicate-0')).toBeFocused();
	expect(await focusLine(page)).toEqual({ what: 'ring-duplicate-0', wrong: null });
	await page.keyboard.press('End');
	await expect(page.getByTestId('ring-delete-0')).toBeFocused();
	expect(await focusLine(page)).toEqual({ what: 'ring-delete-0', wrong: null });
});

test('texts on the grey row can be read', async ({ page }) => {
	await openBettona(page);
	const row = page.getByTestId('ring-row-0');
	await page.mouse.move(0, 0);
	await row.getByTestId('ring-thumb-0').hover();
	await expect(row).toHaveAttribute('data-hovered', '');
	const pale = await row.evaluate((element) => {
		const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		const light = (color: string) => {
			pen.fillStyle = color;
			pen.fillRect(0, 0, 1, 1);
			const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data]
				.map((v) => v / 255)
				.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const ground = light(getComputedStyle(element).backgroundColor);
		const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const found: string[] = [];
		let read = 0;
		while (texts.nextNode()) {
			const text = texts.currentNode;
			const parent = text.parentElement!;
			if (!text.textContent!.trim() || !parent.checkVisibility()) continue;
			// A button has a ground of its own.
			if (parent.closest('[data-slot=button]')) continue;
			read++;
			const ratio = (ground + 0.05) / (light(getComputedStyle(parent).color) + 0.05);
			if (ratio < 4.5) found.push(`${text.textContent!.trim()} ${ratio.toFixed(2)}`);
		}
		return read > 2 ? found : [`only ${read} texts read`];
	});
	expect(pale).toEqual([]);
});

/** The texts in sight drawn smaller than 12 px, each with its size. */
const smallTexts = (page: Page) =>
	page.evaluate(() => {
		const found = new Set<string>();
		const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		while (texts.nextNode()) {
			const text = texts.currentNode.textContent!.trim();
			const parent = texts.currentNode.parentElement!;
			if (!text || !parent.checkVisibility() || parent.closest('.sr-only, script, style')) continue;
			const size = parseFloat(getComputedStyle(parent).fontSize);
			if (size < 12) found.add(`${text.slice(0, 40)}: ${size}`);
		}
		return [...found];
	});

for (const [width, height] of [
	[1440, 900],
	[800, 1180],
	[390, 844],
	[320, 568]
]) {
	test(`no text is under 12 px (${width}×${height})`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await keepTurning(page);
		await openBettona(page);
		await page.getByTestId('toast-dismiss').click();
		const small: Record<string, string[]> = {};
		const read = async (where: string) => {
			const found = await smallTexts(page);
			if (found.length > 0) small[where] = found;
		};
		/** What opens over the page: read, then closed. */
		const readOver = async (opener: string, landmark: string) => {
			await page.getByTestId(opener).click();
			await expect(page.getByTestId(landmark)).toBeVisible();
			await read(landmark);
			await page.keyboard.press('Escape');
			await expect(page.getByTestId(landmark)).toHaveCount(0);
		};

		for (const section of SECTIONS) {
			await openSection(page, section);
			await unfold(page);
			await read(section);
			if (section === 'editor') {
				await page.getByRole('button', { name: /^Anello 1/ }).click();
				await readOver('ring-menu-0', 'ring-duplicate-0');
				await page.getByTestId('curve-create').click();
				await unfold(page);
				await read('ring');
				await readOver('curve-edit', 'curve-editor-panel');
			}
			if (section === 'animate') {
				await readOver('morph-change-0', 'arrival-apply');
				await readOver('timeline-animate', 'timeline-group-kaleidoscope');
				await page.getByTestId('kf-k0.5').click();
				await expect(page.getByTestId('kf-time')).toBeVisible();
				await read('timeline');
				await page.getByRole('button', { name: 'Grafico', exact: true }).click();
				await expect(page.getByTestId('graph-selected')).toBeVisible();
				await read('graph');
			}
		}
		expect(small).toEqual({});
	});
}

/**
 * The controls in sight that do not answer `reach` pixels from their middle, up, down, left and
 * right. Out of it: what is off, and the handles of timeline, graph and curve, where the nearest
 * one answers.
 */
function tooSmall(page: Page, reach: number): Promise<string[]> {
	return page.evaluate((reach) => {
		const controls = document.querySelectorAll<HTMLElement>(
			'button, a, input:not([type=file]), select, [role=slider], [role=switch]'
		);
		const found = new Set<string>();
		let tried = 0;
		for (const control of controls) {
			if (!control.checkVisibility({ visibilityProperty: true })) continue;
			if (control.matches(':disabled, [data-disabled], [data-drag], [data-curve-point]')) continue;
			if (control.closest('[inert], .sr-only')) continue;
			tried++;
			control.scrollIntoView({ block: 'center', inline: 'nearest' });
			const labels = [...((control as HTMLInputElement).labels ?? [])];
			// Pressing the label presses what is in it: they are one target.
			const target = labels.find((label) => label.contains(control)) ?? control;
			const { left, top, width, height } = target.getBoundingClientRect();
			const [x, y] = [left + width / 2, top + height / 2];
			const misses = [
				['up', 0, -reach],
				['down', 0, reach],
				['left', -reach, 0],
				['right', reach, 0]
			].filter(([, dx, dy]) => {
				// Past the edge of the window there is nothing to press.
				const across = Math.min(innerWidth - 1, Math.max(0, x + Number(dx)));
				const hit = document.elementFromPoint(across, y + Number(dy));
				return ![control, ...labels].some((part) => part.contains(hit));
			});
			if (misses.length === 0) continue;
			const name =
				control.getAttribute('aria-label') || target.innerText.trim() || control.dataset.testid;
			const size = `${Math.round(width)}×${Math.round(height)}`;
			found.add(`${name}, ${size}: ${misses.map(([side]) => side).join(' ')}`);
		}
		return tried > 10 ? [...found] : [`only ${tried} controls tried`];
	}, reach);
}

/** With an exception, and a curve of the designer: every control a ring may have. */
async function chooseRingWithOwnCurve(page: Page) {
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	await page.getByTestId('curve-create').click();
	await expect(page.getByTestId('curve-custom')).toBeVisible();
	await unfold(page);
	await settled(page);
}

for (const section of SECTIONS) {
	test(`a mouse finds 24 px (${section})`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await keepTurning(page);
		await openBettona(page);
		await openSection(page, section);
		await unfold(page);
		if (section === 'animate') await page.locator('[data-keyframe]').nth(1).press('Enter');
		await settled(page);
		expect(await tooSmall(page, 11)).toEqual([]);
		if (section !== 'editor') return;
		await chooseRingWithOwnCurve(page);
		expect(await tooSmall(page, 11), 'a ring').toEqual([]);
	});
}

test.describe('with a finger', () => {
	test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	for (const section of SECTIONS) {
		test(`a finger finds 44 px (${section})`, async ({ page }) => {
			await keepTurning(page);
			await openBettona(page);
			await openSection(page, section);
			await unfold(page);
			// The controls of a chosen keyframe too: not one at the lowest value, which puts the
			// slider against the edge of the screen.
			if (section === 'animate') await page.locator('[data-keyframe]').nth(1).press('Enter');
			await settled(page);
			expect(await tooSmall(page, 21)).toEqual([]);
			if (section !== 'editor') return;
			await chooseRingWithOwnCurve(page);
			expect(await tooSmall(page, 21), 'a ring').toEqual([]);
		});
	}
});

test('the boxes of the points editor answer on their words, clear of the rows beside', async ({
	page
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await openBettona(page);
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	await page.getByTestId('curve-create').click();
	await page.getByTestId('curve-edit').click();
	await settled(page);
	const editor = page.getByTestId('curve-editor-panel');
	for (const [name, on] of [
		['Griglia', true],
		['Aggancia', false]
	] as const) {
		const box = editor.getByRole('checkbox', { name, exact: true });
		await expect(box).toBeChecked({ checked: on });
		await editor.getByText(name, { exact: true }).click();
		await expect(box).toBeChecked({ checked: !on });
	}
	await expect(page.locator('[role=switch]')).toHaveCount(0);
	const wrong = await page.evaluate(() => {
		const found: string[] = [];
		for (const id of ['grid-visible-toggle', 'grid-snap-toggle']) {
			const row = document.querySelector(`[data-testid="${id}"]`)!.closest('label')!;
			const { top, bottom, left } = row.getBoundingClientRect();
			// Whole pixels: one across two rows belongs to both.
			for (let y = Math.ceil(top); y + 1 <= bottom; y++) {
				if (!row.contains(document.elementFromPoint(left + 8, y))) found.push(`${id} ${y - top}`);
			}
		}
		return found;
	});
	expect(wrong).toEqual([]);
});

test('in Marchio the mark has no frame, then a line says where the Tela ends', async ({ page }) => {
	await openBettona(page);
	const tela = page.getByTestId('app-canvas').locator('canvas');
	const [marchio] = await looks(page, '[data-testid=app-canvas] canvas');
	expect(marchio.edge).toBe(1);
	const before = (await tela.boundingBox())!;
	for (const section of ['composition', 'animate'] as const) {
		await openSection(page, section);
		await settled(page);
		const [{ edge, radius }] = await looks(page, '[data-testid=app-canvas] canvas');
		expect(edge, section).toBeGreaterThan(1.1);
		expect(radius, section).toBe('0px');
	}
	await openSection(page, 'composition');
	await settled(page);
	expect(await tela.boundingBox()).toEqual(before);
});

/** What is in sight and is not as `wrong` wants it, in the three sections and in their side panels. */
async function everywhere(page: Page, wrong: () => string[]) {
	const found = new Set<string>();
	const read = async () => {
		await settled(page);
		for (const what of await page.evaluate(wrong)) found.add(what);
	};
	await openBettona(page);
	await unfold(page);
	await read();
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	await page.getByTestId('curve-create').click();
	await page.getByTestId('ring-height-0-input').fill('0.3');
	await page.keyboard.press('Enter');
	for (const section of SECTIONS) {
		await openSection(page, section);
		await unfold(page);
		await read();
		for (const [where, opener, inside] of [
			['editor', 'curve-edit', 'curve-editor-panel-done'],
			['animate', 'morph-change-0', 'arrival-apply']
		]) {
			if (where !== section) continue;
			await page.getByTestId(opener).click();
			await expect(page.getByTestId(inside)).toBeVisible();
			await read();
			await page.keyboard.press('Escape');
			await expect(page.getByTestId(inside)).toBeHidden();
		}
	}
	return [...found];
}

test('nothing is rounder than 4 px, but a round choice and the handles of a drawing', async ({
	page
}) => {
	const found = await everywhere(page, () =>
		[...document.querySelectorAll('body *')]
			.filter((e) => e.checkVisibility() && parseFloat(getComputedStyle(e).borderTopLeftRadius) > 4)
			.filter((e) => !e.matches('[type=radio], [data-curve-point], [data-curve-point] *'))
			.map((e) => `${e.tagName} ${e.getAttribute('data-testid') ?? e.getAttribute('class')}`)
	);
	expect(found).toEqual([]);
});

test('600 is only for the section you are in and for an Exception', async ({ page }) => {
	const found = await everywhere(page, () =>
		[...document.querySelectorAll('body *')]
			.filter((e) => e.checkVisibility() && Number(getComputedStyle(e).fontWeight) >= 600)
			.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
			.filter((e) => !e.matches('a[aria-current=page], [data-testid$="-state"]'))
			.map((e) => e.textContent!.trim())
	);
	expect(found).toEqual([]);
});

test('the values of a ring are a section like the others, and stay as they are left', async ({
	page
}) => {
	await openBettona(page);
	const title = (name: string) =>
		page.locator('#app-panel').getByRole('heading', { level: 2, name }).getByRole('button');
	const look = (name: string) =>
		title(name).evaluate((e) => {
			const { fontSize, fontWeight, height, backgroundColor, paddingLeft } = getComputedStyle(e);
			return { fontSize, fontWeight, height, backgroundColor, paddingLeft };
		});
	const other = await look('Misure');
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	expect(await look('Misure e colore')).toEqual(other);
	await title('Misure e colore').click();
	await page.getByRole('button', { name: /^Anello 2/ }).click();
	await expect(title('Misure e colore')).toHaveAttribute('aria-expanded', 'false');
});

test.describe('for who asks for reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });

	/** What is in sight and would take its time to move, turn or change colour. */
	const slow = (page: Page) =>
		page.evaluate(() => {
			const seconds = (list: string) => Math.max(...list.split(',').map(parseFloat));
			return [...document.querySelectorAll('body *')]
				.filter((e) => e.checkVisibility())
				.filter((e) => {
					const { transitionDuration, animationDuration } = getComputedStyle(e);
					return seconds(transitionDuration) > 0.01 || seconds(animationDuration) > 0.01;
				})
				.map((e) => `${e.tagName} ${e.getAttribute('data-testid') ?? e.getAttribute('data-slot')}`);
		});

	test('panel, sheets and menus are at once in their place', async ({ page }) => {
		await openBettona(page);
		await expect(page.getByTestId('toast')).toBeVisible();
		expect(await slow(page), 'notice').toEqual([]);

		const panel = page.locator('#app-panel');
		const inPlace = () => panel.evaluate((e) => e.getBoundingClientRect().left);
		await page.getByTestId('panel-toggle').click();
		await page.evaluate(() => new Promise(requestAnimationFrame));
		await page.evaluate(() => new Promise(requestAnimationFrame));
		const closed = await inPlace();
		await page.waitForTimeout(300);
		expect(await inPlace()).toBe(closed);
		await page.getByTestId('panel-toggle').click();

		await page.getByTestId('ring-menu-0').click();
		await expect(page.getByRole('menu')).toBeVisible();
		expect(await slow(page), 'menu').toEqual([]);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('menu')).toHaveCount(0);

		// A sheet waits for the end of its movement to close and give the focus back.
		await openSection(page, 'animate');
		await page.getByTestId('effect-advanced-morph').click();
		const opener = page.getByTestId('morph-change-0');
		await opener.click();
		await expect(page.getByRole('dialog')).toBeVisible();
		expect(await slow(page), 'sheet').toEqual([]);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(opener).toBeFocused();
	});

	test('the ring of Info stands still, the mark plays when it is asked to', async ({ page }) => {
		const moves = async (canvas: ReturnType<Page['locator']>) => {
			const picture = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
			const first = await picture();
			await page.waitForTimeout(400);
			return (await picture()) !== first;
		};
		await page.goto('/about');
		const ring = page.getByTestId('about-hero-ring').locator('canvas');
		await expect(ring).toBeVisible();
		await page.waitForTimeout(300);
		const empty = await ring.evaluate((c: HTMLCanvasElement) => {
			const blank = document.createElement('canvas');
			[blank.width, blank.height] = [c.width, c.height];
			return blank.toDataURL() === c.toDataURL();
		});
		expect(empty).toBe(false);
		expect(await moves(ring)).toBe(false);
		// The choice can change while the page is open.
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await expect.poll(() => moves(ring)).toBe(true);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.waitForTimeout(100);
		expect(await moves(ring)).toBe(false);

		await openBettona(page);
		await openSection(page, 'animate');
		// The preview of a wave moves by itself, to show how fast it goes.
		const card = page.getByTestId('effect-card-audioBars');
		await card.getByText('Avanzate').click();
		await card.getByRole('button', { name: /^Anello 1/ }).click();
		const wave = card.locator('canvas').first();
		await expect(wave).toBeVisible();
		await page.waitForTimeout(300);
		expect(await moves(wave)).toBe(false);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await expect.poll(() => moves(wave)).toBe(true);
		await page.emulateMedia({ reducedMotion: 'reduce' });

		await page.getByTestId('timeline-play').click();
		expect(await moves(page.getByTestId('app-canvas').locator('canvas'))).toBe(true);
	});
});
