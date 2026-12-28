import { expect, test, type Page } from '@playwright/test';

type Stores = Record<string, unknown>;

/** One ring that does not morph: only what a test animates can change the picture. */
const ONE_RING = {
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
				curveId: 'builtin-10',
				arrivalCurveId: null,
				morphT: 0,
				ringHeight: 0.12
			}
		]
	}
};
const KALEIDOSCOPE = { $version: 3, data: { mode: 'kaleidoscope' } };
const ROTATION = 'kaleidoscope.globalRotation';

/** The global rotation from 0 to `to` degrees, in the timeline. */
const rotating = (to: number) => ({
	tracks: {
		[ROTATION]: {
			paramId: ROTATION,
			enabled: true,
			keyframes: [
				[0, 0],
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

let errors: string[] = [];
test.beforeEach(({ page }) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Animazione from this saved data, with the ring above. */
async function open(page: Page, stores: Stores = {}, locale = 'it') {
	await page.goto('/paths');
	await page.evaluate(
		([language, entries]) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', language);
			for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
		},
		[locale, Object.entries({ composition: ONE_RING, ...stores })] as const
	);
	await page.reload();
	await page.getByTestId('nav-animate').click();
	await expect(play(page)).toBeVisible();
}

const play = (page: Page) => page.getByTestId('timeline-play');
const stop = (page: Page) => page.getByRole('button', { name: 'Stop', exact: true });
const loop = (page: Page) => page.getByTestId('timeline-loop');
const alternate = (page: Page) => page.getByTestId('timeline-alternate');
const value = (page: Page) => page.getByTestId('timeline-value-input');
const diamonds = (page: Page) =>
	page.getByTestId(`track-${ROTATION}`).getByRole('button', { name: 'Keyframe', exact: true });
const running = (page: Page, is: boolean) =>
	expect(play(page)).toHaveAttribute('aria-pressed', String(is));

async function goTo(page: Page, timecode: string) {
	const time = page.getByLabel('Tempo corrente (digita per saltare)');
	await time.fill(timecode);
	await time.press('Enter');
}

/** An undo step closes when nothing changes for a while. */
const stepCloses = (page: Page) => page.waitForTimeout(800);

async function animateRotation(page: Page) {
	await page.getByTestId('timeline-animate').click();
	await page.getByTestId('timeline-group-kaleidoscope').click();
	await page.getByTestId(`timeline-param-${ROTATION}`).click();
}

const picture = (page: Page) =>
	page
		.getByTestId('app-canvas')
		.locator('canvas')
		.first()
		.evaluate((c: HTMLCanvasElement) => c.toDataURL());
const expectMoves = async (page: Page) => {
	const before = await picture(page);
	await expect.poll(async () => (await picture(page)) !== before).toBe(true);
};
const expectStill = async (page: Page) => {
	await page.waitForTimeout(150); // the frame being drawn when something changed
	const before = await picture(page);
	await page.waitForTimeout(400);
	expect((await picture(page)) === before).toBe(true);
};

test('a parameter is animated from the timeline, and undone step by step', async ({ page }) => {
	await open(page, { 'bettona-layout': KALEIDOSCOPE });
	await expect(loop(page)).toBeChecked();
	await expect(page.getByTestId('timeline-empty')).toContainText('Niente da animare.');

	await animateRotation(page);
	await expect(diamonds(page)).toHaveCount(1);
	await expect(value(page)).toHaveValue('0');
	await stepCloses(page);

	await goTo(page, '0:03:00');
	await page.getByRole('button', { name: 'Aggiungi keyframe' }).click();
	await expect(diamonds(page)).toHaveCount(2);
	await stepCloses(page);
	await value(page).fill('180');
	await value(page).press('Enter');

	await play(page).click();
	await running(page, true);
	await expectMoves(page);
	await stop(page).click();

	const undo = page.getByTestId('history-undo');
	await undo.click();
	await expect(diamonds(page)).toHaveCount(2);
	await undo.click();
	await expect(diamonds(page)).toHaveCount(1);
	await undo.click();
	await expect(page.getByTestId('timeline-empty')).toBeVisible();
	await expect(undo).toBeDisabled();
});

test('an animated parameter changed in Composizione keeps the change', async ({ page }) => {
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': rotating(180),
		'bettona-animation': { durationSec: 1, loop: false }
	});
	await play(page).click();
	await play(page).click();
	await goTo(page, '0:00:12'); // 40 % of a second, at 30 frames

	const slider = page.getByRole('slider', { name: 'Rotazione globale', exact: true });
	await page.getByTestId('nav-composition').click();
	await expect(page.getByText('animato', { exact: true })).toHaveCount(1);
	await expect(slider).toHaveValue('72');
	await slider.fill('300');

	await page.getByTestId('nav-animate').click();
	await expect(diamonds(page)).toHaveCount(3);
	await diamonds(page).nth(1).click();
	await expect(value(page)).toHaveValue('300');
	await expect(page.getByTestId('kf-time')).toHaveText('0.4s');

	await stop(page).click();
	await play(page).click();
	await expect(play(page)).toHaveText('Riproduci', { timeout: 3000 });
	await goTo(page, '0:00:12');
	await page.getByTestId('nav-composition').click();
	await expect(slider).toHaveValue('300');
});

test('a parameter with a stopwatch in the sidebar leaves the timeline, and Annulla brings it back', async ({
	page
}) => {
	await open(page);
	await page.getByTestId('layer-toggle-audioBars').check();
	const stopwatch = page.getByRole('button', { name: 'Anima Onda audio · Intensità' });
	await stopwatch.click();
	const track = page.getByTestId('track-audioBars.waveAmplitudeGain');
	const keyframe = track.getByRole('button', { name: 'Keyframe', exact: true });
	await expect(keyframe).toHaveCount(1);
	await stepCloses(page);

	await page.getByTestId('track-remove-audioBars.waveAmplitudeGain').click();
	await expect(track).toHaveCount(0);
	await expect(stopwatch).toHaveAttribute('aria-pressed', 'false');
	await page.getByTestId('toast-action').click();
	await expect(keyframe).toHaveCount(1);
	await expect(stopwatch).toHaveAttribute('aria-pressed', 'true');
});

test('Play with nothing that moves says what to do, until something does', async ({ page }) => {
	await open(page);
	const notice = page.getByTestId('timeline-notice');
	await play(page).click();
	await expect(notice).toContainText('Niente da animare. Accendi un effetto');
	await expect(page.getByTestId('timeline-empty')).toHaveText('Nessun parametro animato.');
	await running(page, false);
	await expectStill(page);

	await page.getByTestId('layer-toggle-audioBars').check();
	await expect(notice).toHaveText('');
	await running(page, false);
	await play(page).click();
	await running(page, true);
	await expectMoves(page);
	await expect(page.getByTestId('timeline-elapsed')).toContainText('Trascorso');
});

test('Loop and Andata-ritorno decide how the timeline ends, also after a reload', async ({
	page
}) => {
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': rotating(20),
		'bettona-animation': { durationSec: 1, loop: true }
	});
	const first = await picture(page);
	await play(page).click();
	await page.waitForTimeout(2300);
	await running(page, true);
	await expectMoves(page);

	// Turned off while it plays: this turn finishes.
	await loop(page).uncheck();
	await expect(play(page)).toHaveText('Riproduci', { timeout: 3000 });
	await expect(page.getByLabel('Tempo corrente (digita per saltare)')).toHaveValue('0:01:00');
	expect((await picture(page)) === first).toBe(false);

	// The way back ends where it started.
	await stop(page).click();
	await alternate(page).check();
	await play(page).click();
	await page.waitForTimeout(1300);
	await running(page, true);
	await expect(play(page)).toHaveText('Riproduci', { timeout: 3000 });
	await expect.poll(async () => (await picture(page)) === first).toBe(true);

	await page.reload();
	await expect(loop(page)).not.toBeChecked();
	await expect(alternate(page)).toBeChecked();
	await expect(page.getByTestId('timeline-duration')).toHaveValue('1');
});

test('a project saved before Loop had a control plays once', async ({ page }) => {
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': rotating(20),
		'bettona-animation': { durationSec: 1 }
	});
	await expect(loop(page)).not.toBeChecked();
	await play(page).click();
	await expectMoves(page);
	await expect(play(page)).toHaveText('Riproduci', { timeout: 3000 });
});

for (const locale of ['it', 'en']) {
	for (const width of [1280, 1024]) {
		test(`the timeline does not widen the page (${locale}, ${width} px)`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await open(
				page,
				{
					'bettona-layout': KALEIDOSCOPE,
					'bettona-keyframes': rotating(20),
					'bettona-animation': { durationSec: 90, layers: { audioBars: true } }
				},
				locale
			);
			await expect(page.getByTestId('timeline-elapsed')).toBeVisible();
			// At the ends, under the trim handles.
			await diamonds(page).last().click();
			await expect(value(page)).toHaveValue('20');
			await diamonds(page).first().click();
			await expect(value(page)).toHaveValue('0');
			const zoomIn = page.getByRole('button', { name: /^Zoom (avanti|in)$/ });
			for (let i = 0; i < 3; i++) await zoomIn.click();
			await expect(page.getByTestId('timeline-zoom')).toHaveText('338%');
			const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
			const withTimeline = await pageWidth();
			// The canvas has a width of its own, which a small window does not hold.
			await page.getByTestId('nav-composition').click();
			await expect(page.getByTestId('timeline-panel')).toHaveCount(0);
			expect(withTimeline).toBe(Math.max(width, await pageWidth()));
		});
	}
}

test('from the keyboard: a parameter enters the timeline, takes a value, and leaves', async ({
	page
}) => {
	await open(page, { 'bettona-layout': KALEIDOSCOPE });
	const focusIsSomewhere = async () =>
		expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
	const menu = page.getByTestId('timeline-animate');
	await play(page).focus();
	while (!(await menu.evaluate((el) => el === document.activeElement))) {
		await page.keyboard.press('Tab');
	}
	await page.keyboard.press('Space');
	// Morph has no arrival shape: the first group that can be entered is Caleidoscopio.
	await expect(page.getByTestId('timeline-group-kaleidoscope')).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByTestId(`timeline-param-${ROTATION}`)).toBeFocused();
	await page.keyboard.press('Space');
	await expect(diamonds(page)).toHaveCount(1);
	await expect(menu).toBeFocused();
	await focusIsSomewhere();

	await value(page).focus();
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.type('90');
	await page.keyboard.press('Enter');
	await expect(value(page)).toHaveValue('90');
	await focusIsSomewhere();

	await page.getByRole('button', { name: 'Aggiungi keyframe' }).focus();
	await page.keyboard.press('Tab');
	await expect(page.getByTestId(`track-remove-${ROTATION}`)).toBeFocused();
	await page.keyboard.press('Space');
	await expect(page.getByTestId('timeline-empty')).toBeVisible();
	await expect(menu).toBeFocused();
	await running(page, false);

	await page.getByTestId('toast-action').click();
	await expect(diamonds(page)).toHaveCount(1);
});
