import { expect, test, type Page } from '@playwright/test';

type Stores = Record<string, unknown>;

/** One ring that does not morph, with a shape of the library. */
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

let errors: string[] = [];
test.beforeEach(({ page }) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Animazione, in Italian, from this saved data: the ring above, or Bettona (four rings that morph). */
async function open(page: Page, mark: 'ring' | 'bettona', stores: Stores = {}) {
	await page.goto('/editor');
	await page.evaluate(
		(entries) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
		},
		Object.entries(mark === 'ring' ? { composition: ONE_RING, ...stores } : stores)
	);
	await page.reload();
	if (mark === 'bettona') await page.getByTestId('empty-mark-bettona').click();
	await page.getByTestId('nav-animate').click();
	await expect(page.getByTestId('effect-card-morph')).toBeVisible();
}

const picture = (page: Page) =>
	page
		.getByTestId('app-canvas')
		.locator('canvas')
		.first()
		.evaluate((c: HTMLCanvasElement) => c.toDataURL());
const expectMoves = async (page: Page) => {
	const before = await picture(page);
	await expect.poll(() => picture(page)).not.toBe(before);
};
const expectStill = async (page: Page) => {
	await page.waitForTimeout(150); // the frame being drawn when something changed
	const before = await picture(page);
	await page.waitForTimeout(400);
	expect(await picture(page)).toBe(before);
};
const play = (page: Page) => page.getByTestId('timeline-play');
const toggle = (page: Page, layer: string) => page.getByTestId(`layer-toggle-${layer}`);

test('Onda has two base controls; Avanzate opens by itself when in use', async ({ page }) => {
	await open(page, 'ring');
	const card = page.getByTestId('effect-card-audioBars');
	const speed = card.getByRole('spinbutton', { name: 'Onda audio · Velocità', exact: true });
	await expect(card.getByRole('slider')).toHaveCount(2);

	await card.getByText('Avanzate').click();
	await expect(card.getByRole('slider')).toHaveCount(5);
	await page.reload();
	await expect(card.getByRole('slider')).toHaveCount(2);

	await card.getByText('Avanzate').click();
	await speed.fill('5');
	await speed.press('Enter');
	await page.reload();
	await expect(speed).toBeVisible();
	await expect(speed).toHaveValue('5');
});

test('an audio effect holds the morph back, until they are combined', async ({ page }) => {
	await open(page, 'bettona');
	const notice = page.getByText('Sospeso mentre un effetto audio è acceso.');
	const plain = await picture(page);
	await page.getByRole('button', { name: 'Anima Anello 1 · Miscela' }).click();
	const blend = page.getByRole('spinbutton', { name: 'Anello 1 · Miscela', exact: true });
	await blend.fill('0.5');
	await blend.press('Enter');
	await expect.poll(() => picture(page)).not.toBe(plain);
	const morphed = await picture(page);
	await expect(notice).toBeHidden();

	// Stopped, the wave is flat: only the morph comes and goes.
	await toggle(page, 'audioBars').check();
	await expect(notice).toBeVisible();
	await expect.poll(() => picture(page)).toBe(plain);
	await page.getByRole('button', { name: 'Combina comunque' }).click();
	await expect(notice).toBeHidden();
	await expect.poll(() => picture(page)).toBe(morphed);

	await page.getByTestId('history-undo').click();
	await expect(notice).toBeVisible();
	await expect.poll(() => picture(page)).toBe(plain);

	await page.getByRole('button', { name: 'Combina comunque' }).click();
	await page.reload();
	await expect(page.getByRole('button', { name: "Sospendi con l'audio" })).toBeVisible();
	await expect.poll(() => picture(page)).toBe(morphed);
});

test('the morph is combined while playing, at once', async ({ page }) => {
	// A wave without intensity: only the morph can change the picture.
	const flat = {
		durationSec: 20,
		layers: { audioBars: true },
		audioBars: { waveAmplitudeGain: 0 }
	};
	await open(page, 'bettona', { 'bettona-animation': flat });
	await play(page).click();
	await expectStill(page);
	await page.getByRole('button', { name: 'Combina comunque' }).click();
	await expectMoves(page);
	await toggle(page, 'morph').uncheck();
	await expectStill(page);
	await expect(play(page)).toHaveAttribute('aria-pressed', 'true');
});

test('effects are switched while playing, also past the end of the timeline', async ({ page }) => {
	// A ring that does not morph: only the effect can change the picture.
	await open(page, 'ring', {
		'bettona-animation': { durationSec: 2, layers: { audioBars: true } }
	});
	await play(page).click();
	await expectMoves(page);
	await page.waitForTimeout(2200);
	await toggle(page, 'audioBars').uncheck();
	await expectStill(page);
	await toggle(page, 'audioZones').check();
	await expectMoves(page);
	await expect(play(page)).toHaveAttribute('aria-pressed', 'true');
});

test('the kaleidoscope follows the audio unless told not to, also in an old save', async ({
	page
}) => {
	await open(page, 'ring', {
		'bettona-animation': { durationSec: 60, layers: { audioBars: true } },
		// "Tessera viva" off, from before: the audio showed all the same.
		'bettona-kaleidoscope': { $version: 1, data: { sectors: 8, liveTile: false } },
		'bettona-layout': { $version: 3, data: { mode: 'kaleidoscope' } }
	});
	const follow = page.getByRole('checkbox', { name: "Segue l'audio", exact: true });
	await expect(follow).toBeChecked();
	await play(page).click();
	await expectMoves(page);

	await follow.uncheck();
	await expectStill(page);
	await expect(play(page)).toHaveAttribute('aria-pressed', 'true');

	await follow.check();
	await expectMoves(page);

	await page.getByTestId('nav-composition').click();
	await page.getByTestId('layout-single').click();
	await page.getByTestId('nav-animate').click();
	await expect(toggle(page, 'audioBars')).toBeVisible();
	await expect(follow).toHaveCount(0);
});

test('an arrival shape made with the morph off: undo takes back everything', async ({ page }) => {
	await open(page, 'ring', { 'bettona-animation': { durationSec: 3, layers: { morph: false } } });
	const item = page.getByTestId('ring-morph-config-0');
	await page.getByTestId('morph-create-0').click();
	await page.getByTestId('arrival-create').click();
	await page.getByTestId('curve-editor-panel-done').click();
	await page.getByTestId('effect-advanced-morph').click();
	await expect(item.getByRole('button', { name: 'Rimuovi forma di arrivo' })).toBeVisible();
	await expect(toggle(page, 'morph')).toBeChecked();
	await expect(page.getByTestId('timeline-panel').getByTitle('Petali · Miscela')).toBeVisible();

	await page.getByTestId('history-undo').click();
	await expect(item).toHaveCount(0);
	await expect(toggle(page, 'morph')).not.toBeChecked();
	await expect(page.getByTestId('timeline-panel').getByTitle('Petali · Miscela')).toHaveCount(0);

	await page.getByTestId('history-redo').click();
	await expect(item).toBeVisible();
	await expect(toggle(page, 'morph')).toBeChecked();
});
