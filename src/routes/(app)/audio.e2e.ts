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
	await page.goto('/editor');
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
	// The microphone of the tests beeps twice a second, and the mark rests in between: looking
	// once a second, as `poll` ends up doing, can find it at rest every time.
	await expect.poll(() => picture(page), { intervals: [130] }).not.toBe(before);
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

test('Loop, the return trip and the playhead leave the song alone, a new duration starts it over', async ({
	page
}) => {
	await open(page, { audioBars: true });
	await chooseSong(page, 8);
	await play(page).click();
	await expect.poll(async () => (await song(page)).time).toBeGreaterThan(0.8);

	let { time } = await song(page);
	const goesOn = async () => {
		const now = await song(page);
		expect(now.paused).toBe(false);
		expect(now.time).toBeGreaterThanOrEqual(time);
		time = now.time;
	};
	await page.getByTestId('timeline-loop').check();
	await goesOn();
	await page.getByTestId('timeline-alternate').check();
	await goesOn();
	const position = page.getByLabel('Tempo corrente (digita per saltare)');
	await position.fill('0:59:00');
	await position.press('Enter');
	await goesOn();
	await page.getByTestId('timeline-loop').uncheck();
	await page.waitForTimeout(300);
	await goesOn();
	await expectMarkMoves(page);

	await page.getByTestId('timeline-duration').fill('5');
	await page.getByTestId('timeline-duration').press('Enter');
	await expect.poll(async () => (await song(page)).time).toBeLessThan(time);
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
	// It starts over twice a second, so its time goes on changing, but not always up: read at
	// the very end, there is no later one.
	await expect.poll(async () => (await song(page)).paused).toBe(false);
	const { time } = await song(page);
	await expect.poll(async () => (await song(page)).time).not.toBe(time);
});

test('a song is loaded, searched and removed from the keyboard', async ({ page }) => {
	await open(page);
	await source(page, 'file').click();
	const zone = page.getByRole('button', { name: /^Trascina qui un file audio/ });
	page.on('filechooser', () => {}); // or the second one would be the system's own
	await page.keyboard.press('Tab');
	await expect(zone).toBeFocused();
	const chooser = page.waitForEvent('filechooser');
	await page.keyboard.press('Enter');
	const song = { name: 'brano.wav', mimeType: 'audio/wav', buffer: Buffer.from(wavBytes(30)) };
	await (await chooser).setFiles(song);
	const replace = page.getByRole('button', { name: 'Sostituisci' });
	await expect(replace).toBeFocused();

	const again = page.waitForEvent('filechooser');
	await page.keyboard.press('Enter');
	await (await again).setFiles({ ...song, name: 'altro.wav' });
	await expect(page.getByTestId('audio-song')).toContainText('altro.wav');
	await expect(replace).toBeFocused();

	await page.getByTestId('audio-advanced-toggle').click();
	const position = page.getByRole('slider', { name: 'Posizione nella canzone' });
	await expect(position).toHaveAttribute('aria-valuetext', '0:00');
	await position.focus();
	await page.keyboard.press('Shift+ArrowRight');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('ArrowRight');
	await expect(position).toHaveAttribute('aria-valuetext', '0:12');
	await page.keyboard.press('Home');
	await expect(position).toHaveAttribute('aria-valuetext', '0:00');

	await page.getByRole('button', { name: 'Rimuovi', exact: true }).focus();
	await page.keyboard.press('Enter');
	await expect(zone).toBeFocused();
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
