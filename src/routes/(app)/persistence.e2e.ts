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
	await page.getByTestId('timeline-duration').press('Enter');
	await page.getByTestId('timeline-fps').selectOption('25');
	await page.getByTestId('layer-toggle-audioBars').check();

	await page.reload();

	await expect(page.getByTestId('layer-toggle-audioBars')).toBeChecked();
	await expect(page.getByTestId('timeline-fps')).toHaveValue('25');
	await expect(page.getByTestId('timeline-duration')).toHaveValue('8');
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('layout-kaleidoscope')).toHaveAttribute('aria-pressed', 'true');
});

test('a project left halfway through its animation opens at the first frame', async ({ page }) => {
	await page.goto('/editor');
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('nav-composition').click();
	const canvas = page.getByTestId('app-canvas').locator('canvas').first();
	const picture = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
	const saved = () => page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), SAVED_KEYS);
	await expect(canvas).toBeVisible();
	await page.waitForTimeout(300); // the view transition
	const firstFrame = await picture();

	await page.getByTestId('nav-animate').click();
	await page.getByTestId('timeline-play').click();
	await page.waitForTimeout(800);
	await page.getByTestId('timeline-play').click(); // pause
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('export-frame')).toBeVisible();
	expect((await picture()) === firstFrame).toBe(false);
	const before = await saved();

	await page.reload();
	await expect(page.getByTestId('export-contents')).toBeVisible();
	await expect(page.getByTestId('export-frame')).toHaveCount(0);
	await expect.poll(async () => (await picture()) === firstFrame).toBe(true);
	expect(await saved()).toEqual(before); // opening saves nothing, and moves no other tab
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
		// Where the rotation shows: Play does not start for what would not.
		const layout = { $version: 3, data: { mode: 'kaleidoscope' } };
		localStorage.setItem('bettona-layout', JSON.stringify(layout));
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

test('a project saved before Composizione opens in its format and layout, from any page', async ({
	page
}) => {
	await page.goto('/about');
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem(
			'composition',
			JSON.stringify({
				baseRadius: 5,
				ringIncrement: 2,
				aspectRatio: '16:9',
				monochromePalettes: [{ main: '#000000', bg: '#ffffff' }],
				fullPalettes: [{ colors: ['#000000', '#ffffff'] }],
				rings: [
					{
						color: '#000000',
						copies: 8,
						ringHeight: 0.2,
						templatePath: { cmds: ['M', 'C'], crds: [20, 150, 60, 50, 140, 50, 180, 150] }
					}
				]
			})
		);
		localStorage.setItem('bettona-kaleidoscope', JSON.stringify({ enabled: true, sectors: 12 }));
	});
	const expectAsSaved = async () => {
		await page.getByTestId('nav-composition').click();
		await expect(page.getByTestId('layout-kaleidoscope')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('#tela-screen-format')).toHaveValue('landscape');
	};
	// The first visit is on a page that shows neither the format nor the layout.
	await page.goto('/editor');
	await expect(page.getByTestId('nav-composition')).toBeVisible();
	await page.reload();
	await expectAsSaved();
	await page.reload();
	await expectAsSaved();
});

test('a tab whose data a newer version has saved says so until it is reloaded', async ({
	page
}) => {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);

	const key = 'path-library';
	const newer = JSON.stringify({ $version: 99, data: { entries: [] } });
	await page.evaluate(
		([key, newValue]) => {
			localStorage.setItem(key, newValue);
			window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
		},
		[key, newer]
	);
	const notice = page.getByRole('alert');
	await expect(notice).toBeVisible();
	// It covers neither the section nav nor the header.
	for (const section of ['nav-animate', 'nav-composition', 'nav-editor']) {
		await page.getByTestId(section).click();
		await expect(notice).toBeVisible();
	}
	await page.getByTestId('header-about-link').click();
	await expect(page).toHaveURL(/about/);
	await expect(notice).toBeVisible();
	expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(newer);

	const loaded = page.waitForEvent('load');
	await notice.getByRole('button').click();
	await loaded;
	await expect(page.getByTestId('about-back-link')).toBeVisible();
	await expect(notice).toHaveCount(0);
});
