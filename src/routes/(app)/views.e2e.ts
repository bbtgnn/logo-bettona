import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

// Retina: the kaleidoscope and the flat drawing size the canvas differently there.
test.use({ deviceScaleFactor: 2 });

const composition = {
	baseRadius: 5,
	ringIncrement: 2,
	copies: 8,
	aspectRatio: '1:1',
	rings: [
		{
			id: 'r1',
			color: '#000000',
			templatePath: {
				cmds: ['M', 'C', 'C'],
				crds: [
					20, 117.61326806392421, 59, 117.50800490602947, 32.43817613081838, 82.72961144836285,
					61.688995215311024, 62.77907643368346, 83.43200751345759, 47.9492445945898, 101,
					66.54953384995142, 180, 67.38673193607579
				]
			},
			secondaryTemplatePath: null,
			morphT: 0,
			ringHeight: 0.12
		}
	],
	monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
	fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }]
};

/** Something to play. */
const WITH_WAVE = { durationSec: 60, layers: { audioBars: true } };

async function seed(page: Page, stores: { animation?: object; kaleidoscope?: object } = {}) {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(
		(entries) => {
			localStorage.clear();
			for (const [key, value] of entries) localStorage.setItem(key, value);
		},
		[
			['composition', JSON.stringify(composition)],
			['bettona-animation', JSON.stringify(stores.animation ?? { durationSec: 60 })],
			['bettona-kaleidoscope', JSON.stringify(stores.kaleidoscope ?? {})]
		]
	);
	await page.reload();
	await expect(page.getByTestId('ring-row-0')).toBeVisible();
}

const previewCanvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas');
const picture = (page: Page) =>
	previewCanvas(page).evaluate((c: HTMLCanvasElement) => `${c.width}:${c.toDataURL()}`);

for (const section of ['nav-composition', 'nav-editor']) {
	test(`leaving Animate pauses playback (${section})`, async ({ page }) => {
		await seed(page, { animation: WITH_WAVE });
		await page.getByTestId('nav-animate').click();
		const play = page.getByTestId('timeline-play');
		const time = page.getByLabel(/^Current time/);
		await play.click();
		await expect(play).toHaveAttribute('aria-pressed', 'true');
		const start = await time.inputValue();
		await expect(time).not.toHaveValue(start);

		await page.getByTestId(section).click();
		await expect(page).not.toHaveURL(/animate/);
		await page.getByTestId('nav-animate').click();
		await expect(play).toHaveAttribute('aria-pressed', 'false');
		const held = await time.inputValue();
		expect(held).not.toBe('00:00:00');
		await page.waitForTimeout(300);
		expect(await time.inputValue()).toBe(held);
	});
}

test('switching language keeps playing', async ({ page }) => {
	await seed(page, { animation: WITH_WAVE });
	await page.getByTestId('nav-animate').click();
	await page.getByTestId('timeline-play').click();
	await page.getByTestId('language-switcher').selectOption('it');
	await expect(page.getByTestId('timeline-play')).toHaveText('Pausa');
	await expect(page.getByTestId('timeline-play')).toHaveAttribute('aria-pressed', 'true');
});

test('Rings shows the plain mark while the kaleidoscope is on', async ({ page }) => {
	await seed(page);
	const plain = await picture(page);
	// Two pixels for each of the page's, as the screen has.
	const shown = (await previewCanvas(page).boundingBox())!.width;
	expect(plain).toMatch(new RegExp(`^${shown * 2}:`));

	await seed(page, { kaleidoscope: { enabled: true } });
	expect(await picture(page)).toBe(plain);
	await page.getByTestId('nav-composition').click();
	await expect.poll(() => picture(page)).not.toBe(plain);
	await page.getByTestId('nav-editor').click();
	// Back to full sharpness, not that of the kaleidoscope.
	await expect.poll(() => picture(page)).toBe(plain);
});

test('a PNG has the size written above the button', async ({ page }) => {
	await seed(page);
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('export-summary')).toHaveText('PNG 1080 × 1080 px · SVG');
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export PNG' }).click();
	const png = await readFile(await (await download).path());
	// Width and height, from the PNG header.
	expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080]);
});

test('a recording cannot be interrupted by changing section', async ({ page }) => {
	await seed(page, { animation: { ...WITH_WAVE, durationSec: 2 } });
	await page.getByTestId('nav-animate').click();
	const download = page.waitForEvent('download');
	await page.getByTestId('export-video').click();
	await expect(page.getByRole('progressbar')).toBeVisible();
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('toast').filter({ hasText: 'Recording the video' })).toBeVisible();
	await expect(page).toHaveURL(/animate/);

	await download;
	await expect(page.getByRole('progressbar')).toBeHidden();
	await page.getByTestId('nav-composition').click();
	await expect(page).toHaveURL(/composition/);
});
