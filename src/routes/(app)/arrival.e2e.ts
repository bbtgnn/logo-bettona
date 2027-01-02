import { expect, test, type Page } from '@playwright/test';

type Shape = { cmds: string[]; crds: number[] };
type Ring = { id: string; curveId: string; arrivalCurveId: string | null };

// As many points as the base curves; its bounds are its end points (x 20..180, y 50..150).
const ARCH: Shape = {
	cmds: ['M', 'C', 'C'],
	crds: [20, 150, 50, 150, 70, 50, 100, 50, 130, 50, 150, 150, 180, 150]
};
// An imported curve with one point less.
const SHORT: Shape = { cmds: ['M', 'C'], crds: [20, 150, 60, 50, 140, 50, 180, 150] };

let errors: string[] = [];
test.beforeEach(({ page }) => {
	errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Animazione, in Italian, with these rings and the curves "Arco" (u1) and "Corta" (u2). */
async function open(page: Page, rings: Partial<Ring>[], layout = 'single') {
	await page.goto('/editor');
	await page.evaluate(
		({ arch, short, rings, layout }) => {
			localStorage.clear();
			const store = (key: string, value: unknown) =>
				localStorage.setItem(key, JSON.stringify(value));
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			store('bettona-animation', { durationSec: 2 });
			store('bettona-layout', { $version: 3, data: { mode: layout } });
			const entry = (id: string, name: string, path: unknown) => ({ id, name, createdAt: 1, path });
			store('path-library', {
				$version: 2,
				data: { entries: [entry('u1', 'Arco', arch), entry('u2', 'Corta', short)] }
			});
			store('composition', {
				$version: 2,
				data: {
					baseRadius: 5,
					ringIncrement: 2,
					copies: 8,
					aspectRatio: '1:1',
					monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
					fullPalettes: [{ colors: ['#000000', '#ffffff'] }],
					rings: rings.map((ring, i) => ({
						id: `r${i + 1}`,
						color: '#000000',
						curveId: 'u1',
						arrivalCurveId: null,
						morphT: 0,
						ringHeight: 0.12,
						...ring
					}))
				}
			});
		},
		{ arch: ARCH, short: SHORT, rings, layout }
	);
	await page.reload();
	await page.getByTestId('nav-animate').click();
	await expect(page.getByTestId('effect-card-morph')).toBeVisible();
	await page.waitForTimeout(100); // the first frames
}

const panel = (page: Page) => page.getByTestId('curve-editor-panel');
const play = (page: Page) => page.getByTestId('timeline-play');
const picture = (page: Page) =>
	page
		.getByTestId('app-canvas')
		.locator('canvas')
		.first()
		.evaluate((c: HTMLCanvasElement) => c.toDataURL());
const expectPicture = (page: Page, wanted: string) =>
	expect.poll(async () => (await picture(page)) === wanted).toBe(true);
const expectOther = (page: Page, than: string) =>
	expect.poll(async () => (await picture(page)) !== than).toBe(true);

/** Drags the first point of ARCH, drawn in the panel, up by 60 px. */
async function dragFirstPoint(page: Page) {
	const box = (await panel(page).locator('canvas').boundingBox())!;
	const scale = (Math.min(box.width, box.height) - 32) / 160;
	const x = box.x + box.width / 2 - 80 * scale;
	const y = box.y + box.height / 2 + 50 * scale;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y - 60, { steps: 6 });
	await page.mouse.up();
}

async function createFromStart(page: Page, index = 0) {
	await page.getByTestId(`morph-create-${index}`).click();
	await page.getByRole('button', { name: 'Crea da forma di partenza' }).click();
	await expect(panel(page)).toBeVisible();
}

for (const layout of ['single', 'pattern', 'kaleidoscope'])
	test(`${layout}: create, drag a point, and the canvas shows it; Play shows the morph`, async ({
		page
	}) => {
		await open(page, [{}], layout);
		const start = await picture(page);
		await createFromStart(page);
		await expect(panel(page)).toContainText('Modifica «Arco · arrivo»');
		await expectPicture(page, start); // still a copy of the starting shape
		await dragFirstPoint(page);
		await expectOther(page, start);
		const arrival = await picture(page);

		await page.getByTestId('curve-editor-panel-done').click();
		await expect(panel(page)).toHaveCount(0);
		await expectPicture(page, start);
		await expect(page.getByTestId('morph-same-0')).toHaveCount(0);

		await play(page).click();
		await expectOther(page, start);
		await expect(play(page)).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });
		await expectPicture(page, arrival);
	});

test('only the curves that fit can be chosen, and one Annulla takes the choice back', async ({
	page
}) => {
	await open(page, [{}]);
	await page.getByTestId('morph-create-0').click();
	const sheet = page.getByRole('dialog', { name: 'Forma di arrivo per «Anello 1»' });
	await expect(sheet.getByRole('radio', { name: 'Corta' })).toBeDisabled();
	await expect(sheet.getByText('Non compatibili (struttura punti diversa)')).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Applica' })).toBeDisabled();
	await sheet.getByTestId('arrival-option-builtin-1').click();
	await expect(sheet.getByTestId('arrival-preview')).toBeInViewport({ ratio: 1 });
	// Not at the end of the list, which scrolls.
	await expect(sheet.getByTestId('arrival-create')).toBeInViewport({ ratio: 1 });
	await sheet.getByRole('button', { name: 'Applica' }).click();
	await expect(sheet).toHaveCount(0);

	const track = page.getByTestId('timeline-panel').getByTitle('Anello 1 · Miscela');
	await expect(track).toBeVisible();
	const start = await picture(page);
	await play(page).click();
	await expectOther(page, start);
	await page.getByRole('button', { name: 'Stop', exact: true }).click();

	await page.getByTestId('history-undo').click();
	await expect(track).toHaveCount(0);
	await expect(page.getByTestId('morph-create-0')).toBeVisible();
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test.describe('with little height', () => {
	test.use({ hasTouch: true, isMobile: true });

	for (const [width, height] of [
		[320, 568],
		[844, 390], // a phone lying down
		[320, 256] // a page at 400 %
	])
		test(`at ${width}×${height} a curve can be seen whole, chosen and applied`, async ({
			page
		}) => {
			await open(page, [{ arrivalCurveId: 'builtin-1' }]);
			await page.getByTestId('effect-advanced-morph').click();
			await page.getByTestId('morph-change-0').click();
			await page.setViewportSize({ width, height });
			const sheet = page.getByRole('dialog');
			const option = sheet.getByTestId('arrival-option-builtin-4');
			await option.scrollIntoViewIfNeeded();
			await expect(option).toBeInViewport({ ratio: 1 });
			await option.click();
			const apply = sheet.getByTestId('arrival-apply');
			await apply.scrollIntoViewIfNeeded();
			await expect(apply).toBeInViewport({ ratio: 1 });
			await expect(sheet.getByTestId('ring-morph-preview-canvas')).toBeInViewport();
			await apply.click();
			await expect(sheet).toHaveCount(0);
		});
});

test('a shape no curve fits can still get its arrival shape', async ({ page }) => {
	await open(page, [{ curveId: 'u2' }]);
	await page.getByTestId('morph-create-0').click();
	await expect(page.getByText(/^Nessuna curva compatibile\./)).toBeVisible();
	await page.getByTestId('arrival-create').click();
	await expect(panel(page)).toContainText('Modifica «Corta · arrivo»');
});

test('Annulla closes the editor of a shape it takes away; Ripristina does not reopen it', async ({
	page
}) => {
	await open(page, [{}]);
	const start = await picture(page);
	await createFromStart(page);
	await page.getByTestId('history-undo').click();
	await expect(panel(page)).toHaveCount(0);
	await expect(page.getByTestId('morph-create-0')).toBeVisible();
	await page.getByTestId('history-redo').click();
	await expect(page.getByTestId('morph-same-0')).toBeVisible();
	await expect(panel(page)).toHaveCount(0);
	await expectPicture(page, start);
});

test('leaving the section or changing language ends the edit: the usual picture is back', async ({
	page
}) => {
	await open(page, [{ arrivalCurveId: 'builtin-1' }]);
	const start = await picture(page);
	const edit = async () => {
		await page.getByTestId('effect-advanced-morph').click();
		await page.getByTestId('morph-edit-0').click();
		await expectOther(page, start);
	};
	await edit();
	// The panel covers the section buttons: leave as the browser's Back does.
	await page.goBack();
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.getByTestId('nav-animate').click();
	await expect(panel(page)).toHaveCount(0);
	await expectPicture(page, start);

	await edit();
	await page.getByTestId('language-switcher').selectOption('en');
	await expect(page.getByText('Rings with an arrival shape: 1 of 1')).toBeVisible();
	await expect(panel(page)).toHaveCount(0);
	await expectPicture(page, start);
});

test('two rings share an arrival shape: editing or deleting it keeps both morphs', async ({
	page
}) => {
	await open(page, [
		{ curveId: 'builtin-0', arrivalCurveId: 'u1' },
		{ curveId: 'builtin-0', arrivalCurveId: 'u1' }
	]);
	await page.getByTestId('effect-advanced-morph').click();
	await page.getByTestId('morph-edit-0').click();
	await expect(panel(page)).toContainText('Usata anche da Anello 2');
	await dragFirstPoint(page);
	await page.keyboard.press('Escape');
	await expect(page.getByText('Anelli con forma di arrivo: 2 su 2')).toBeVisible();

	await page.getByTestId('nav-editor').click();
	await page.locator('[data-ring-title]').first().click();
	await page.getByTestId('curve-menu-u1').click();
	await page.getByTestId('curve-delete-u1').click();
	await expect(page.getByTestId('curve-tile-u1')).toHaveCount(0);
	await page.getByTestId('nav-animate').click();
	await expect(page.getByTestId('effect-card-morph')).toBeVisible();
	await page.reload();
	await expect(page.getByText('Anelli con forma di arrivo: 2 su 2')).toBeVisible();
	const curves = await page.evaluate(
		() =>
			JSON.parse(localStorage.getItem('composition')!).data.rings.map(
				(r: { arrivalCurveId: string }) => r.arrivalCurveId
			) as string[]
	);
	expect(new Set(curves).size).toBe(2);
	expect(curves).not.toContain('u1');
});

test('with the keyboard the focus goes to the editor and back to the ring', async ({ page }) => {
	await open(page, [{}]);
	await page.getByTestId('morph-create-0').focus();
	await page.keyboard.press('Enter');
	await page.getByTestId('arrival-create').focus();
	await page.keyboard.press('Enter');
	await expect(panel(page)).toBeVisible();
	await expect(panel(page).getByRole('heading')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(panel(page)).toHaveCount(0);
	await expect(page.getByTestId('morph-row-0')).toBeFocused();
});
