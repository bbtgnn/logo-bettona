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

/**
 * The controls a screen reader would tell apart by nothing: same kind and same name inside the
 * same named group; and those without a name.
 */
async function lookalikes(page: Page): Promise<string[]> {
	const kinds = new Set(
		'button link slider spinbutton textbox combobox checkbox radio switch ColorWell'.split(' ')
	);
	const session = await page.context().newCDPSession(page);
	const { nodes } = await session.send('Accessibility.getFullAXTree');
	await session.detach();
	const byId = new Map(nodes.map((node) => [node.nodeId, node]));
	const groupOf = (node: (typeof nodes)[number]): string => {
		for (let up = byId.get(node.parentId!); up; up = byId.get(up.parentId!)) {
			if (up.role?.value === 'group' && up.name?.value) return `[${up.name.value}] `;
		}
		return '';
	};
	const names = nodes
		.filter((node) => !node.ignored && kinds.has(node.role?.value))
		.map((node) => `${groupOf(node)}${node.role!.value} «${node.name?.value ?? ''}»`);
	expect(names.length).toBeGreaterThan(20);
	return names.filter((name, i) => name.endsWith('«»') || names.indexOf(name) !== i);
}

test('no two controls have the same name', async ({ page }) => {
	await openBettona(page);
	for (const ring of ['Anello 1', 'Anello 2']) {
		await page.getByRole('button', { name: new RegExp(`^${ring}`) }).click();
		await expect(page.getByRole('group', { name: ring, exact: true })).toBeVisible();
	}
	// Two exceptions in one card: two ways back.
	await page.getByTestId('ring-copies-0-input').fill('12');
	await page.getByTestId('ring-copies-0-input').press('Enter');
	await expect(page.getByTestId('ring-copies-0-reset')).toBeVisible();
	await expect(page.getByTestId('ring-height-0-reset')).toBeVisible();
	await expect(page.getByRole('list').filter({ has: page.getByTestId('ring-row-3') })).toHaveCount(
		1
	);

	for (const section of Object.keys(SECTIONS) as Section[]) {
		await openSection(page, section);
		if (section === 'paths') {
			// Two curves of one's own, for their buttons too.
			for (const i of [0, 1]) await page.getByTestId(`base-copy-builtin-${i}`).click();
			await expect(page.getByTestId(/^custom-delete-/)).toHaveCount(2);
		}
		if (section === 'animate') await expect(page.getByTestId(/^track-remove-/)).toHaveCount(4);
		expect(await lookalikes(page), section).toEqual([]);
	}
});

test('what is chosen in the timeline is said', async ({ page }) => {
	await openBettona(page);
	await openSection(page, 'animate');
	const tracks = page.getByRole('button', { name: 'Tracce' });
	const graph = page.getByRole('button', { name: 'Grafico' });
	await expect(tracks).toHaveAttribute('aria-pressed', 'true');
	await expect(graph).toHaveAttribute('aria-pressed', 'false');

	const last = page.getByRole('button', { name: 'Keyframe a 3s · Anello 1 · Miscela' });
	await expect(last).toHaveAttribute('aria-pressed', 'false');
	await last.click();
	await expect(last).toHaveAttribute('aria-pressed', 'true');
	await graph.click();
	await expect(graph).toHaveAttribute('aria-pressed', 'true');
});

test.describe('rings', () => {
	/** The curves of the rings, from the inside: they tell the rings apart when they move. */
	const order = (page: Page) => page.getByTestId(/^ring-curve-name-/).allTextContents();
	const trimmed = async (page: Page) => (await order(page)).map((name) => name.trim());
	const handle = (page: Page, n: number) =>
		page.getByRole('button', { name: `Sposta: trascina o usa le frecce · Anello ${n}` });
	const MARK = ['Curva 2', 'Curva 4', 'Curva 6', 'Curva 8'];

	test('move with the arrows on their handle, a step of Undo each', async ({ page }) => {
		await openBettona(page);
		await expect.poll(() => trimmed(page)).toEqual(MARK);
		await handle(page, 1).focus();
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => trimmed(page)).toEqual(['Curva 4', 'Curva 2', 'Curva 6', 'Curva 8']);
		await expect(handle(page, 2)).toBeFocused();
		await expect(page.getByRole('status').filter({ hasText: 'ora è il numero' })).toHaveText(
			"Anello 2 · Curva 2: ora è il numero 2 di 4, dall'interno"
		);
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => trimmed(page)).toEqual(['Curva 4', 'Curva 6', 'Curva 2', 'Curva 8']);
		await expect(handle(page, 3)).toBeFocused();

		await page.keyboard.press('ControlOrMeta+z');
		await expect.poll(() => trimmed(page)).toEqual(['Curva 4', 'Curva 2', 'Curva 6', 'Curva 8']);
		await page.keyboard.press('ControlOrMeta+z');
		await expect.poll(() => trimmed(page)).toEqual(MARK);
	});

	test('stay where they are at the ends, without a step of Undo', async ({ page }) => {
		await openBettona(page);
		await page.reload(); // the steps are those of this visit
		await handle(page, 1).focus();
		await page.keyboard.press('ArrowUp');
		await expect(handle(page, 1)).toBeFocused();
		await handle(page, 4).focus();
		await page.keyboard.press('ArrowDown');
		await expect(handle(page, 4)).toBeFocused();
		await page.waitForTimeout(500); // a step closes after 400 ms
		expect(await trimmed(page)).toEqual(MARK);
		await expect(page.getByTestId('history-undo')).toBeDisabled();
	});

	test('move from their menu', async ({ page }) => {
		await openBettona(page);
		const inwards = page.getByRole('menuitem', { name: "Sposta verso l'interno" });
		const outwards = page.getByRole('menuitem', { name: "Sposta verso l'esterno" });
		await page.getByTestId('ring-menu-1').focus();
		await page.keyboard.press('Enter');
		await expect(outwards).toBeEnabled();
		await inwards.focus();
		await page.keyboard.press('Enter');
		await expect.poll(() => trimmed(page)).toEqual(['Curva 4', 'Curva 2', 'Curva 6', 'Curva 8']);
		await expect(page.getByTestId('ring-menu-0')).toBeFocused();

		await page.keyboard.press('Enter');
		await expect(inwards).toBeDisabled();
		await expect(outwards).toBeEnabled();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('menu')).toHaveCount(0);
		await page.getByTestId('ring-menu-3').focus();
		await page.keyboard.press('Enter');
		await expect(outwards).toBeDisabled();
		await expect(inwards).toBeEnabled();
	});
});
