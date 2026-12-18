import { expect, test } from '@playwright/test';

test('has expected h1', async ({ page }) => {
	await page.goto('/demo/playwright');
	await expect(page.locator('h1')).toBeVisible();
});

test('creates and removes ring morph target controls', async ({ page }) => {
	// A new profile starts with an empty mark: this project has one ring, without a morph.
	// Morph lives in the Animate → Morph section, which is open by default.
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

	// Other layers (Audio Bars, Audio Zones) also render "Ring N" buttons, so scope
	// to the Morph section's own ring rows to find the last one and open it.
	const lastRingRow = page.locator('[data-testid^="ring-morph-config-"]').last();
	await lastRingRow.getByRole('button', { name: /^Ring \d+$/ }).click();
	await lastRingRow.getByRole('button', { name: 'Create morph shape' }).click();
	await expect(lastRingRow.getByRole('button', { name: 'Remove morph shape' })).toBeVisible();

	// Removing reverts the control.
	await lastRingRow.getByRole('button', { name: 'Remove morph shape' }).click();
	await expect(lastRingRow.getByRole('button', { name: 'Create morph shape' })).toBeVisible();
});
