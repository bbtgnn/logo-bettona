import { expect, test } from '@playwright/test';

test('a renamed ring keeps its name in Apply, Animate and the timeline', async ({ page }) => {
	await page.goto('/paths');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.reload();
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('nav-editor')).toHaveText('Anelli');

	await page.getByRole('button', { name: 'Anello 1', exact: true }).click();
	await page.getByTestId('ring-name-0').fill('Petali');
	await expect(page.getByRole('button', { name: 'Petali', exact: true })).toBeVisible();

	// Animate: the morph card and, once there is a morph, its timeline track.
	await page.getByTestId('nav-animate').click();
	const card = page.getByTestId('ring-morph-config-0');
	await card.getByRole('button', { name: 'Petali', exact: true }).click();
	await card.getByRole('button', { name: 'Crea forma morph' }).click();
	const timeline = page.getByTestId('timeline-panel');
	await expect(timeline.getByText('Petali · Morph', { exact: true })).toBeVisible();
	const keyframes = timeline
		.locator('[data-testid^="track-ring."]')
		.locator('[data-testid^="kf-"]');
	await expect(keyframes).toHaveCount(2);

	// Apply, after a reload.
	await page.getByTestId('nav-paths').click();
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.reload();
	await page.getByTestId('base-curve-builtin-0').click();
	await page.getByTestId('tracciati-apply').click();
	await expect(page.getByTestId('apply-target-existing-0')).toContainText('Petali');
	await page.keyboard.press('Escape');

	// Without a name the ring goes back to its position; its keyframes stay.
	await page.getByTestId('nav-editor').click();
	await page.getByRole('button', { name: 'Petali', exact: true }).click();
	await page.getByTestId('ring-name-0').fill('');
	await page.getByTestId('nav-animate').click();
	await expect(timeline.getByText('Anello 1 · Morph', { exact: true })).toBeVisible();
	await expect(keyframes).toHaveCount(2);
});
