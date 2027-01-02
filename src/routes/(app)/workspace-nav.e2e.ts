import { expect, test } from '@playwright/test';

test('three tabs navigate between Marchio, Composition and Animate', async ({ page }) => {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toHaveAttribute('aria-current', 'page');
	await expect(page.locator('[data-testid^="nav-"]')).toHaveCount(3);

	await page.getByTestId('nav-composition').click();
	await expect(page).toHaveURL(/\/composition$/);
	await expect(page.getByTestId('nav-composition')).toHaveAttribute('aria-current', 'page');
	// Composition now shows the Canvas panel over the shared preview, not a placeholder.
	await expect(page.getByTestId('app-canvas')).toBeVisible();

	await page.getByTestId('nav-animate').click();
	await expect(page).toHaveURL(/\/animate$/);
	await expect(page.getByTestId('nav-animate')).toHaveAttribute('aria-current', 'page');

	await page.getByTestId('nav-editor').click();
	await expect(page).toHaveURL(/\/editor$/);
});

// `/paths` was a section: who saved its address finds the curves where they are now.
for (const address of ['/', '/paths']) {
	test(`${address} opens Marchio`, async ({ page }) => {
		await page.goto(address);
		await expect(page).toHaveURL(/\/editor$/);
		await expect(page.getByTestId('curve-chooser')).toBeVisible();
	});
}
