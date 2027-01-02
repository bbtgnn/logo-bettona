import { expect, test, type Locator, type Page } from '@playwright/test';

/** What the app does with the mouse can be done from the keyboard, and the focus is never lost. */

/** Opens Marchio, in Italian, with the Bettona mark and its notice away. */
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
	editor: {
		name: 'Marchio',
		landmark: 'work-whole',
		parts: ['Misure', 'Colori']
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

test('the sliders of Animazione follow the arrows too, and the playhead', async ({ page }) => {
	await openBettona(page);
	await openSection(page, 'animate');
	const named = { name: 'Anello 1 · Miscela', exact: true };
	const blend = page.getByTestId('effect-card-morph').getByRole('slider', named);
	const field = page.getByTestId('effect-card-morph').getByRole('spinbutton', named);
	const value = async () => Number(await blend.getAttribute('aria-valuenow'));
	const before = await value();
	await blend.focus();
	// Held: one press that repeats.
	for (let i = 0; i < 5; i++) await page.keyboard.down('ArrowRight');
	await page.keyboard.up('ArrowRight');
	await expect(blend).toBeFocused();
	expect(await value()).toBeCloseTo(before + 0.05);
	await page.getByTestId('history-undo').click();
	expect(await value()).toBeCloseTo(before);

	const keyframes = await page.locator('[data-keyframe]').count();
	await page.getByTestId('timeline-play').click();
	const shown = await field.inputValue();
	await expect.poll(() => field.inputValue()).not.toBe(shown);
	await page.waitForTimeout(500);
	await page.getByTestId('timeline-play').click();
	expect(await page.locator('[data-keyframe]').count()).toBe(keyframes);
});

test('a handle passed with Tab, just dragged or held still writes no keyframe while it plays', async ({
	page
}) => {
	await openBettona(page);
	await openSection(page, 'animate');
	// Creste goes by whole steps: while it plays its value is nearly always between two.
	const card = page.getByTestId('effect-card-audioBars');
	const named = { name: 'Onda audio · Creste', exact: true };
	const crests = card.getByRole('slider', named);
	const field = card.getByRole('spinbutton', named);
	await card.getByRole('button', { name: 'Anima Onda audio · Creste' }).click();
	await page.getByLabel('Tempo corrente (digita per saltare)').fill('0:03:00');
	await page.keyboard.press('Enter');
	await field.fill('9');
	await page.keyboard.press('Enter');
	const count = () => page.locator('[data-keyframe]').count();
	const keyframes = await count();
	const plays = async () => {
		const shown = await field.inputValue();
		await expect.poll(() => field.inputValue()).not.toBe(shown);
		await page.waitForTimeout(400);
	};

	await crests.focus();
	await page.keyboard.press('Tab');
	await page.getByTestId('timeline-play').focus();
	await page.keyboard.press('Enter');
	await plays();
	await page.keyboard.press('Enter');
	expect(await count()).toBe(keyframes);

	// Space on a handle that was dragged plays; here it stays down for a while.
	const { x, y, width, height } = (await crests.boundingBox())!;
	await page.mouse.move(x + width / 2, y + height / 2);
	await page.mouse.down();
	await page.mouse.move(x + 40, y + height / 2, { steps: 4 });
	await page.mouse.up();
	const dragged = await count();
	await page.keyboard.down('Space');
	await plays();
	await page.keyboard.up('Space');
	expect(await count()).toBe(dragged);

	// Pressing takes the handle there, which is a change; staying is not.
	await page.mouse.down();
	const pressed = await count();
	await plays();
	expect(await count()).toBe(pressed);
	await page.mouse.up();
});

test('the title follows the language', async ({ page }) => {
	await openBettona(page);
	for (const [section, english] of [
		['editor', 'Mark'],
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
	expect(await lookalikes(page), 'the whole mark').toEqual([]);
	await page.getByRole('button', { name: /^Anello 1/ }).click();
	// Two exceptions in one ring: two ways back.
	await page.getByTestId('ring-copies-0-input').fill('12');
	await page.getByTestId('ring-copies-0-input').press('Enter');
	await expect(page.getByTestId('ring-copies-0-reset')).toBeVisible();
	await expect(page.getByTestId('ring-height-0-reset')).toBeVisible();
	await expect(page.getByRole('list').filter({ has: page.getByTestId('ring-row-3') })).toHaveCount(
		1
	);

	// Two curves of one's own, for their buttons too.
	for (const count of [1, 2]) {
		await page.getByTestId('curve-create').click();
		await expect(page.getByTestId(/^curve-menu-/)).toHaveCount(count);
	}

	for (const section of Object.keys(SECTIONS) as Section[]) {
		await openSection(page, section);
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

/** Puts the focus there; again if needed: SvelteKit takes it away when a change of section ends. */
async function put(place: Locator) {
	await expect(async () => {
		await place.focus();
		await place.page().waitForTimeout(80);
		await expect(place).toBeFocused({ timeout: 100 });
	}).toPass();
}

test.describe('the focus goes', () => {
	const press = async (place: Locator, key = 'Enter') => {
		await put(place);
		await place.page().keyboard.press(key);
	};
	const title = (page: Page, name: string) =>
		page.getByRole('button', { name: new RegExp(`^${name}`) });
	/** Chooses an item of the menu of a ring from the keyboard. */
	const fromMenu = async (page: Page, ring: number, item: string) => {
		await press(page.getByTestId(`ring-menu-${ring}`));
		// The menu gives the focus to its first item a moment after it opens.
		await put(page.getByTestId(`ring-${item}-${ring}`));
		await page.keyboard.press('Enter');
	};
	const panelButton = (page: Page) => page.getByTestId('panel-toggle');

	test('to the value, after ↺', async ({ page }) => {
		await openBettona(page);
		await title(page, 'Anello 1').click();
		await press(page.getByTestId('ring-height-0-reset'));
		await expect(page.getByTestId('ring-height-0-slider').getByRole('slider')).toBeFocused();
		// From there Undo is that of the project, not of a field.
		await page.keyboard.press('ControlOrMeta+z');
		await expect(page.getByTestId('ring-height-0-reset')).toBeVisible();

		await page.getByTestId('ring-color-0-input').fill('#ff0000');
		await press(page.getByTestId('ring-color-0-reset'));
		await expect(page.getByTestId('ring-color-0-input')).toBeFocused();
	});

	test('to «Modifica» after «Rendi indipendente»', async ({ page }) => {
		await openBettona(page);
		await title(page, 'Anello 1').click();
		await page.getByTestId('curve-create').click();
		await title(page, 'Anello 2').click();
		await page.getByTestId('curve-custom').locator('[data-curve-tile]').click();
		await press(page.getByTestId('curve-detach'));
		await expect(page.getByTestId('curve-detach')).toHaveCount(0);
		await expect(page.getByTestId('curve-edit')).toBeFocused();
	});

	test('to the menu of a curve after a new name, and to a near curve after a deletion', async ({
		page
	}) => {
		await openBettona(page);
		await title(page, 'Anello 1').click();
		const menus = page.getByTestId(/^curve-menu-/);
		for (const count of [1, 2]) {
			await page.getByTestId('curve-create').click();
			await expect(menus).toHaveCount(count);
		}
		// Neither is in use: a ring would take a copy of a curve that goes.
		await page.getByTestId('curve-tile-builtin-0').click();
		const choose = async (item: string) => {
			await press(menus.first());
			await put(page.getByRole('menuitem', { name: item }));
			await page.keyboard.press('Enter');
		};
		for (const key of ['Enter', 'Escape']) {
			await choose('Rinomina');
			await expect(page.getByTestId(/^curve-rename-input-/)).toBeFocused();
			await page.keyboard.press(key);
			await expect(menus.first()).toBeFocused();
			await expect(page.getByTestId(/^curve-rename-input-/)).toHaveCount(0);
		}

		const mine = page.getByTestId('curve-custom').locator('[data-curve-tile]');
		const second = await mine.nth(1).getAttribute('data-testid');
		await choose('Elimina');
		await expect(mine).toHaveCount(1);
		await expect(page.getByTestId(second!)).toBeFocused();
		await choose('Elimina');
		await expect(page.getByTestId('curve-custom')).toHaveCount(0);
		await expect(page.getByTestId('curve-tile-builtin-7')).toBeFocused();
	});

	test('to the copy of a curve', async ({ page }) => {
		await openBettona(page);
		await title(page, 'Anello 1').click();
		await page.getByTestId('curve-create').click();
		const mine = page.getByTestId('curve-custom').locator('[data-curve-tile]');
		await press(page.getByTestId(/^curve-menu-/));
		await put(page.getByRole('menuitem', { name: 'Duplica' }));
		await page.keyboard.press('Enter');
		await expect(mine).toHaveCount(2);
		await expect(mine.nth(1)).toBeFocused();
	});

	test('from a curve to the next with the arrows, and Invio applies it', async ({ page }) => {
		await openBettona(page);
		await title(page, 'Anello 2').click();
		const tile = (n: number) => page.getByTestId(`curve-tile-builtin-${n}`);
		await put(tile(3)); // the one in use, the last of its row
		await page.keyboard.press('ArrowDown');
		await expect(tile(7)).toBeFocused();
		await page.keyboard.press('ArrowLeft');
		await expect(tile(6)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.getByTestId('ring-curve-name-1')).toHaveText('Curva 7');
		await expect(tile(6)).toBeFocused();
		// Escape goes back to the whole mark.
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('work-whole')).toBeFocused();
		await expect(page.getByTestId('work-whole')).toHaveAttribute('aria-current', 'true');
	});

	test('to a near ring after a deletion', async ({ page }) => {
		await openBettona(page);
		await fromMenu(page, 1, 'delete');
		await expect(page.getByTestId('ring-row-3')).toHaveCount(0);
		await expect(title(page, 'Anello 2 ?Curva 6')).toBeFocused();
		await fromMenu(page, 2, 'delete');
		await expect(page.getByTestId('ring-row-2')).toHaveCount(0);
		await expect(title(page, 'Anello 2 ?Curva 6')).toBeFocused();
		await fromMenu(page, 1, 'delete');
		await expect(page.getByTestId('ring-row-1')).toHaveCount(0);
		await fromMenu(page, 0, 'delete');
		await expect(page.getByTestId('rings-add')).toBeFocused();
	});

	test('to the ring that is chosen', async ({ page }) => {
		await openBettona(page);
		await fromMenu(page, 1, 'duplicate');
		await expect(page.getByTestId('ring-row-4')).toBeVisible();
		await expect(title(page, 'Anello 3')).toBeFocused();
		await expect(title(page, 'Anello 3')).toHaveAttribute('aria-current', 'true');
		await page.getByTestId('work-whole').click();
		await press(page.getByTestId('mark-exceptions-height'));
		await expect(title(page, 'Anello 1')).toBeFocused();
		await expect(title(page, 'Anello 1')).toHaveAttribute('aria-current', 'true');
	});

	test('to the palette in use', async ({ page }) => {
		await openBettona(page);
		for (const scheme of ['monochrome', 'palette']) {
			await page.getByTestId(`colors-mode-${scheme}`).click();
			const rows = page.getByTestId(/^palette-row-/);
			await expect(rows.first()).toBeVisible();
			const before = await rows.count();
			await page.getByRole('button', { name: 'Nuova tavolozza' }).click();
			await expect(rows).toHaveCount(before + 1);
			await press(page.getByTestId('palette-delete-1'));
			await expect(rows).toHaveCount(before);
			const inUse = rows.locator('[aria-pressed="true"]');
			await expect(inUse).toHaveCount(1);
			await expect(inUse).toBeFocused();
		}
	});

	test('back from a notice', async ({ page }) => {
		await openBettona(page);
		const notice = page.getByTestId('toast');
		for (const button of ['toast-dismiss', 'toast-action']) {
			await fromMenu(page, 3, 'delete');
			await expect(notice).toHaveCount(1);
			await put(title(page, 'Anello 1'));
			await press(notice.getByTestId(button));
			await expect(notice).toHaveCount(0);
			await expect(title(page, 'Anello 1')).toBeFocused();
			if (button === 'toast-dismiss') await page.keyboard.press('ControlOrMeta+z');
			await expect(page.getByTestId('ring-row-3')).toBeVisible();
		}
		// Where it was has gone meanwhile.
		await fromMenu(page, 1, 'duplicate');
		await expect(title(page, 'Anello 3')).toBeFocused();
		await fromMenu(page, 0, 'delete');
		await put(title(page, 'Anello 1'));
		await put(notice.getByTestId('toast-dismiss'));
		await page.evaluate(() => document.querySelector('[data-testid=ring-row-0]')!.remove());
		await page.keyboard.press('Enter');
		await expect(panelButton(page)).toBeFocused();
	});

	test('to the whole mark, when Undo takes the chosen ring away', async ({ page }) => {
		await openBettona(page);
		await fromMenu(page, 1, 'duplicate');
		await expect(title(page, 'Anello 3')).toBeFocused();
		await page.keyboard.press('ControlOrMeta+z');
		await expect(page.getByTestId('ring-row-4')).toHaveCount(0);
		await expect(page.getByTestId('work-whole')).toBeFocused();

		await press(page.getByTestId('rings-add'));
		await press(page.getByTestId('curve-tile-builtin-5'));
		await expect(page.getByTestId('ring-row-4')).toBeVisible();
		await page.keyboard.press('ControlOrMeta+z');
		await expect(page.getByTestId('ring-row-4')).toHaveCount(0);
		await expect(page.getByTestId('work-whole')).toBeFocused();

		// With the mark, the last of its rings.
		await page.keyboard.press('ControlOrMeta+z');
		await expect(page.getByTestId('ring-row-0')).toHaveCount(0);
		await expect(page.getByTestId('rings-add')).toBeFocused();
	});

	test('to the first ring, when Undo takes away the ring in the points editor', async ({
		page
	}) => {
		await openBettona(page);
		await fromMenu(page, 1, 'duplicate');
		await press(page.getByTestId('curve-edit'));
		await expect(page.getByTestId('curve-editor-panel').getByRole('heading')).toBeFocused();
		await page.keyboard.press('ControlOrMeta+z');
		await expect(page.getByTestId('curve-editor-panel')).toHaveCount(0);
		await expect(title(page, 'Anello 1')).toBeFocused();
	});

	test('to what is beside a button that goes off', async ({ page }) => {
		await openBettona(page);
		await fromMenu(page, 1, 'duplicate');
		await press(page.getByTestId('history-undo'));
		await expect(page.getByTestId('ring-row-4')).toHaveCount(0);
		await expect(page.getByTestId('history-undo')).toBeFocused(); // the mark can be undone too
		await page.keyboard.press('Enter');
		await expect(page.getByTestId('history-undo')).toBeDisabled();
		await expect(page.getByTestId('history-redo')).toBeFocused();
		await page.keyboard.press('Enter');
		await press(page.getByTestId('mark-clear'));
		await expect(page.getByTestId('mark-clear')).toHaveCount(0);
		await expect(page.getByTestId('rings-add')).toBeFocused();
		await press(page.getByTestId('empty-mark-bettona'));
		await expect(page.getByTestId('ring-row-3')).toBeVisible();
		await expect(panelButton(page)).toBeFocused();

		await press(page.getByTestId('language-switcher'), 'ArrowUp');
		await page.getByTestId('language-switcher').selectOption('en');
		await expect(page.getByTestId('mark-clear')).toHaveText('Clear the mark');
		await expect(page.getByTestId('language-switcher')).toBeFocused();
	});
});

test.describe('the points editor', () => {
	const editor = (page: Page) => page.getByTestId('curve-editor-panel');
	/** Opens the editor of a ring from the keyboard, and gives the button that did it. */
	const WAYS = {
		editor: async (page: Page) => {
			await page.getByRole('button', { name: /^Anello 1/ }).click();
			return page.getByTestId('curve-edit');
		},
		animate: async (page: Page) => {
			await openSection(page, 'animate');
			await page.getByTestId('effect-advanced-morph').click();
			return page.getByTestId('morph-edit-0');
		}
	};

	for (const [section, way] of Object.entries(WAYS)) {
		test(`leaves out what it covers, in ${section}`, async ({ page }) => {
			await openBettona(page);
			const opener = await way(page);
			await put(opener);
			await page.keyboard.press('Enter');
			await expect(editor(page).getByRole('heading')).toBeFocused();

			/** Where the focus is: in the editor, in the panel under it, or out of both. */
			const where = () =>
				page.evaluate(() => {
					const element = document.activeElement!;
					if (element.closest('[data-testid=curve-editor-panel]')) return 'editor';
					return element.closest('#app-panel') ? 'covered' : 'out';
				});
			for (const key of ['Tab', 'Shift+Tab']) {
				await put(editor(page).getByRole('heading'));
				const places: string[] = ['editor'];
				while (places.at(-1) === 'editor' && places.length < 40) {
					await page.keyboard.press(key);
					places.push(await where());
				}
				expect(places.at(-1), key).toBe('out');
				if (key === 'Tab') expect(places.length).toBeGreaterThan(3);
			}

			// Hidden with the panel, it does not hear Escape.
			await page.keyboard.press('ControlOrMeta+b');
			await expect(page.locator('#app-panel')).toHaveAttribute('inert');
			await page.keyboard.press('Escape');
			await page.keyboard.press('ControlOrMeta+b');
			await expect(page.locator('#app-panel')).not.toHaveAttribute('inert');
			await expect(editor(page)).toBeVisible();

			await page.keyboard.press('Escape');
			await expect(editor(page)).toHaveCount(0);
			await expect(opener).toBeFocused();
			await expect(page.locator('#app-panel [inert]')).toHaveCount(0);
		});
	}
});

test('the graph is shaped from the keyboard, and gives the focus on when it is empty', async ({
	page
}) => {
	await openBettona(page);
	await openSection(page, 'animate');
	await page.getByRole('button', { name: 'Grafico', exact: true }).click();
	const points = page.getByRole('button', { name: /^Keyframe a .*, valore/ });
	const before = await points.count();
	expect(before).toBeGreaterThan(1);
	await put(points.first());
	await page.keyboard.press('Space');
	await expect(points.first()).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByTestId('timeline-play')).toHaveAttribute('aria-pressed', 'false');
	await page.keyboard.press('ArrowUp');
	await expect(points.first()).toBeFocused();
	const line = (e: Element) => {
		const { stroke, strokeWidth, outlineStyle } = getComputedStyle(e);
		return { stroke, strokeWidth, outlineStyle };
	};
	const used = await points.first().evaluate(line);
	expect(used).toMatchObject({ strokeWidth: '2px', outlineStyle: 'none' });
	expect(await points.last().evaluate(line)).not.toMatchObject({ stroke: used.stroke });
	for (let left = before - 1; left >= 0; left--) {
		await page.keyboard.press('Delete');
		await expect(points).toHaveCount(left);
		if (left > 0) expect(await inUse(page)).toMatch(/^Keyframe a/);
	}
	await expect(page.getByTestId('timeline-animate')).toBeFocused();
});

test('a notice goes away by itself also after the mouse has closed the one beside', async ({
	page
}) => {
	await openBettona(page);
	const notice = page.getByTestId('toast');
	for (let i = 0; i < 2; i++) {
		await page.getByTestId('ring-menu-1').click();
		await page.getByTestId('ring-delete-1').click();
		await expect(notice).toHaveCount(i + 1);
	}
	await notice.last().getByTestId('toast-dismiss').click();
	await expect(notice).toHaveCount(1);
	await page.mouse.move(900, 600, { steps: 5 });
	await expect(notice).toHaveCount(0, { timeout: 9000 });
});
