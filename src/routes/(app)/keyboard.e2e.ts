import { expect, test, type Page } from '@playwright/test';

/** What the app does with the mouse can be done from the keyboard, and the focus is never lost. */

/** Opens Anelli, in Italian, with the Bettona mark and its notice away. */
async function openBettona(page: Page) {
	// Only the first time: a test may choose another language and load the page again.
	await page.addInitScript(() => {
		if (!localStorage.getItem('PARAGLIDE_LOCALE')) localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.goto('/editor');
	await page.getByTestId('empty-mark-bettona').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
	await page.getByTestId('toast-dismiss').click();
	await expect(page.getByTestId('toast')).toHaveCount(0);
}

const SECTIONS = {
	paths: {
		name: 'Tracciati',
		landmark: 'tracciati-base-list',
		parts: ['Curve di base', 'Curve personalizzate']
	},
	editor: {
		name: 'Anelli',
		landmark: 'mark-copies-input',
		parts: ['Marchio', 'Anelli', 'Colori']
	},
	composition: {
		name: 'Composizione',
		landmark: 'export-summary',
		parts: ['Tela', 'Layout', 'Sfondo', 'Esporta']
	},
	animate: {
		name: 'Animazione',
		landmark: 'timeline-play',
		parts: ['Sorgente audio', 'Effetti', 'Esporta video']
	}
} as const;
type Section = keyof typeof SECTIONS;

/** Goes to a section and waits for something that only it has: the address changes a moment before the page does. */
async function openSection(page: Page, section: Section) {
	await page.getByTestId(`nav-${section}`).click();
	await expect(page).toHaveURL(new RegExp(`/${section}$`));
	await expect(page.getByTestId(SECTIONS[section].landmark)).toBeVisible();
}

/** The test id of what has the focus, or its name; 'BODY' when nothing has it. */
function inUse(page: Page): Promise<string> {
	return page.evaluate(() => {
		const element = document.activeElement;
		if (!(element instanceof HTMLElement || element instanceof SVGElement)) return 'BODY';
		if (element === document.body) return 'BODY';
		return (
			element.dataset.testid ??
			element.getAttribute('aria-label') ??
			element.textContent?.trim() ??
			element.tagName
		);
	});
}

test('a slider goes on following the arrows, in one step of Undo', async ({ page }) => {
	await openBettona(page);
	const copies = page.getByTestId('mark-copies-slider').getByRole('slider');
	await copies.focus();
	const before = Number(await copies.getAttribute('aria-valuenow'));
	for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
	await expect(copies).toHaveAttribute('aria-valuenow', String(before + 5));
	expect(await inUse(page)).toBe('Copie');

	await page.keyboard.press('ControlOrMeta+z');
	await expect(copies).toHaveAttribute('aria-valuenow', String(before));
	expect(await inUse(page)).toBe('Copie');
});

test('the page declares its language from the start', async ({ page }) => {
	await openBettona(page);
	const html = page.locator('html');
	await expect(html).toHaveAttribute('lang', 'it');
	await page.evaluate(() => localStorage.setItem('PARAGLIDE_LOCALE', 'en'));
	await page.reload();
	await expect(page.getByTestId('mark-copies-input')).toBeVisible();
	await expect(html).toHaveAttribute('lang', 'en');
});

test('every section has its title, its headings and names for its drawings', async ({ page }) => {
	await openBettona(page);
	for (const section of Object.keys(SECTIONS) as Section[]) {
		await openSection(page, section);
		const { name, parts } = SECTIONS[section];
		await expect(page).toHaveTitle(`${name} — logo-bettona`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
		await expect(page.locator('main').getByRole('heading', { level: 1 })).toHaveCount(1);

		// What opens and closes a part of the panel is the title of that part.
		const panel = page.locator('#app-panel');
		for (const part of parts) {
			const title = panel.getByRole('heading', { level: 2, name: part });
			await expect(title.getByRole('button', { name: part })).toBeVisible();
		}

		const unnamed = await page.locator('canvas').evaluateAll((drawings) =>
			drawings
				.filter((e) => e.checkVisibility() && !e.closest('[aria-hidden=true]'))
				.filter((e) => e.getAttribute('role') !== 'img' || !e.getAttribute('aria-label'))
				.map((e) => e.outerHTML)
		);
		expect(unnamed, section).toEqual([]);
	}
});

test('the title follows the language', async ({ page }) => {
	await openBettona(page);
	for (const [section, english] of [
		['paths', 'Paths'],
		['animate', 'Animation']
	] as const) {
		await openSection(page, section);
		await page.getByTestId('language-switcher').selectOption('en');
		await expect(page).toHaveTitle(`${english} — logo-bettona`);
		await page.getByTestId('language-switcher').selectOption('it');
		await expect(page).toHaveTitle(`${SECTIONS[section].name} — logo-bettona`);
	}
});
