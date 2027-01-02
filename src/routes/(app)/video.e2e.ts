import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { readVideo } from '../../lib/export/fixtures/read-video';
import { wavBytes } from '../../lib/state/fixtures/wav';

// Retina: the video must not follow the pixels of the screen.
test.use({ deviceScaleFactor: 2 });

const COMPOSITION = {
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
				name: 'Petali',
				color: '#000000',
				curveId: 'builtin-1',
				arrivalCurveId: 'builtin-0',
				morphT: 0,
				ringHeight: 0.3
			}
		]
	}
};

/** A parameter that goes from one value to another along the whole timeline. */
const moving = (paramId: string, from: number, to: number) => ({
	tracks: {
		[paramId]: {
			paramId,
			enabled: true,
			keyframes: [
				[0, from],
				[1, to]
			].map(([time, value]) => ({
				id: `k${time}`,
				time,
				value,
				interp: 'linear',
				handleOut: { dx: 0.33, dy: 0 },
				handleIn: { dx: -0.33, dy: 0 }
			}))
		}
	}
});
const MORPH = moving('ring.r1.morphT', 0, 1);

const tela = (data: object) => ({ $version: 2, data });
const STORY = tela({ destination: 'screen', screenFormat: 'story' });
const SQUARE = tela({ destination: 'screen', screenFormat: 'post-square' });

let errors: string[] = [];
let downloads = 0;
test.beforeEach(({ page }) => {
	errors = [];
	downloads = 0;
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('download', () => downloads++);
});
test.afterEach(() => expect(errors).toEqual([]));

/** Animazione from this saved data, with a ring that morphs. */
async function open(page: Page, stores: Record<string, unknown>) {
	await page.goto('/editor');
	await page.evaluate(
		(entries) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
		},
		Object.entries({ composition: COMPOSITION, 'bettona-keyframes': MORPH, ...stores })
	);
	await page.reload();
	await page.getByTestId('nav-animate').click();
	await expect(button(page)).toBeEnabled();
}

const button = (page: Page) => page.getByTestId('export-video');
const cancel = (page: Page) => page.getByTestId('export-video-cancel');
const play = (page: Page) => page.getByTestId('timeline-play');
const time = (page: Page) => page.getByLabel('Tempo corrente (digita per saltare)');

/** Skips the test where this browser does not record the format. */
async function choose(page: Page, format: 'mp4' | 'webm') {
	const menu = page.getByTestId('export-video-format');
	if ((await menu.count()) === 0) {
		// A single format, so no menu: it is WebM, which every Chromium records.
		test.skip(format !== 'webm', `no ${format} here`);
		return;
	}
	const offered = await menu
		.locator('option')
		.evaluateAll((all) => all.map((option) => (option as HTMLOptionElement).value));
	test.skip(!offered.includes(format), `no ${format} here`);
	await menu.selectOption(format);
}

const WIDTH = 54;
/** Exports, and reads the file as a player would, at the middle of `frames` frames. */
async function exported(page: Page, { fps = 30, frames = 0 } = {}) {
	const downloading = page.waitForEvent('download');
	await button(page).click();
	const download = await downloading;
	const name = download.suggestedFilename();
	const bytes = await readFile(await download.path());
	const video = await page.evaluate(readVideo, {
		src: `data:video/${name.split('.')[1]};base64,${bytes.toString('base64')}`,
		times: Array.from({ length: frames }, (_, n) => (n + 0.5) / fps),
		sampleWidth: WIDTH
	});
	return { name, ...video };
}

/** What the canvas on the page shows, reduced as the frames are. */
const onScreen = (page: Page) =>
	page
		.getByTestId('app-canvas')
		.locator('canvas')
		.evaluate((canvas: HTMLCanvasElement, width) => {
			const small = document.createElement('canvas');
			small.width = width;
			small.height = Math.round((width * canvas.height) / canvas.width);
			const ctx = small.getContext('2d')!;
			ctx.imageSmoothingQuality = 'high';
			ctx.drawImage(canvas, 0, 0, small.width, small.height);
			return Array.from(ctx.getImageData(0, 0, small.width, small.height).data);
		}, WIDTH);

/** Mean difference of two pictures, from 0 to 255. */
const difference = (a: number[], b: number[]) =>
	a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

for (const format of ['mp4', 'webm'] as const) {
	test(`the video is the whole animation, at the size of the tela (${format})`, async ({
		page
	}) => {
		await open(page, { 'canvas-format': STORY, 'bettona-animation': { durationSec: 2, fps: 30 } });
		await choose(page, format);
		await expect(page.getByTestId('export-video-summary')).toHaveText(
			'2,0 s · 30 fps · 1080 × 1920 px'
		);
		const atRest = await onScreen(page);
		await time(page).fill('0:01:06');
		await time(page).press('Enter');
		await expect.poll(async () => difference(await onScreen(page), atRest)).toBeGreaterThan(3);
		const there = await time(page).inputValue();

		const video = await exported(page, { frames: 60 });
		expect(video.name).toBe(`marchio-singolo-1080x1920.${format}`);
		expect([video.width, video.height]).toEqual([1080, 1920]);
		expect(Math.abs(video.duration - 2)).toBeLessThan(0.1);
		expect(video.sound).toBeNull();
		const { frames } = video;
		// 1.0, and 1.5 two frames later: what is left is the two reductions.
		expect(difference(frames[0], atRest)).toBeLessThan(1.4);
		const changes = frames.filter((f, n) => n === 0 || difference(f, frames[n - 1]) > 0.005);
		expect(changes.length).toBeGreaterThanOrEqual(50);

		await expect(button(page)).toBeFocused();
		await expect(time(page)).toHaveValue(there);
		await expect(play(page)).toHaveAttribute('aria-pressed', 'false');
	});
}

test('with the return trip the video goes and comes back', async ({ page }) => {
	await open(page, {
		'canvas-format': SQUARE,
		'bettona-animation': { durationSec: 1, fps: 30, alternate: true }
	});
	const { duration, frames } = await exported(page, { frames: 59 });
	expect(Math.abs(duration - 2)).toBeLessThan(0.1);
	const [first, half, last] = [frames[0], frames[29], frames[58]];
	expect(difference(first, last)).toBeLessThan(difference(first, half) / 4);
});

test('the kaleidoscope has the background up to the corners', async ({ page }) => {
	await open(page, {
		'canvas-format': STORY,
		'bettona-layout': { $version: 3, data: { mode: 'kaleidoscope' } },
		'composition-background': { $version: 1, data: { color: '#ff0000' } },
		'bettona-animation': { durationSec: 1, fps: 30 },
		'bettona-keyframes': moving('kaleidoscope.globalRotation', 0, 90)
	});
	const { width, height, frames } = await exported(page, { frames: 1 });
	expect([width, height]).toEqual([1080, 1920]);
	const [red, green, blue] = frames[0];
	expect(red).toBeGreaterThan(220);
	expect(Math.max(green, blue)).toBeLessThan(40);
});

test('a sheet has its proportions, without DPI', async ({ page }) => {
	await open(page, {
		'canvas-format': tela({ destination: 'print', printFormat: 'a5', dpi: 600 }),
		'bettona-animation': { durationSec: 1, fps: 30 }
	});
	const { name, width, height } = await exported(page);
	expect([width, height]).toEqual([1354, 1920]);
	expect(name).toMatch(/^marchio-singolo-1354x1920\./);
});

test('the song is in the video, which lasts as the timeline', async ({ page }) => {
	await open(page, {
		'canvas-format': SQUARE,
		'bettona-animation': { durationSec: 2, fps: 30, layers: { audioBars: true } }
	});
	await expect(page.getByTestId('export-video-audio')).toHaveText('Senza audio.');
	await page.getByTestId('audio-source-file').click();
	await page.locator('#audio-file-input').setInputFiles({
		name: 'brano.wav',
		mimeType: 'audio/wav',
		buffer: Buffer.from(wavBytes(1))
	});
	await expect(page.getByTestId('export-video-audio')).toHaveText("Con l'audio di «brano.wav».");

	const { duration, sound } = await exported(page);
	expect(Math.abs(duration - 2)).toBeLessThan(0.1);
	expect(sound!.peak).toBeGreaterThan(0.1);
});

test('nothing but Interrompi stops a recording, and then nothing is saved', async ({ page }) => {
	await open(page, { 'canvas-format': SQUARE, 'bettona-animation': { durationSec: 20 } });
	const { x, y, width, height } = (await play(page).boundingBox())!;
	await button(page).click();
	await expect(cancel(page)).toBeFocused();
	await expect(page.getByText(/^Registro il video… [1-9]/)).toBeVisible();

	await page.mouse.click(x + width / 2, y + height / 2);
	await page.keyboard.press('Space');
	const progress = page.getByRole('progressbar');
	const before = Number(await progress.getAttribute('aria-valuenow'));
	await expect
		.poll(async () => Number(await progress.getAttribute('aria-valuenow')))
		.toBeGreaterThan(before);

	await cancel(page).click();
	await expect(progress).toBeHidden();
	await expect(button(page)).toBeFocused();
	await play(page).click();
	await expect(play(page)).toHaveAttribute('aria-pressed', 'true');
	expect(downloads).toBe(0);
});

test('the format chosen is still there after a reload', async ({ page }) => {
	await open(page, { 'bettona-animation': { durationSec: 1 } });
	await choose(page, 'mp4');
	await choose(page, 'webm');
	await page.waitForTimeout(500); // saved a moment later
	await page.reload();
	await expect(page.getByTestId('export-video-format')).toHaveValue('webm');
});
