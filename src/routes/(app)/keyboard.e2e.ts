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
