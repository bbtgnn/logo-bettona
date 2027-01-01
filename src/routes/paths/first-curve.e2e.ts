import { test, expect, type Page } from '@playwright/test';

type Shape = { cmds: string[]; crds: number[] };
const TWO_POINTS: Shape = { cmds: ['M', 'C'], crds: [10, 90, 40, 20, 70, 20, 100, 90] };
const WIDE: Shape = { cmds: ['M', 'C'], crds: [0, 80, 30, 10, 80, 10, 120, 80] };
const THREE_POINTS: Shape = { cmds: ['M', 'L', 'L'], crds: [0, 0, 50, 50, 100, 0] };

const ring = (id: string, curveId: string, arrivalCurveId: string | null = null) => ({
	id,
	color: '#000000',
	morphT: arrivalCurveId ? 0.5 : 0,
	ringHeight: 0.12,
	curveId,
	arrivalCurveId
});

/** Opens Tracciati, in Italian, on a project with these rings and user curves. */
async function seed(page: Page, rings: object[], curves: object[] = []) {
	await page.goto('/paths');
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.evaluate(
		({ rings, curves }) => {
			localStorage.clear();
			localStorage.setItem('PARAGLIDE_LOCALE', 'it');
			localStorage.setItem(
				'path-library',
				JSON.stringify({ $version: 2, data: { entries: curves } })
			);
			localStorage.setItem(
				'composition',
				JSON.stringify({
					$version: 2,
					data: {
						baseRadius: 5,
						ringIncrement: 2,
						copies: 8,
						aspectRatio: '1:1',
						monochromePalettes: [
							{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }
						],
						fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }],
						rings
					}
				})
			);
		},
		{ rings, curves }
	);
	await page.reload();
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
}

const storedRings = (page: Page) =>
	page.evaluate(
		() =>
			JSON.parse(localStorage.getItem('composition')!).data.rings as {
				curveId: string;
				arrivalCurveId: string | null;
			}[]
	);
const notice = (page: Page) => page.getByTestId('toast');

test('the first curve makes Ring 1 with one click', async ({ page }) => {
	await seed(page, []);
	await page.getByTestId('base-curve-builtin-2').click();
	await expect(page.getByText('Diventa Anello 1')).toBeVisible();

	await page.getByTestId('tracciati-apply').click();
	await expect(page.getByTestId('apply-confirm')).toHaveCount(0);
	await expect(notice(page)).toContainText('Anello 1 creato');
	await expect
		.poll(async () => (await storedRings(page)).map((r) => r.curveId))
		.toEqual(['builtin-2']);
	await expect(page.getByTestId('tracciati-curve-header')).toContainText('usata da: Anello 1');

	await notice(page).getByTestId('toast-action').click();
	await expect.poll(async () => (await storedRings(page)).length).toBe(0);
	await expect(page.getByText('Diventa Anello 1')).toBeVisible();

	await page.getByTestId('tracciati-apply').click();
	await expect(notice(page)).toContainText('Anello 1 creato');
});

test('Go to Rings opens the new ring', async ({ page }) => {
	await seed(page, [ring('r1', 'builtin-0')]);
	await page.getByTestId('base-curve-builtin-4').click();
	await page.getByTestId('tracciati-apply').click();
	await expect(page.getByTestId('apply-target-new')).toContainText('diventa Anello 2 (esterno)');
	await expect(page.getByTestId('apply-target-new').getByRole('radio')).toBeChecked();
	await page.getByTestId('apply-confirm').click();

	await expect(notice(page)).toContainText('Anello 2 creato');
	await notice(page).getByTestId('toast-secondary-action').click();
	await expect(page).toHaveURL(/\/editor$/);
	await expect(page.getByTestId('ring-curve-info-1')).toContainText('Curva 5');
});

test('a curve that breaks the morph is flagged and can be undone', async ({ page }) => {
	await seed(
		page,
		[ring('r1', 'u1', 'u2')],
		[
			{ id: 'u1', name: 'Petali', createdAt: 1, path: TWO_POINTS },
			{ id: 'u2', name: 'Larga', createdAt: 2, path: WIDE },
			{ id: 'u3', name: 'Tre punti', createdAt: 3, path: THREE_POINTS }
		]
	);
	await page.getByTestId('custom-name-u3').click();
	await page.getByTestId('tracciati-apply').click();
	// On a line of its own, under the name of the ring and the shapes.
	const warning = page.getByTestId('apply-morph-warning-0');
	await expect(warning).toHaveText('perde la forma di arrivo');
	const shapes = (await page.getByTestId('apply-shape-now-0').boundingBox())!;
	const line = (await warning.boundingBox())!;
	expect(line.y).toBeGreaterThanOrEqual(shapes.y + shapes.height);
	expect(line.height).toBeLessThan(20);
	await page.getByTestId('apply-target-existing-0').click();
	await page.getByTestId('apply-confirm').click();

	await expect(notice(page)).toContainText('Forma di arrivo tolta');
	expect(await storedRings(page)).toMatchObject([{ curveId: 'u3', arrivalCurveId: null }]);
	await notice(page).getByTestId('toast-action').click();
	await expect
		.poll(() => storedRings(page))
		.toMatchObject([{ curveId: 'u1', arrivalCurveId: 'u2' }]);
});
