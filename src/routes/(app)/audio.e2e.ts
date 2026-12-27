import { expect, test, type Page } from '@playwright/test';
import { wavBytes } from '../../lib/state/fixtures/wav';

// The full Chromium, with a microphone that beeps: the default headless shell has no
// microphone permission to give or refuse. Without the permission it refuses at once.
test.use({
	channel: 'chromium',
	launchOptions: { args: ['--use-fake-device-for-media-stream'] }
});

/** The mark of a new project in Animazione, in Italian, with these effects on. */
async function open(page: Page, layers: Record<string, boolean> = {}) {
	// The song's element is not in the page: keep the ones the app makes.
	await page.addInitScript(() => {
		const Original = window.Audio;
		const made: HTMLAudioElement[] = [];
		Object.assign(window, { __audio: made });
		window.Audio = function (...args: []) {
			const element = new Original(...args);
			made.push(element);
			return element;
		} as unknown as typeof Audio;
	});
	await page.goto('/paths');
	await page.evaluate(
		(animation) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem('bettona-animation', animation);
		},
		JSON.stringify({ durationSec: 60, layers })
	);
	await page.reload();
	await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('nav-animate').click();
	await expect(source(page, 'demo')).toBeVisible();
}

const source = (page: Page, name: 'demo' | 'mic' | 'file') =>
	page.getByTestId(`audio-source-${name}`);
const play = (page: Page) => page.getByTestId('timeline-play');
const stop = (page: Page) => page.getByRole('button', { name: 'Stop', exact: true });

async function chooseSong(page: Page, seconds: number) {
	await source(page, 'file').click();
	await page.locator('#audio-file-input').setInputFiles({
		name: 'brano.wav',
		mimeType: 'audio/wav',
		buffer: Buffer.from(wavBytes(seconds))
	});
	await expect(page.getByTestId('audio-song')).toContainText('brano.wav');
}

const song = (page: Page) =>
	page.evaluate(() => {
		const [element] = (window as unknown as { __audio: HTMLAudioElement[] }).__audio;
		return { paused: element.paused, time: element.currentTime };
	});

async function expectSongRuns(page: Page) {
	await expect.poll(async () => (await song(page)).paused).toBe(false);
	const { time } = await song(page);
	await expect.poll(async () => (await song(page)).time).toBeGreaterThan(time);
}

const expectSongSilent = (page: Page) =>
	expect.poll(async () => (await song(page)).paused).toBe(true);

const picture = (page: Page) =>
	page
		.getByTestId('app-canvas')
		.locator('canvas')
		.first()
		.evaluate((c: HTMLCanvasElement) => c.toDataURL());

async function expectMarkMoves(page: Page) {
	const before = await picture(page);
	await expect.poll(() => picture(page)).not.toBe(before);
}

async function expectMarkStill(page: Page) {
	const before = await picture(page);
	await page.waitForTimeout(300);
	expect(await picture(page)).toBe(before);
}

test('the timeline plays song and mark together', async ({ page }) => {
	await open(page, { audioBars: true });
	await chooseSong(page, 3);

	await play(page).click();
	await expectSongRuns(page);
	await expectMarkMoves(page);

	await page.keyboard.press('Space');
	await expectSongSilent(page);
	await expectMarkStill(page);

	await play(page).click();
	await expectSongRuns(page);
	await page.getByTestId('nav-editor').click();
	await expectSongSilent(page);

	await page.getByTestId('nav-animate').click();
	await stop(page).click();
	expect((await song(page)).time).toBe(0);
	await play(page).click();
	await expectSongRuns(page);
});

test('the song survives Stop and a change of source', async ({ page }) => {
	await open(page, { audioBars: true });
	await chooseSong(page, 3);
	await play(page).click();
	await expectSongRuns(page);
	await stop(page).click();
	await source(page, 'demo').click();
	await source(page, 'file').click();
	await expect(source(page, 'file')).toHaveAttribute('aria-pressed', 'true');
	await play(page).click();
	await expectSongRuns(page);
	await expectMarkMoves(page);
});

test('when the song ends everything stops, unless it repeats', async ({ page }) => {
	await open(page, { audioZones: true });
	await chooseSong(page, 0.5);
	await play(page).click();
	await expect(play(page)).toHaveText('Pausa');
	await expect(play(page)).toHaveText('Riproduci');
	expect(await song(page)).toEqual({ paused: true, time: 0 });

	await page.getByTestId('audio-advanced-toggle').click();
	await page.getByLabel('Ripeti').check();
	await play(page).click();
	await page.waitForTimeout(1500);
	await expect(play(page)).toHaveText('Pausa');
	await expectSongRuns(page);
});

test('a refused microphone says so', async ({ page }) => {
	await open(page);
	await source(page, 'mic').click();
	await expect(page.getByTestId('audio-source-problem')).toContainText(
		'Il browser blocca il microfono'
	);
	await expect(source(page, 'demo')).toHaveAttribute('aria-pressed', 'true');
});

test('after a reload File asks for the same song', async ({ page }) => {
	await open(page);
	await chooseSong(page, 1);
	await page.reload();
	await expect(source(page, 'file')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText('Scegli di nuovo «brano.wav»')).toBeVisible();
	await chooseSong(page, 1);
	await play(page).click();
	await expectSongRuns(page);
});

test.describe('with the permission', () => {
	test.use({ permissions: ['microphone'] });

	test('the microphone survives Stop', async ({ page }) => {
		await open(page, { audioBars: true });
		await source(page, 'mic').click();
		await expect(source(page, 'mic')).toHaveAttribute('aria-pressed', 'true');
		await play(page).click();
		await expectMarkMoves(page);
		await stop(page).click();
		await play(page).click();
		await expectMarkMoves(page);
	});

	test('after a reload the microphone asks to be turned on again', async ({ page }) => {
		await open(page);
		await source(page, 'mic').click();
		await expect(page.getByTestId('audio-source-level')).toBeVisible();
		await page.reload();
		await expect(source(page, 'mic')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByText('Il microfono va riattivato.')).toBeVisible();
		await page.getByRole('button', { name: 'Riattiva il microfono' }).click();
		await expect(page.getByTestId('audio-source-level')).toBeVisible();
		await expect(page.getByText('Il microfono va riattivato.')).toBeHidden();
	});
});
