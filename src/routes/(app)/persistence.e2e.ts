import { expect, test } from '@playwright/test';

const SAVED_KEYS = [
	'composition',
	'bettona-keyframes',
	'bettona-kaleidoscope',
	'bettona-animation'
];
type Spy = { __writes: string[] };

test('the project comes back identical after a reload', async ({ page }) => {
	await page.goto('/composition');
	await page.evaluate(() => localStorage.clear());
	await page.reload();

	await page.getByTestId('layout-kaleidoscope').click();
	await page.getByTestId('nav-animate').click();
	await page.getByTestId('timeline-duration').fill('8');
	await page.getByTestId('timeline-fps').selectOption('25');
	await page.getByTestId('layer-toggle-audioBars').check();

	await page.reload();

	await expect(page.getByTestId('layer-toggle-audioBars')).toBeChecked();
	await expect(page.getByTestId('timeline-fps')).toHaveValue('25');
	// The duration field is hidden while an audio layer runs.
	await page.getByTestId('layer-toggle-audioBars').uncheck();
	await expect(page.getByTestId('timeline-duration')).toHaveValue('8');
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('layout-kaleidoscope')).toHaveAttribute('aria-pressed', 'true');
});

test('playing writes nothing until pause, and an old save keeps its backup', async ({ page }) => {
	const handle = (dx: number) => ({ dx, dy: 0 });
	const legacyKeyframes = JSON.stringify({
		tracks: {
			'kaleidoscope.globalRotation': {
				paramId: 'kaleidoscope.globalRotation',
				enabled: true,
				keyframes: [
					{
						id: 'k0',
						time: 0,
						value: 0,
						interp: 'linear',
						handleOut: handle(0.33),
						handleIn: handle(-0.33)
					},
					{
						id: 'k1',
						time: 1,
						value: 360,
						interp: 'linear',
						handleOut: handle(0.33),
						handleIn: handle(-0.33)
					}
				]
			}
		}
	});
	await page.addInitScript(() => {
		const original = Storage.prototype.setItem;
		(window as unknown as Spy).__writes = [];
		Storage.prototype.setItem = function (key: string, value: string) {
			(window as unknown as Spy).__writes.push(key);
			return original.call(this, key, value);
		};
	});
	// The SPA loads its stores after the load event: wait for the UI before touching storage.
	await page.goto('/animate');
	await expect(page.getByTestId('timeline-play')).toBeVisible();
	await page.evaluate((raw) => {
		localStorage.clear();
		localStorage.setItem('bettona-keyframes', raw);
	}, legacyKeyframes);
	await page.reload();
	await expect(page.getByTestId('timeline-play')).toBeVisible();

	expect(
		await page.evaluate(() => localStorage.getItem('bettona-backup:bettona-keyframes:v0'))
	).toBe(legacyKeyframes);

	await page.evaluate(() => ((window as unknown as Spy).__writes = []));
	await page.getByTestId('timeline-play').click();
	await page.waitForTimeout(1500);
	const duringPlay = await page.evaluate(
		(keys) => (window as unknown as Spy).__writes.filter((k) => keys.includes(k)),
		SAVED_KEYS
	);
	expect(duringPlay).toEqual([]);

	await page.getByTestId('timeline-play').click(); // pause
	await expect
		.poll(() =>
			page.evaluate(
				() => (window as unknown as Spy).__writes.filter((k) => k === 'bettona-kaleidoscope').length
			)
		)
		.toBe(1);
});
