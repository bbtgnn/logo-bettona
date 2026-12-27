import { expect, test } from '@playwright/test';

test('has expected h1', async ({ page }) => {
	await page.goto('/demo/playwright');
	await expect(page.locator('h1')).toBeVisible();
});

test('creates and removes ring morph target controls', async ({ page }) => {
	// A new profile starts with an empty mark: this project has one ring, without a morph.
	// Morph is a card of Animate → Effects.
	await page.goto('/animate');
	await page.evaluate(() => {
		localStorage.clear();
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
					rings: [
						{
							id: 'r1',
							color: '#000000',
							curveId: 'builtin-10',
							arrivalCurveId: null,
							morphT: 0,
							ringHeight: 0.12
						}
					]
				}
			})
		);
	});
	await page.reload();

	const row = page.getByTestId('morph-row-0');
	await row.getByRole('button', { name: '+ Arrival shape' }).click();
	await page.getByRole('button', { name: '+ Create from starting shape' }).click();
	await page.getByTestId('curve-editor-panel-done').click();
	await page.getByTestId('effect-advanced-morph').click();
	const item = page.getByTestId('ring-morph-config-0');
	await expect(item.getByRole('button', { name: 'Remove arrival shape' })).toBeVisible();

	// Removing reverts the control.
	await item.getByRole('button', { name: 'Remove arrival shape' }).click();
	await expect(row.getByRole('button', { name: '+ Arrival shape' })).toBeVisible();
	await expect(item).toHaveCount(0);
});
