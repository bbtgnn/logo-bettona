import { expect, test, type Page } from '@playwright/test';

/** The look decided in DESIGN.md, read from the computed styles of the real page. */

const SECTIONS = ['paths', 'editor', 'composition', 'animate'] as const;
/** Something only that section has: the address changes a moment before the page does. */
const LANDMARKS = {
	paths: 'tracciati-base-list',
	editor: 'mark-copies-input',
	composition: 'export-summary',
	animate: 'timeline-play'
};
const FOUR_PIXELS = '4px';

/** Opens Anelli, in Italian, with the Bettona mark: rings 1 and 3 are white. */
async function openBettona(page: Page) {
	await page.addInitScript(() => localStorage.setItem('PARAGLIDE_LOCALE', 'it'));
	await page.goto('/editor');
	await page.getByTestId('empty-mark-bettona').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
}

async function openSection(page: Page, section: (typeof SECTIONS)[number]) {
	await page.getByTestId(`nav-${section}`).click();
	await expect(page).toHaveURL(new RegExp(`/${section}$`));
	await expect(page.getByTestId(LANDMARKS[section])).toBeVisible();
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
	for (const control of ['[type=checkbox]', '[type=range]', 'select']) {
		expect(await hues(page, control), control).toEqual([]);
	}
	await openSection(page, 'composition');
	for (const control of ['select', '[type=checkbox]']) {
		await page.locator(control).first().focus();
		await page.waitForTimeout(200); // the colours of a field change in 150 ms
		expect(await hues(page, control), `${control}, focused`).toEqual([]);
	}
	await openSection(page, 'paths');
	await page.getByTestId('tracciati-apply').click();
	await page.getByTestId('apply-target-existing-0').click();
	expect(await hues(page, '[type=radio]')).toEqual([]);
});

test('no field takes the blue of the browser when it is used', async ({ page }) => {
	await openBettona(page);
	for (const section of ['editor', 'composition', 'animate'] as const) {
		await openSection(page, section);
		const typed = 'input:not([type=range], [type=file], [type=color])';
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
	const outlined =
		'[data-slot=button].bg-background, input:not([type=range], [type=file], :checked), select';
	for (const section of ['editor', 'composition', 'animate'] as const) {
		await openSection(page, section);
		if (section === 'editor') await page.getByRole('button', { name: 'Anello 1' }).click();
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
	expect(tracks.length).toBeGreaterThan(3);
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
