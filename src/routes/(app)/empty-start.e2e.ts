import { expect, test, type Page } from '@playwright/test';

/** A new profile, in Italian, on Tracciati. */
async function freshProfile(page: Page) {
	await page.goto('/paths');
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.reload();
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
}

const storedRings = (page: Page) =>
	page.evaluate(() => {
		const raw = localStorage.getItem('composition');
		return raw ? (JSON.parse(raw).data.rings as { id: string }[]) : [];
	});
const doors = (page: Page) => page.getByTestId('empty-mark');
const notice = (page: Page) => page.getByTestId('toast');

test('a new profile starts empty with two doors', async ({ page }) => {
	await freshProfile(page);
	await expect(page.getByTestId('tracciati-in-mark').getByTestId('empty-mark')).toContainText(
		'Il marchio è vuoto.'
	);
	await expect(doors(page).getByTestId('tracciati-apply')).toHaveText('Usa questa curva');
	await expect(doors(page).getByTestId('empty-mark-bettona')).toHaveText(
		'Parti dal marchio Bettona'
	);

	for (const section of ['nav-editor', 'nav-composition', 'nav-animate']) {
		await page.getByTestId(section).click();
		await expect(page.getByTestId('app-canvas').getByTestId('empty-mark')).toBeVisible();
		await expect(page.getByTestId('app-canvas').locator('canvas')).toBeHidden();
	}
	await page.getByTestId('empty-mark-choose-curve').click();
	await expect(page).toHaveURL(/\/paths$/);
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
});

test('an empty mark cannot be exported: the section says why', async ({ page }) => {
	await freshProfile(page);
	const reason = page.getByText('Il marchio è vuoto: aggiungi un anello in Anelli.');
	const buttons = {
		'nav-composition': ['Esporta SVG', 'Esporta PNG'],
		'nav-animate': ['Esporta video']
	};
	// The section's title and the video's button have the same name: the button is the last.
	const button = (name: string) => page.getByRole('button', { name, exact: true }).last();
	for (const [section, names] of Object.entries(buttons)) {
		await page.getByTestId(section).click();
		await expect(button(names[0])).toBeVisible(); // the section before says the same words
		await reason.scrollIntoViewIfNeeded();
		await expect(reason).toBeInViewport();
		for (const name of names) await expect(button(name)).toBeDisabled();
	}

	await page.getByTestId('app-canvas').getByTestId('empty-mark-bettona').click();
	await expect(reason).toHaveCount(0);
	await expect(button('Esporta video')).toBeEnabled();
	await page.getByTestId('nav-composition').click();
	const download = page.waitForEvent('download');
	await button('Esporta PNG').click();
	expect((await download).suggestedFilename()).toBe('marchio-singolo-1080x1080.png');
});

test('the Bettona mark plays at once', async ({ page }) => {
	await freshProfile(page);
	await page.getByTestId('empty-mark-bettona').click();
	await expect(notice(page)).toContainText('Marchio Bettona caricato');
	await expect.poll(async () => (await storedRings(page)).length).toBe(4);

	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
	await expect(page.getByTestId('ring-row-4')).toHaveCount(0);

	await page.getByTestId('nav-animate').click();
	const canvas = page.getByTestId('app-canvas').locator('canvas').first();
	await expect(canvas).toBeVisible();
	await page.getByTestId('timeline-play').click();
	await page.waitForTimeout(200);
	const first = await canvas.screenshot();
	await page.waitForTimeout(300);
	const second = await canvas.screenshot();
	expect(first.equals(second)).toBe(false);
});

test('clearing the mark can be undone', async ({ page }) => {
	await freshProfile(page);
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('toast-dismiss').click();
	await page.getByTestId('nav-editor').click();
	await page.getByTestId('mark-clear').click();
	await expect(notice(page)).toContainText('Marchio svuotato');
	await expect(page.getByTestId('app-canvas').getByTestId('empty-mark')).toBeVisible();
	await expect(page.getByTestId('mark-clear')).toBeDisabled();

	await notice(page).getByTestId('toast-action').click();
	await expect(page.getByTestId('ring-row-3')).toBeVisible();
	await expect(page.getByTestId('app-canvas').getByTestId('empty-mark')).toHaveCount(0);
	await expect.poll(async () => (await storedRings(page)).length).toBe(4);
});

test('a saved project keeps its rings', async ({ page }) => {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		const ring = (id: string, curveId: string) => ({
			id,
			color: '#000000',
			curveId,
			arrivalCurveId: null,
			morphT: 0,
			ringHeight: 0.12
		});
		localStorage.setItem(
			'composition',
			JSON.stringify({
				$version: 2,
				data: {
					baseRadius: 5,
					ringIncrement: 2,
					copies: 8,
					aspectRatio: '1:1',
					monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
					fullPalettes: [{ colors: ['#000000', '#ffffff'] }],
					rings: [ring('r1', 'builtin-0'), ring('r2', 'builtin-3')]
				}
			})
		);
	});
	await page.reload();
	await expect(page.getByTestId('ring-row-1')).toBeVisible();
	await expect(page.getByTestId('empty-mark')).toHaveCount(0);
	await expect(page.getByTestId('toast')).toHaveCount(0);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	expect((await storedRings(page)).map((r) => r.id)).toEqual(['r1', 'r2']);
});
