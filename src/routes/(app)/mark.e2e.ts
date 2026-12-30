import { expect, test, type Page } from '@playwright/test';

const settings = {
	baseRadius: 5,
	ringIncrement: 2,
	copies: 8,
	aspectRatio: '1:1',
	monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
	fullPalettes: [{ colors: ['#000000', '#ffffff'] }]
};
const curves = [1, 3, 5, 7];
const colors = ['#ffffff', '#000000', '#ffffff', '#000000'];

/** The June mark as version 2 saved it: each ring with its own height. */
const juneV2 = {
	$version: 2,
	data: {
		...settings,
		rings: curves.map((c, i) => ({
			id: `r${i}`,
			color: colors[i],
			curveId: `builtin-${c}`,
			arrivalCurveId: null,
			morphT: 0,
			ringHeight: i === 0 ? 0.2 : 0.12
		}))
	}
};

/** The same mark in version 3: a mark height, and the thicker ring as an exception. */
const juneV3 = {
	$version: 3,
	data: {
		...settings,
		ringHeight: 0.12,
		rings: curves.map((c, i) => ({
			id: `r${i}`,
			color: colors[i],
			curveId: `builtin-${c}`,
			arrivalCurveId: null,
			morphT: 0,
			...(i === 0 ? { ringHeightOverride: 0.2 } : {})
		}))
	}
};

/** Opens Anelli, in Italian, on this saved composition. */
async function open(page: Page, saved: object) {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate((raw) => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		localStorage.setItem('composition', raw);
	}, JSON.stringify(saved));
	await page.reload();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
}

const stored = (page: Page) =>
	page.evaluate(() => JSON.parse(localStorage.getItem('composition')!));
const canvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas').first();

test('an old save keeps its look', async ({ page }) => {
	await open(page, juneV3);
	await page.waitForTimeout(300);
	const expected = await canvas(page).screenshot();

	await open(page, juneV2);
	await page.waitForTimeout(300);
	expect((await canvas(page).screenshot()).equals(expected)).toBe(true);
	await expect(page.getByTestId('toast')).toHaveCount(0);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	const saved = await stored(page);
	expect(saved.$version).toBe(4);
	expect(saved.data.ringHeight).toBe(0.12);
	expect(
		saved.data.rings.map((r: { ringHeightOverride?: number }) => r.ringHeightOverride ?? null)
	).toEqual([0.2, null, null, null]);
});

test('the mark height changes every ring but the exceptions', async ({ page }) => {
	await open(page, juneV3);
	const before = await canvas(page).screenshot();
	await page.getByTestId('mark-height-input').fill('0.3');
	await page.getByTestId('mark-height-input').press('Enter');
	await expect.poll(async () => (await stored(page)).data.ringHeight).toBe(0.3);
	expect((await stored(page)).data.rings[0].ringHeightOverride).toBe(0.2);
	await expect.poll(async () => (await canvas(page).screenshot()).equals(before)).toBe(false);

	await page.getByTestId('history-undo').click();
	await expect.poll(async () => (await stored(page)).data.ringHeight).toBe(0.12);
});

test('an exception goes back to the mark', async ({ page }) => {
	await open(page, juneV3);
	await page.getByRole('button', { name: 'Anello 1', exact: true }).click();
	await expect(page.getByTestId('ring-height-0-state')).toHaveText('*');
	await page.getByTestId('ring-height-0-reset').click();
	await expect(page.getByTestId('ring-height-0-state')).toHaveText('eredita');
	await expect(page.getByTestId('ring-height-0-input')).toHaveValue('0.12');
	await expect
		.poll(async () => (await stored(page)).data.rings[0].ringHeightOverride ?? null)
		.toBeNull();
});

test('a save with values off the slider steps opens unchanged', async ({ page }) => {
	const offStep = {
		$version: 4,
		data: {
			...juneV3.data,
			baseRadius: 5.3,
			ringIncrement: 2.25,
			ringHeight: 0.125,
			rings: juneV3.data.rings.map((r, i) => (i === 1 ? { ...r, incrementOverride: 2.3 } : r))
		}
	};
	await open(page, offStep);
	await page.getByRole('button', { name: 'Anello 2', exact: true }).click();
	await expect(page.getByTestId('ring-spacing-1-input')).toHaveValue('2.3');
	await expect(page.getByTestId('mark-height-input')).toHaveValue('0.125');
	await page.waitForTimeout(500);
	expect(await stored(page)).toEqual(offStep);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('a height typed key by key is the height', async ({ page }) => {
	await open(page, juneV3);
	const field = page.getByTestId('mark-height-input');
	await field.click();
	await field.press('ControlOrMeta+a');
	await field.pressSequentially('0.3');
	await field.press('Enter');
	await expect.poll(async () => (await stored(page)).data.ringHeight).toBe(0.3);
});

const ringsSection = (page: Page) => page.getByRole('button', { name: /^Anelli \(/ });
/** The name field of Anello 1: seen only when its card, and the section, are open. */
const firstCard = (page: Page) => page.getByTestId('ring-name-0');

test('from an exception of the mark to the ring that makes it', async ({ page }) => {
	await open(page, juneV3);
	await ringsSection(page).click();
	await expect(page.getByTestId('ring-row-0')).toBeHidden();

	const exceptions = page.getByTestId('mark-exceptions-height');
	await expect(exceptions).toHaveText('Eccezioni: 1');
	await exceptions.click();
	await expect(firstCard(page)).toBeInViewport();
	await expect(page.getByTestId('ring-row-0')).toHaveAttribute('aria-current', 'true');

	// Again, with everything open already but the card out of view.
	await exceptions.scrollIntoViewIfNeeded();
	await page.getByTestId('colors-reapply').scrollIntoViewIfNeeded();
	await expect(firstCard(page)).not.toBeInViewport();
	await exceptions.evaluate((button: HTMLElement) => button.click());
	await expect(firstCard(page)).toBeInViewport();
});

test('a click on a ring of the mark opens its card, even with the Rings section closed', async ({
	page
}) => {
	await open(page, juneV3);
	const clickFirstRing = () => canvas(page).click(); // the centre of the mark
	await clickFirstRing();
	await expect(firstCard(page)).toBeInViewport();
	// Closed while the ring is still selected: the same click opens it again.
	await ringsSection(page).click();
	await expect(firstCard(page)).toBeHidden();
	await clickFirstRing();
	await expect(firstCard(page)).toBeInViewport();
});
