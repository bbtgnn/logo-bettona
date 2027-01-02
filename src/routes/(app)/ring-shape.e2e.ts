import { expect, test, type Locator, type Page } from '@playwright/test';

type Shape = { cmds: string[]; crds: number[] };
// Every segment is monotonic, so its bounds are its end points (x 20..180, y 50..150).
const ARCH: Shape = {
	cmds: ['M', 'C', 'C'],
	crds: [20, 150, 50, 150, 70, 50, 100, 50, 130, 50, 150, 150, 180, 150]
};

/** Two rings on the user curve "Arco", in Italian, with the first ring chosen. */
async function seed(
	page: Page,
	curve: { id: string; name: string; builtin?: boolean } = { id: 'u1', name: 'Arco' }
) {
	await page.goto('/editor');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	const entry = { createdAt: 1, path: ARCH, ...curve };
	await page.evaluate((entry) => {
		localStorage.clear();
		localStorage.setItem('PARAGLIDE_LOCALE', 'it');
		localStorage.setItem(
			'path-library',
			JSON.stringify({
				$version: 2,
				data: { entries: [entry] }
			})
		);
		const ring = (id: string) => ({
			id,
			color: '#000000',
			curveId: entry.id,
			arrivalCurveId: null,
			morphT: 0,
			ringHeight: 0.12
		});
		localStorage.setItem(
			'composition',
			JSON.stringify({
				$version: 2,
				data: {
					baseRadius: 5,
					ringIncrement: 2,
					copies: 8,
					aspectRatio: '1:1',
					monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
					fullPalettes: [{ colors: ['#000000', '#ffffff'] }],
					rings: [ring('r1'), ring('r2')]
				}
			})
		);
	}, entry);
	await page.reload();
	await page.getByRole('button', { name: /^Anello 1\b/ }).click();
	await expect(page.getByTestId(`curve-tile-${entry.id}`)).toHaveAttribute('aria-pressed', 'true');
}

const stored = (page: Page) =>
	page.evaluate(() => ({
		rings: JSON.parse(localStorage.getItem('composition')!).data.rings as { curveId: string }[],
		curves: JSON.parse(localStorage.getItem('path-library')!).data.entries as {
			id: string;
			path: Shape;
		}[]
	}));
const pathOf = async (page: Page, id: string) =>
	(await stored(page)).curves.find((c) => c.id === id)?.path;
const panel = (page: Page) => page.getByTestId('curve-editor-panel');
const markCanvas = (page: Page) => page.getByTestId('app-canvas').locator('canvas').first();

/** Drags the first anchor of ARCH up by `dy` px, in several moves, as a hand does. */
async function dragFirstAnchor(page: Page, canvas: Locator, dy: number) {
	const box = (await canvas.boundingBox())!;
	// The editor fits the curve's bounds into the canvas minus a 16 px padding, centred.
	const scale = (Math.min(box.width, box.height) - 32) / 160;
	const x = box.x + box.width / 2 + (20 - 100) * scale;
	const y = box.y + box.height / 2 + (150 - 100) * scale;
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const part of [1 / 3, 2 / 3, 1]) await page.mouse.move(x, y + dy * part, { steps: 3 });
	await page.mouse.up();
}

test('Edit opens the editor beside the mark, and the mark follows', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await seed(page);
	await page.getByTestId('curve-edit').click();
	await expect(panel(page)).toContainText('Modifica «Arco»');
	await expect(panel(page)).toContainText('Usata anche da Anello 2');

	const panelBox = (await panel(page).boundingBox())!;
	const markBox = (await markCanvas(page).boundingBox())!;
	expect(markBox.x).toBeGreaterThanOrEqual(panelBox.x + panelBox.width);
	await expect(markCanvas(page)).toBeInViewport({ ratio: 1 });

	const before = await markCanvas(page).screenshot();
	await dragFirstAnchor(page, panel(page).locator('canvas'), -40);
	await expect.poll(() => pathOf(page, 'u1')).not.toEqual(ARCH);
	await expect.poll(async () => (await markCanvas(page).screenshot()).equals(before)).toBe(false);
	await page.getByTestId('history-undo').click();
	await expect.poll(() => pathOf(page, 'u1')).toEqual(ARCH);
	await expect(page.getByTestId('history-undo')).toBeDisabled();

	await page.getByTestId('curve-editor-panel-done').click();
	await expect(panel(page)).toHaveCount(0);
});

test('Detach keeps the other ring as it was', async ({ page }) => {
	await seed(page);
	await page.getByTestId('curve-detach').click();
	const [first, second] = (await stored(page)).rings;
	expect(first.curveId).not.toBe('u1');
	expect(second.curveId).toBe('u1');

	await page.getByTestId('curve-edit').click();
	await expect(panel(page)).toContainText('Modifica «Arco (copia)»');
	await dragFirstAnchor(page, panel(page).locator('canvas'), -40);
	await expect.poll(() => pathOf(page, first.curveId)).not.toEqual(ARCH);
	expect(await pathOf(page, 'u1')).toEqual(ARCH);
});

test('the curve in use is marked, and another one takes its place', async ({ page }) => {
	await seed(page);
	await expect(page.getByTestId('curve-tile-u1')).toContainText('Anello 2');
	await page.getByTestId('curve-tile-builtin-3').click();
	await expect(page.getByTestId('curve-tile-builtin-3')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByTestId('curve-tile-u1')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByTestId('ring-curve-name-0')).toHaveText('Curva 4');
	expect((await stored(page)).rings.map((r) => r.curveId)).toEqual(['builtin-3', 'u1']);
});

test('closing the sidebar takes the panel with it', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await seed(page);
	await page.getByTestId('curve-edit').click();
	await expect(panel(page)).toBeInViewport();

	await page.getByTestId('panel-toggle').click();
	await expect(panel(page)).not.toBeInViewport();
	await expect(markCanvas(page)).toBeInViewport({ ratio: 1 });

	await page.getByTestId('panel-toggle').click();
	await expect(panel(page)).toBeInViewport();
});

for (const [width, height] of [
	[1280, 720],
	[390, 844]
]) {
	test(`the first drag of a base curve leaves the point under the pointer (${width}×${height})`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height });
		// A base curve with the shape of the arch, so that the drag knows where its points are.
		await seed(page, { id: 'builtin-0', name: 'Curva 1', builtin: true });
		await page.getByTestId('curve-edit').click();
		await expect(panel(page)).toContainText('la prima modifica crea una copia');

		const canvas = panel(page).locator('canvas');
		const scale = ((await canvas.boundingBox())!.width - 32) / 160;
		await dragFirstAnchor(page, canvas, -40);
		await expect(panel(page)).toContainText('Modifica «Curva 1 (copia)»');
		await expect(panel(page)).not.toContainText('la prima modifica crea una copia');

		const copy = (await stored(page)).rings[0].curveId;
		const [x, y] = (await pathOf(page, copy))!.crds;
		expect(Math.abs(x - 20) * scale).toBeLessThan(1.5);
		expect(Math.abs(y - (150 - 40 / scale)) * scale).toBeLessThan(1.5);
	});
}
