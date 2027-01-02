import { expect, test } from '@playwright/test';

test('a renamed ring keeps its name in Marchio, Animate and the timeline', async ({ page }) => {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		// A new profile starts with an empty mark: this project has one ring.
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
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('nav-editor')).toHaveText('Marchio');

	await page.getByRole('button', { name: /^Anello 1\b/ }).click();
	await page.getByTestId('ring-name-0').fill('Petali');
	await expect(page.getByRole('button', { name: 'Petali', exact: true })).toBeVisible();

	// Animate: the morph card and, once there is a morph, its timeline track.
	await page.getByTestId('nav-animate').click();
	await expect(page.getByTestId('morph-row-0')).toContainText('Petali');
	await page.getByTestId('morph-create-0').click();
	await expect(page.getByRole('dialog', { name: 'Forma di arrivo per «Petali»' })).toBeVisible();
	await page.getByTestId('arrival-create').click();
	await page.getByTestId('curve-editor-panel-done').click();
	await expect(page.getByRole('slider', { name: 'Petali · Miscela', exact: true })).toBeVisible();
	const timeline = page.getByTestId('timeline-panel');
	await expect(timeline.getByTitle('Petali · Miscela')).toBeVisible();
	const keyframes = timeline
		.locator('[data-testid^="track-ring."]')
		.locator('[data-testid^="kf-"]');
	await expect(keyframes).toHaveCount(2);

	// Marchio, after a reload.
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('work-whole')).toBeVisible();
	await page.reload();
	await page.getByRole('button', { name: 'Petali', exact: true }).click();
	await expect(page.getByTestId('curve-chooser')).toContainText('Curva di Petali');

	// Without a name the ring goes back to its position; its keyframes stay.
	await page.getByTestId('ring-name-0').fill('');
	await page.getByTestId('nav-animate').click();
	await expect(timeline.getByTitle('Anello 1 · Miscela')).toBeVisible();
	await expect(keyframes).toHaveCount(2);
});

test('no English, and no shortened word, on the page in Italian', async ({ page }) => {
	await page.goto('/editor');
	await expect(page.getByTestId('empty-mark-bettona')).toBeVisible();
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.reload();
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('toast-dismiss').click();

	const wrong = async () => {
		for (const name of ['Close', 'About', 'lan', 'Stacca']) {
			for (const role of ['button', 'link', 'combobox'] as const) {
				await expect(page.getByRole(role, { name, exact: true })).toHaveCount(0);
			}
		}
	};
	const SHEETS = {
		editor: null,
		composition: null,
		animate: 'morph-change-0'
	};
	for (const [section, opener] of Object.entries(SHEETS)) {
		await page.getByTestId(`nav-${section}`).click();
		await expect(page.getByTestId(`nav-${section}`)).toHaveAttribute('aria-current', 'page');
		await expect(page.getByRole('link', { name: 'Info', exact: true })).toBeVisible();
		await expect(page.getByRole('combobox', { name: 'Lingua', exact: true })).toBeVisible();
		if (section === 'editor') {
			await wrong();
			await page.locator('[data-ring-title]').first().click();
			await page.getByTestId('curve-edit').click();
			await expect(page.getByTestId('curve-editor-panel')).toBeVisible();
			await wrong();
			await page.getByTestId('curve-editor-panel-done').click();
		}
		if (section === 'animate') await page.getByTestId('effect-advanced-morph').click();
		await wrong();
		if (!opener) continue;
		await page.getByTestId(opener).first().click();
		await expect(page.getByRole('button', { name: 'Chiudi', exact: true })).toBeVisible();
		await wrong();
		await page.getByRole('button', { name: 'Chiudi', exact: true }).click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
	}
	await page.getByRole('link', { name: 'Info', exact: true }).click();
	await expect(page).toHaveTitle('Info — logo-bettona');
});
