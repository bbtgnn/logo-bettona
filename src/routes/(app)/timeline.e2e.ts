import { expect, test, type Locator, type Page } from '@playwright/test';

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

/** The global rotation in the timeline, with these keyframes: time from 0 to 1, and degrees. */
const rotation = (...keyframes: [time: number, value: number][]) => ({
	tracks: {
		[ROTATION]: {
			paramId: ROTATION,
			enabled: true,
			keyframes: keyframes.map(([time, value]) => ({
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
/** From 0 to `to` degrees. */
const rotating = (to: number) => rotation([0, 0], [1, to]);

let errors: string[] = [];
test.beforeEach(({ page }) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Animazione from this saved data, with the ring above. */
async function open(page: Page, stores: Stores = {}, locale = 'it') {
	await page.goto('/editor');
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
	page.getByTestId(`track-${ROTATION}`).getByRole('button', { name: /^Keyframe a/ });
const running = (page: Page, is: boolean) =>
	expect(play(page)).toHaveAttribute('aria-pressed', String(is));

async function goTo(page: Page, timecode: string) {
	const time = page.getByLabel('Tempo corrente (digita per saltare)');
	await time.fill(timecode);
	await time.press('Enter');
}

/** Where the centre of something is along the lane of the rotation, in percent. */
async function percentIn(page: Page, item: Locator): Promise<number> {
	const lane = (await page.getByTestId(`track-${ROTATION}`).boundingBox())!;
	const box = (await item.boundingBox())!;
	return ((box.x + box.width / 2 - lane.x) / lane.width) * 100;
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

	const slider = page.getByRole('spinbutton', { name: 'Rotazione globale', exact: true });
	await page.getByTestId('nav-composition').click();
	await expect(page.getByText('animato', { exact: true })).toHaveCount(1);
	await expect(slider).toHaveValue('72');
	await slider.fill('300');
	await slider.press('Enter');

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
	const keyframe = track.getByRole('button', { name: /^Keyframe a/ });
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

test('from the keyboard: keyframes are chosen, moved and deleted', async ({ page }) => {
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': rotation([0, 0], [0.5, 90], [1, 180])
	});
	const undo = page.getByTestId('history-undo');
	const at = (time: number) => page.getByTestId(`kf-k${time}`);
	await page.getByTestId(`track-remove-${ROTATION}`).focus();
	await page.keyboard.press('Tab');
	await expect(at(0)).toBeFocused();
	await page.keyboard.press('Space');
	await expect(at(0)).toHaveAttribute('aria-pressed', 'true');
	await expect(value(page)).toHaveValue('0');
	await running(page, false);

	// The end of the road: no step.
	await page.keyboard.press('ArrowLeft');
	await stepCloses(page);
	await expect(at(0)).toBeFocused();
	await expect(undo).toBeDisabled();

	await page.keyboard.press('Tab');
	await expect(at(0.5)).toBeFocused();
	await page.keyboard.press('Shift+ArrowRight');
	await expect(at(0.5)).toHaveAttribute('aria-pressed', 'true');
	await expect(at(0.5)).toHaveAttribute('style', /left: 6[01]\./);
	await stepCloses(page);
	await page.keyboard.press('ControlOrMeta+z');
	await expect(at(0.5)).toHaveAttribute('style', /left: 50%/);

	// Another is chosen: Delete is for the one in use.
	await at(1).click();
	await at(0.5).focus();
	await page.keyboard.press('Delete');
	await expect(diamonds(page)).toHaveCount(2);
	await expect(at(1)).toBeFocused();
	await expect(at(1)).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Delete');
	await expect(diamonds(page)).toHaveCount(1);
	await expect(page.getByRole('button', { name: /^Aggiungi keyframe/ })).toBeFocused();
});

test('from the keyboard: the playhead goes by frames, without a step of Undo', async ({ page }) => {
	await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': rotating(180) });
	const playhead = page.getByRole('slider', { name: /^Marcatore/ });
	await goTo(page, '0:01:15');
	await expect(playhead).toHaveAttribute('aria-valuetext', '0:01:15');
	await playhead.focus();
	for (const [key, timecode] of [
		['ArrowRight', '0:01:16'],
		['Shift+ArrowRight', '0:01:26'],
		['ArrowLeft', '0:01:25'],
		['Home', '0:00:00'],
		['ArrowLeft', '0:00:00'],
		['End', '0:03:00']
	]) {
		await page.keyboard.press(key);
		await expect(playhead, key).toHaveAttribute('aria-valuetext', timecode);
		await expect(page.getByLabel('Tempo corrente (digita per saltare)')).toHaveValue(timecode);
	}
	await expect(playhead).toBeFocused();
	await stepCloses(page);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('keyframes, trims and playhead stay on their time at any width', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 1200 });
	await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': rotating(180) });
	await goTo(page, '0:01:15');
	const places = async () => {
		const items = ['kf-k0', 'kf-k1', 'playhead'];
		const found = [];
		for (const testid of items) found.push(await percentIn(page, page.getByTestId(testid)));
		const end = (await page.getByTestId(`trim-out-${ROTATION}`).boundingBox())!;
		const lane = (await page.getByTestId(`track-${ROTATION}`).boundingBox())!;
		// The trims are 12 px out of the part they keep.
		found.push(((end.x + end.width / 2 - 12 - lane.x) / lane.width) * 100);
		return found.map((percent) => Math.round(percent));
	};
	const width = async () => (await page.getByTestId(`track-${ROTATION}`).boundingBox())!.width;
	const steps: [string, () => Promise<unknown>][] = [
		['zoom in', () => page.getByRole('button', { name: 'Zoom avanti' }).click()],
		['zoom out', () => page.getByRole('button', { name: 'Zoom indietro' }).click()],
		['1280 px', () => page.setViewportSize({ width: 1280, height: 1200 })],
		['no sidebar', () => page.getByTestId('panel-toggle').click()]
	];
	expect(await places()).toEqual([0, 100, 50, 100]);
	for (const [name, change] of steps) {
		const before = await width();
		await change();
		await expect.poll(async () => Math.abs((await width()) - before), name).toBeGreaterThan(50);
		await expect.poll(places, name).toEqual([0, 100, 50, 100]);
	}
});

for (const width of [1440, 1280]) {
	test(`a point and a handle of the graph go where they are left (${width} px)`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 1200 });
		const saved = rotation([0, 0], [1, 360]);
		saved.tracks[ROTATION].keyframes[0].interp = 'bezier';
		await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': saved });
		await page.getByRole('button', { name: 'Grafico', exact: true }).click();
		for (const [testid, dx, dy] of [
			['graph-handle-k0', 150, -40],
			['graph-pt-k1', -200, 40]
		] as const) {
			const item = page.getByTestId(testid);
			await item.hover();
			const before = (await item.boundingBox())!;
			const x = before.x + before.width / 2 + dx;
			const y = before.y + before.height / 2 + dy;
			await page.mouse.down();
			await page.mouse.move(x, y, { steps: 4 });
			await page.mouse.up();
			const after = (await item.boundingBox())!;
			expect(Math.abs(after.x + after.width / 2 - x), testid).toBeLessThan(1.5);
			expect(Math.abs(after.y + after.height / 2 - y), testid).toBeLessThan(1.5);
		}
	});
}

test('the graph is under the same ruler as the tracks, at any width', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 1200 });
	await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': rotating(360) });
	await goTo(page, '0:03:00');
	await page.getByRole('button', { name: 'Grafico', exact: true }).click();
	const point = page.getByTestId('graph-pt-k1');
	const lastMark = page.getByTestId('timeline-ruler').getByText('3s', { exact: true });
	const centre = async (item: Locator) => {
		const box = (await item.boundingBox())!;
		return box.x + box.width / 2;
	};
	/** How far the playhead and the last mark of the ruler are from the last point. */
	const apart = async () => {
		const x = await centre(point);
		const others = [await centre(page.getByTestId('playhead')), await centre(lastMark)];
		return Math.max(...others.map((other) => Math.abs(other - x)));
	};
	await expect.poll(apart).toBeLessThanOrEqual(1);
	await page.getByRole('button', { name: 'Zoom avanti' }).click();
	await expect(page.getByTestId('timeline-zoom')).toHaveText('150%');
	await expect.poll(apart).toBeLessThanOrEqual(1);
	// A drawing with a width of its own must not hold the page open.
	await page.getByRole('button', { name: 'Zoom indietro' }).click();
	await page.setViewportSize({ width: 1280, height: 1200 });
	await expect.poll(apart).toBeLessThanOrEqual(1);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280);
	const graph = (await page.getByTestId(`graph-${ROTATION}`).boundingBox())!;
	const ruler = (await page.getByTestId('timeline-ruler').boundingBox())!;
	expect(Math.abs(graph.width - ruler.width)).toBeLessThanOrEqual(1);
	expect(Math.abs(graph.x - ruler.x)).toBeLessThanOrEqual(1);
});

test('Canc deletes the chosen keyframe, and Annulla brings it back', async ({ page }) => {
	await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': rotating(180) });
	for (const [view, keyframe, key] of [
		['Tracce', 'kf-k1', 'Delete'],
		['Grafico', 'graph-pt-k1', 'Backspace']
	]) {
		await page.getByRole('button', { name: view, exact: true }).click();
		await page.getByTestId(keyframe).click();
		await expect(value(page)).toHaveValue('180');
		await page.keyboard.press(key);
		await expect(page.getByTestId(keyframe)).toHaveCount(0);
		await expect(page.getByTestId('toast').last()).toContainText(
			'Keyframe eliminato: Rotazione globale'
		);
		await page.getByTestId('toast-action').last().click();
		await expect(page.getByTestId(keyframe)).toBeVisible();
	}
});

const canvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas').first();
const boxOf = async (item: Locator) => (await item.boundingBox())!;

/** Animazione with the Bettona mark: four rings, each with its track. */
async function openBettona(page: Page) {
	await page.goto('/editor');
	await page.evaluate(() => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
	});
	await page.reload();
	await page.getByTestId('empty-mark-bettona').click();
	await expect(page.getByTestId('toast')).toContainText('Marchio Bettona caricato');
	await page.getByTestId('nav-animate').click();
	await expect(play(page)).toBeVisible();
}
const tracks = (page: Page) =>
	page.getByTestId('timeline-tracks').locator('[data-testid^="track-ring"]');
const inspector = (page: Page) => page.getByTestId('timeline-inspector');
async function chooseKeyframe(page: Page) {
	await page.locator('[data-testid^="kf-"]').first().click();
	await expect(inspector(page)).toBeVisible();
}

for (const [width, height, side] of [
	[1280, 720, 260],
	[1440, 900, 440],
	[1920, 1080, 600]
]) {
	test(`mark and timeline are in sight together (${width} × ${height})`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await openBettona(page);
		await chooseKeyframe(page);
		const scroll = await page.evaluate(() => {
			const { scrollWidth, scrollHeight } = document.documentElement;
			return [scrollWidth, scrollHeight];
		});
		expect(scroll).toEqual([width, height]);
		const mark = await boxOf(canvas(page));
		const header = await boxOf(page.locator('header'));
		const timeline = await boxOf(page.getByTestId('timeline-panel'));
		expect(mark.width).toBeGreaterThanOrEqual(side);
		expect(Math.abs(mark.width - mark.height)).toBeLessThanOrEqual(1);
		expect(mark.y).toBeGreaterThan(header.y + header.height);
		expect(mark.y + mark.height).toBeLessThan(timeline.y);
		await expect(tracks(page)).toHaveCount(4);
		await expect(tracks(page).last()).toBeInViewport({ ratio: 1 });
		await expect(inspector(page)).toBeInViewport({ ratio: 1 });
	});
}

test('the preview does not change size while working', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await openBettona(page);
	const { width } = await boxOf(canvas(page));
	const same = async (after: string) =>
		expect((await boxOf(canvas(page))).width, after).toBe(width);
	await chooseKeyframe(page);
	await same('a keyframe chosen');
	await page.getByRole('button', { name: 'Zoom avanti' }).click();
	await same('the zoom');
	await page.getByRole('button', { name: 'Grafico', exact: true }).click();
	await same('the graph');
	await page.getByRole('button', { name: 'Tracce', exact: true }).click();
	await page.getByRole('button', { name: 'Anima Onda audio · Intensità' }).click();
	await expect(
		page.getByTestId('timeline-tracks').locator('[data-testid^="track-remove-"]')
	).toHaveCount(5);
	await same('one more track');
});

/** Animazione with a track, from 0 to 1, for the first `count` parameters of the kaleidoscope. */
async function openTracks(page: Page, count: number) {
	await page.setViewportSize({ width: 1280, height: 720 });
	const names = [
		'globalRotation',
		'tileRotation',
		'carpetRotation',
		'scale',
		'offsetDistance',
		'tileSize',
		'sectors',
		'repeat'
	];
	const track = rotation([0, 0], [1, 1]).tracks[ROTATION];
	const all = names.slice(0, count).map((name) => `kaleidoscope.${name}`);
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': {
			tracks: Object.fromEntries(
				all.map((paramId) => [
					paramId,
					{
						paramId,
						enabled: true,
						keyframes: track.keyframes.map((kf) => ({ ...kf, id: `${paramId}-${kf.time}` }))
					}
				])
			)
		}
	});
}
const keyframeOf = (page: Page, name: string) => page.getByTestId(`kf-kaleidoscope.${name}-1`);

test('many tracks scroll under the ruler', async ({ page }) => {
	await openTracks(page, 8);
	const removes = page.locator('[data-testid^="track-remove-"]');
	await expect(removes).toHaveCount(8);
	const top = async () => [
		(await boxOf(page.getByTestId('timeline-ruler'))).y,
		(await boxOf(page.getByTestId('playhead-handle'))).y
	];
	const before = await top();
	await expect(removes.last()).not.toBeInViewport();
	await page.getByTestId('timeline-ruler').hover();
	await page.mouse.wheel(0, 1000);
	await expect(removes.last()).toBeInViewport({ ratio: 1 });
	expect(await top()).toEqual(before);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	// Nothing that goes under them can be taken in their place.
	const { x, y, width } = await boxOf(page.getByTestId('timeline-ruler'));
	// Also beside the ruler, where the trims are.
	const under = await page.evaluate(
		([left, right, top]) => {
			const found = new Set<string>();
			for (let dy = 0; dy < 28; dy += 2) {
				for (const at of [left - 12, right + 6, right + 12]) {
					const hit = document.elementFromPoint(at, top + dy)?.closest('[data-testid^="track-"]');
					if (hit) found.add(`${at - left}, ${dy}`);
				}
			}
			return [...found];
		},
		[x, x + width, y]
	);
	expect(under).toEqual([]);
	await page.mouse.click(x + width / 2, y + 14);
	await expect(page.getByLabel('Tempo corrente (digita per saltare)')).toHaveValue('0:01:15');
});

for (const [width, height] of [
	[820, 1180],
	[390, 844]
]) {
	test(`the mark is whole on a tablet and on a phone (${width} px)`, async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 720 });
		await openBettona(page);
		for (const path of ['/animate', '/editor']) {
			await page.goto(path);
			await page.setViewportSize({ width, height });
			await expect(canvas(page)).toBeInViewport({ ratio: 1 });
			const mark = await boxOf(canvas(page));
			expect(mark.width, path).toBeGreaterThan(150);
			expect(Math.abs(mark.width - mark.height), path).toBeLessThanOrEqual(1);
		}
	});
}

test('a chosen keyframe is never out of sight', async ({ page }) => {
	await openTracks(page, 8);
	const stage = page.getByTestId('timeline-tracks').locator('..');
	await page.getByTestId('timeline-ruler').hover(); // the pages have cross-faded
	const { height } = await boxOf(stage);
	// In a low row, partly out: nothing covers it when it is chosen.
	await stage.evaluate((el) => (el.scrollTop = 50));
	const low = keyframeOf(page, 'tileSize');
	await expect(low).toBeInViewport({ ratio: 1 });
	const before = await boxOf(low);
	// Not `click()`, which scrolls by itself.
	await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
	await page.mouse.down();
	await page.mouse.up();
	await expect(inspector(page)).toBeVisible();
	expect((await boxOf(stage)).height).toBe(height);
	expect(await boxOf(low)).toEqual(before);

	// Chosen in the graph, then back to the tracks.
	await stage.evaluate((el) => (el.scrollTop = 0));
	await page.getByRole('button', { name: 'Grafico', exact: true }).click();
	await page.getByLabel('Parametro grafico').selectOption('kaleidoscope.repeat');
	await page.getByTestId('graph-pt-kaleidoscope.repeat-1').click();
	await page.getByRole('button', { name: 'Tracce', exact: true }).click();
	await expect(keyframeOf(page, 'repeat')).toBeInViewport({ ratio: 1 });
});

test('a parameter added under the others is shown', async ({ page }) => {
	await openTracks(page, 7);
	await page.getByTestId('timeline-animate').click();
	await page.getByTestId('timeline-group-kaleidoscope').click();
	await page.getByTestId('timeline-param-kaleidoscope.repeat').click();
	await expect(inspector(page)).toBeVisible();
	await expect(page.getByTestId('track-kaleidoscope.repeat')).toBeInViewport({ ratio: 1 });
});

test('a keyframe reached with the keyboard is not under the ruler', async ({ page }) => {
	await openTracks(page, 8);
	await page.getByTestId('track-remove-kaleidoscope.repeat').focus();
	const ruler = await boxOf(page.getByTestId('timeline-ruler'));
	for (let i = 0; i < 28; i++) {
		await page.keyboard.press('Shift+Tab');
		const focused = page.locator('[data-testid="timeline-tracks"] [data-testid^="kf-"]:focus');
		if ((await focused.count()) === 0) continue;
		expect((await boxOf(focused)).y).toBeGreaterThanOrEqual(ruler.y + ruler.height);
	}
});

for (const [width, height] of [
	[820, 1180],
	[390, 844]
]) {
	test(`the whole graph is in sight with a point chosen (${width} px)`, async ({ page }) => {
		await openBettona(page);
		await page.setViewportSize({ width, height });
		await page.goto('/animate');
		// On a phone the panel takes the lower half of the window.
		if (width < 768) await page.getByTestId('panel-toggle').click();
		await page.getByRole('button', { name: 'Grafico', exact: true }).click();
		await page.locator('[data-testid^="graph-pt-"]').last().click();
		await expect(inspector(page)).toBeVisible();
		await expect(page.getByTestId('graph-min')).toBeInViewport({ ratio: 1 });
		await expect(page.locator('[data-testid^="graph-ring"]')).toBeInViewport({ ratio: 1 });
		for (const item of [
			value(page),
			page.getByLabel('Interpolazione keyframe'),
			page.getByRole('button', { name: 'Elimina keyframe' })
		]) {
			await expect(item).toBeInViewport({ ratio: 1 });
		}
	});
}

test('a keyframe dragged past another one stays with the pointer', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 1200 });
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': rotation([0, 0], [0.3, 30], [0.6, 60], [1, 100])
	});
	const lane = (await page.getByTestId(`track-${ROTATION}`).boundingBox())!;
	const y = lane.y + lane.height / 2;
	const at = (percent: number) => lane.x + (lane.width * percent) / 100;
	const second = page.getByTestId('kf-k0.3');
	await second.hover(); // the pages cross-fade: until then nothing can be pressed
	// Quickly, and released far from the row.
	await page.mouse.move(at(30), y);
	await page.mouse.down();
	await page.mouse.move(at(65), y);
	await page.mouse.move(at(80), y - 120);
	await page.mouse.up();
	expect(Math.abs((await percentIn(page, second)) - 80)).toBeLessThan(1);
	await page.mouse.move(at(80), y);
	await page.mouse.down();
	await page.mouse.move(at(50), y);
	await page.mouse.up();
	expect(Math.abs((await percentIn(page, second)) - 50)).toBeLessThan(1);
});

/** Two keyframes this many pixels apart, in the middle of the lane, and where they are. */
async function openTwoClose(page: Page, apart: number) {
	await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': rotating(180) });
	const { width } = (await page.getByTestId(`track-${ROTATION}`).boundingBox())!;
	const times = [0.5, 0.5 + apart / width];
	await open(page, {
		'bettona-layout': KALEIDOSCOPE,
		'bettona-keyframes': rotation([times[0], 0], [times[1], 90])
	});
	const two = times.map((time) => page.getByTestId(`kf-k${time}`));
	await two[1].hover(); // the pages cross-fade
	await page.mouse.move(0, 0);
	const lane = (await page.getByTestId(`track-${ROTATION}`).boundingBox())!;
	return { two, at: times.map((time) => lane.x + time * lane.width), y: lane.y + lane.height / 2 };
}
const chosen = (two: Locator[]) =>
	Promise.all(two.map(async (one) => (await one.getAttribute('aria-pressed')) === 'true'));

test('the nearest of two close keyframes answers a mouse, and does not jump', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	const { two, at, y } = await openTwoClose(page, 10);
	await page.mouse.click(at[0] - 20, y);
	expect(await chosen(two)).toEqual([false, false]);
	await page.mouse.click(at[1] + 10, y);
	expect(await chosen(two)).toEqual([false, true]);
	await page.mouse.click(at[0] - 10, y);
	expect(await chosen(two)).toEqual([true, false]);
	await page.mouse.click(at[1] - 3, y);
	expect(await chosen(two)).toEqual([false, true]);

	await page.mouse.move(at[0] - 10, y);
	await page.mouse.down();
	await page.mouse.move(at[0] - 60, y, { steps: 3 });
	await page.mouse.up();
	const box = (await two[0].boundingBox())!;
	expect(Math.abs(box.x + box.width / 2 - at[0] + 50)).toBeLessThan(1.5);
});

test.describe('with a finger', () => {
	test.use({ viewport: { width: 1024, height: 1366 }, isMobile: true, hasTouch: true });

	test('the nearest of two close keyframes answers', async ({ page }) => {
		const { two, at, y } = await openTwoClose(page, 20);
		// Closer than this the browser itself gives a tap on nothing to the button beside.
		await page.touchscreen.tap(at[1] + 80, y);
		expect(await chosen(two)).toEqual([false, false]);
		for (const [x, which] of [
			[at[0] - 8, 0],
			[at[1] + 8, 1],
			[at[0] - 20, 0],
			[at[1] + 20, 1],
			[at[0] + 7, 0],
			[at[1] - 7, 1]
		]) {
			await page.touchscreen.tap(x, y);
			expect(await chosen(two), `${x - at[0]}`).toEqual([which === 0, which === 1]);
		}
	});

	test('a finger that scrolls the tracks from a keyframe or a trim moves neither', async ({
		page,
		context
	}) => {
		await openTracks(page, 8);
		const cdp = await context.newCDPSession(page);
		const saved = () => page.evaluate(() => localStorage.getItem('bettona-keyframes'));
		const list = page.getByTestId('timeline-tracks').locator('..');
		const keyframe = page.locator('[data-keyframe]').first();
		await keyframe.hover(); // the pages cross-fade
		await stepCloses(page);
		const before = await saved();
		for (const handle of [keyframe, page.locator('[data-testid^="trim-out-"]').first()]) {
			await list.evaluate((el) => (el.scrollTop = 0));
			const box = await boxOf(handle);
			const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
			for (let i = 1; i <= 10; i++) {
				await cdp.send('Input.dispatchTouchEvent', {
					type: 'touchMove',
					touchPoints: [{ x: x - i * 1.5, y: y - i * 8 }]
				});
			}
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
			await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(30);
			await stepCloses(page);
			expect(await saved()).toBe(before);
		}
	});

	test('a keyframe at an end of the track, and the trim there, can each be taken', async ({
		page,
		context
	}) => {
		await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': rotating(180) });
		const cdp = await context.newCDPSession(page);
		const track = page.getByTestId(`track-${ROTATION}`);
		await page.getByTestId('kf-k0').hover(); // the pages cross-fade
		const lane = (await track.boundingBox())!;
		const y = lane.y + lane.height / 2;
		async function drag(from: number, by: number) {
			const touch = (type: 'touchStart' | 'touchMove', x: number) =>
				cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y }] });
			await touch('touchStart', from);
			for (let i = 1; i <= 4; i++) await touch('touchMove', from + (by * i) / 4);
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		}
		const trim = async (name: string) =>
			Number(await page.getByTestId(`trim-${name}-${ROTATION}`).getAttribute('aria-valuenow'));
		const right = lane.x + lane.width;
		// From outside of the row, the trims: by as much as the finger.
		await drag(lane.x - 16, 60);
		await drag(right + 16, -60);
		expect(Math.abs((await trim('in')) * lane.width - 60)).toBeLessThan(1.5);
		expect(Math.abs((await trim('out')) * lane.width - lane.width + 60)).toBeLessThan(1.5);
		expect(await percentIn(page, page.getByTestId('kf-k0'))).toBeCloseTo(0, 0);
		await drag(lane.x + 60 - 16, -60);
		await drag(right - 60 + 16, 60);
		expect([await trim('in'), await trim('out')]).toEqual([0, 1]);
		// From their middle, the keyframes.
		await drag(lane.x, 60);
		await drag(right, -60);
		expect([await trim('in'), await trim('out')]).toEqual([0, 1]);
		const share = (60 / lane.width) * 100;
		expect(await percentIn(page, page.getByTestId('kf-k0'))).toBeCloseTo(share, 0);
		expect(await percentIn(page, page.getByTestId('kf-k1'))).toBeCloseTo(100 - share, 0);
	});
});

test.describe('on a touch screen', () => {
	test.use({ hasTouch: true });

	test('a touch the browser takes over does not block a handle', async ({ page, context }) => {
		await page.setViewportSize({ width: 1440, height: 1200 });
		await open(page, {
			'bettona-layout': KALEIDOSCOPE,
			'bettona-keyframes': rotation([0.4, 0], [1, 100])
		});
		await goTo(page, '0:00:15');
		const cdp = await context.newCDPSession(page);
		const centre = async (item: Locator) => {
			const box = (await item.boundingBox())!;
			return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		};
		// What moves only sideways leaves the browser the vertical scroll of the tracks.
		for (const [testid, touchAction] of [
			['kf-k0.4', 'pan-y'],
			['playhead-handle', 'none'],
			[`trim-in-${ROTATION}`, 'pan-y']
		]) {
			const handle = page.getByTestId(testid);
			expect(await handle.evaluate((el) => getComputedStyle(el).touchAction)).toBe(touchAction);
			await handle.hover();
			const { x, y } = await centre(handle);
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchMove',
				touchPoints: [{ x: x + 40, y }]
			});
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
			// What was moved stays.
			await expect.poll(async () => Math.abs((await centre(handle)).x - x - 40)).toBeLessThan(2);
			await page.mouse.move(x + 40, y);
			await page.mouse.down();
			await page.mouse.move(x + 140, y);
			await page.mouse.up();
			expect(Math.abs((await centre(handle)).x - x - 140), testid).toBeLessThan(2);
		}
	});

	test('a finger moves the points and the handles of the graph all the way', async ({
		page,
		context
	}) => {
		await page.setViewportSize({ width: 820, height: 1180 });
		const saved = rotation([0, 180], [0.9, 90]);
		saved.tracks[ROTATION].keyframes[0].interp = 'bezier';
		await open(page, { 'bettona-layout': KALEIDOSCOPE, 'bettona-keyframes': saved });
		await page.getByRole('button', { name: 'Grafico', exact: true }).click();
		const cdp = await context.newCDPSession(page);
		for (const testid of ['graph-pt-k0.9', 'graph-handle-k0']) {
			const item = page.getByTestId(testid);
			await item.hover();
			const from = await boxOf(item);
			const [x, y] = [from.x + from.width / 2, from.y + from.height / 2];
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
			for (let i = 1; i <= 10; i++) {
				await cdp.send('Input.dispatchTouchEvent', {
					type: 'touchMove',
					touchPoints: [{ x: x - i * 2, y: y - i * 3 }]
				});
			}
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
			const to = await boxOf(item);
			expect(Math.abs(to.x - from.x + 20), testid).toBeLessThan(1.5);
			expect(Math.abs(to.y - from.y + 30), testid).toBeLessThan(1.5);
		}
	});
});

test('while the time is typed its format takes the place of the total', async ({ page }) => {
	await open(page);
	const time = page.getByLabel('Tempo corrente (digita per saltare)');
	const total = page.getByTestId('timeline-total');
	const format = page.getByText('min:s:f');
	const widths = async () => [
		(await page.getByTestId('timeline-duration').boundingBox())!.x,
		(await play(page).boundingBox())!.x
	];
	const before = await widths();
	await expect(total).toBeVisible();
	await expect(format).toBeHidden();
	await time.focus();
	await expect(total).toBeHidden();
	await expect(format).toBeVisible();
	expect(await widths()).toEqual(before);
	await time.fill('1,5');
	await time.press('Enter');
	await expect(total).toBeVisible();
	await expect(time).toHaveValue('0:01:15');
});
