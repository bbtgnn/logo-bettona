import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/**
 * A new profile in Italian with the Bettona mark (4 rings), reloaded on Anelli so the undo
 * history starts empty.
 */
async function bettonaOnRings(page: Page) {
	await page.goto('/paths');
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.reload();
	await page.getByTestId('empty-mark-bettona').click();
	await expect(page.getByTestId('toast')).toContainText('Marchio Bettona caricato');
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
	await page.reload();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
	await expect(page.getByTestId('history-undo')).toBeDisabled();
}

const canvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas').first();
const rowTrigger = (page: Page, index: number) =>
	page.getByTestId(`ring-row-${index}`).locator('[data-slot="collapsible-trigger"]');
const selectedRow = (page: Page) => page.locator('[data-testid^="ring-row-"][aria-current="true"]');
const snapshot = (page: Page) =>
	canvas(page).evaluate((el) => (el as HTMLCanvasElement).toDataURL());

/** A point of the canvas, in its CSS box, where a ring is drawn: the first pixel off the background. */
async function inkPoint(page: Page): Promise<{ x: number; y: number }> {
	return canvas(page).evaluate((el) => {
		const c = el as HTMLCanvasElement;
		const ctx = c.getContext('2d')!;
		const y = Math.floor(c.height / 2);
		const background = ctx.getImageData(1, 1, 1, 1).data.join();
		const ratio = c.width / c.getBoundingClientRect().width;
		for (let x = 0; x < c.width / 2; x++) {
			if (ctx.getImageData(x, y, 1, 1).data.join() !== background) {
				// A few pixels in, clear of the anti-aliased edge.
				return { x: (x + 6) / ratio, y: y / ratio };
			}
		}
		throw new Error('no ring on the middle line of the canvas');
	});
}

/** Clicks the canvas where no ring is: deselects. */
async function clickBackground(page: Page) {
	await canvas(page).click({ position: { x: 2, y: 2 } });
}

async function closeCards(page: Page) {
	for (let i = 0; i < 4; i++) {
		if (await page.getByTestId(`ring-name-${i}`).isVisible()) await rowTrigger(page, i).click();
		await expect(page.getByTestId(`ring-name-${i}`)).toBeHidden();
	}
}

test('clicking a ring in the canvas selects it and opens its card', async ({ page }) => {
	await bettonaOnRings(page);
	await closeCards(page);
	await clickBackground(page);
	await expect(selectedRow(page)).toHaveCount(0);

	await canvas(page).click({ position: await inkPoint(page) });
	await expect(selectedRow(page)).toHaveCount(1);
	await expect(selectedRow(page).locator('[data-testid^="ring-name-"]')).toBeVisible();
});

test('a ring is chosen in a small preview', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 500 });
	await bettonaOnRings(page);
	await closeCards(page);
	await clickBackground(page);
	await expect(canvas(page)).toBeInViewport({ ratio: 1 });
	await canvas(page).click({ position: await inkPoint(page) });
	await expect(selectedRow(page)).toHaveAttribute('data-testid', 'ring-row-3');
	await expect(page.getByTestId('ring-name-3')).toBeVisible();
});

test('clicking a row dims the other rings, clicking the background brings them back', async ({
	page
}) => {
	await bettonaOnRings(page);
	await clickBackground(page);
	const plain = await snapshot(page);

	await rowTrigger(page, 0).click();
	await expect(page.getByTestId('ring-row-0')).toHaveAttribute('aria-current', 'true');
	await expect.poll(() => snapshot(page)).not.toBe(plain);

	await clickBackground(page);
	await expect(selectedRow(page)).toHaveCount(0);
	await expect.poll(() => snapshot(page)).toBe(plain);
});

test('the PNG export has no highlight', async ({ page }) => {
	await bettonaOnRings(page);
	const exportPng = async () => {
		await page.getByTestId('nav-composition').click();
		const download = page.waitForEvent('download');
		await page.getByRole('button', { name: 'Esporta PNG' }).click();
		return readFile(await (await download).path());
	};

	const plain = await exportPng();
	await page.getByTestId('nav-editor').click();
	await rowTrigger(page, 0).click();
	await expect(page.getByTestId('ring-row-0')).toHaveAttribute('aria-current', 'true');
	const selected = await exportPng();
	expect(selected.equals(plain)).toBe(true);
});

test('selecting rings adds no undo step', async ({ page }) => {
	await bettonaOnRings(page);
	await rowTrigger(page, 1).click();
	await canvas(page).click({ position: await inkPoint(page) });
	await canvas(page).hover({ position: { x: 2, y: 2 } });
	// A step would only appear after the quiet period.
	await page.waitForTimeout(800);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});
