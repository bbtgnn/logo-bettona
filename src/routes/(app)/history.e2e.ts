import { expect, test, type Page } from '@playwright/test';

const handle = (dx: number) => ({ dx, dy: 0 });
const ringPath = {
	cmds: ['M', 'C', 'C'],
	crds: [
		20, 117.61326806392421, 59, 117.50800490602947, 32.43817613081838, 82.72961144836285,
		61.688995215311024, 62.77907643368346, 83.43200751345759, 47.9492445945898, 101,
		66.54953384995142, 180, 67.38673193607579
	]
};
const composition = {
	baseRadius: 5,
	ringIncrement: 2,
	copies: 8,
	aspectRatio: '1:1',
	rings: [
		{
			id: 'r1',
			color: '#000000',
			templatePath: ringPath,
			secondaryTemplatePath: ringPath,
			morphT: 0,
			ringHeight: 0.12
		}
	],
	monochromePalettes: [{ primary: '#000000', secondary: '#ffffff', background: '#ffffff' }],
	fullPalettes: [{ colors: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] }]
};
const keyframes = {
	tracks: {
		'ring.r1.morphT': {
			paramId: 'ring.r1.morphT',
			enabled: true,
			keyframes: [
				{
					id: 'k0',
					time: 0,
					value: 0,
					interp: 'linear',
					handleOut: handle(0.33),
					handleIn: handle(-0.33)
				},
				{
					id: 'k1',
					time: 1,
					value: 1,
					interp: 'linear',
					handleOut: handle(0.33),
					handleIn: handle(-0.33)
				}
			]
		}
	}
};

/** Long enough that playback never ends by itself during a test. */
const animation = { durationSec: 60 };

/** Seeds a one-ring project in the legacy (no envelope) format. */
async function seed(page: Page) {
	await page.goto('/editor');
	// The SPA loads its stores after the load event: wait for the UI before touching storage.
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(
		([c, k, a]) => {
			localStorage.clear();
			localStorage.setItem('composition', c);
			localStorage.setItem('bettona-keyframes', k);
			localStorage.setItem('bettona-animation', a);
		},
		[JSON.stringify(composition), JSON.stringify(keyframes), JSON.stringify(animation)]
	);
	await page.reload();
	await expect(page.getByTestId('ring-row-0')).toBeVisible();
}

async function openCard(page: Page) {
	const trigger = page.getByRole('button', { name: /^Ring 1\b/ });
	if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
	await expect(page.getByTestId('ring-name-0')).toBeVisible();
}

test('deleting a ring offers Undo, which brings it back with its animation', async ({ page }) => {
	await seed(page);
	const storedTracks = () =>
		page.evaluate(() => {
			const raw = localStorage.getItem('bettona-keyframes');
			return raw ? Object.keys(JSON.parse(raw).data.tracks) : [];
		});
	await page.getByTestId('ring-menu-0').click();
	await page.getByTestId('ring-delete-0').click();
	await expect(page.getByTestId('ring-row-0')).toBeHidden();
	await expect.poll(storedTracks).not.toContain('ring.r1.morphT');
	await expect(
		page.getByTestId('toast').filter({ hasText: /Ring 1 · Curve \d+ deleted/ })
	).toBeVisible();
	await page.getByTestId('toast-action').click();
	await expect(page.getByTestId('ring-row-0')).toBeVisible();
	await expect.poll(storedTracks).toContain('ring.r1.morphT');
});

test('one drag on the height slider is one undo step', async ({ page }) => {
	await seed(page);
	await openCard(page);
	const slider = page.getByTestId('ring-height-0-slider');
	const thumb = slider.locator('[role=slider]');
	const before = await thumb.getAttribute('aria-valuenow');
	await slider.scrollIntoViewIfNeeded();
	const box = (await slider.boundingBox())!;
	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + box.width * 0.2, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.5, y, { steps: 5 });
	// Hold still longer than the quiet period: a drag is still one step.
	await page.waitForTimeout(600);
	await page.mouse.move(box.x + box.width * 0.8, y, { steps: 5 });
	await page.mouse.up();
	await expect(thumb).not.toHaveAttribute('aria-valuenow', before!);

	await page.getByTestId('history-undo').click();
	await expect(thumb).toHaveAttribute('aria-valuenow', before!);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('the arrows of a number field change the mark at once, in one undo step', async ({ page }) => {
	await seed(page);
	const copies = page.getByTestId('mark-copies-input');
	const stored = () =>
		page.evaluate(() => JSON.parse(localStorage.getItem('composition')!).data.copies);
	await expect(copies).toHaveValue('8');
	await copies.focus();
	for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp');
	await expect(copies).toBeFocused();
	await expect.poll(stored).toBe(13);

	await page.getByTestId('history-undo').click();
	await expect(copies).toHaveValue('8');
	await expect.poll(stored).toBe(8);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('playing adds no undo steps', async ({ page }) => {
	await seed(page);
	await page.getByTestId('nav-animate').click();
	await expect(page.getByTestId('timeline-play')).toBeVisible();
	// A step from a section visit would only appear after the quiet period.
	await page.waitForTimeout(800);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	await page.getByTestId('timeline-play').click();
	await page.waitForTimeout(2000);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	await page.getByTestId('timeline-play').click();
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('Cmd/Ctrl+Z in a text field is left to the field', async ({ page }) => {
	await seed(page);
	await page.getByTestId('ring-menu-0').click();
	await page.getByTestId('ring-duplicate-0').click();
	await expect(page.getByTestId('ring-row-1')).toBeVisible();
	await openCard(page);
	await page.getByTestId('ring-name-0').focus();
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('ring-row-1')).toBeVisible();

	await page.locator('body').click();
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.getByTestId('ring-row-1')).toHaveCount(0);
});

test('the copy of a ring shows itself, and its card follows it to another place', async ({
	page
}) => {
	await page.goto('/editor');
	await page.getByTestId('empty-mark-bettona').click();
	const rows = page.getByRole('listitem');
	const nameField = (index: number) => page.getByTestId(`ring-name-${index}`);
	await expect(rows).toHaveCount(4);
	await page.getByTestId('ring-menu-3').click();
	await page.getByTestId('ring-duplicate-3').click();
	await expect(rows).toHaveCount(5);
	await expect(rows.nth(4)).toHaveAttribute('aria-current', 'true');
	// The whole card, down to its last control, once it has finished opening.
	await expect(nameField(4)).toBeInViewport();
	await expect(page.getByTestId('ring-color-4-state')).toBeInViewport({ ratio: 1 });
	await expect(nameField(3)).toBeHidden();

	// While the menu closes, Playwright scrolls the list to look for the handle, then scrolls
	// it again with the button pressed: that starts no drag.
	await expect(page.getByRole('menu')).toHaveCount(0);
	await rows
		.nth(4)
		.getByRole('button', { name: /^Move: drag/ })
		.dragTo(rows.nth(1));
	await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');
	await expect(nameField(1)).toBeVisible();
	await expect(nameField(4)).toBeHidden();

	await page.reload();
	await expect(nameField(1)).toBeVisible();
	await expect(nameField(4)).toBeHidden();
});

test('undo works after moving to another section', async ({ page }) => {
	await seed(page);
	await page.getByTestId('ring-menu-0').click();
	await page.getByTestId('ring-delete-0').click();
	await page.getByTestId('nav-paths').click();
	await page.getByTestId('history-undo').click();
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('ring-row-0')).toBeVisible();
});

test('visiting every section adds no undo step', async ({ page }) => {
	await page.goto('/paths');
	await expect(page.getByTestId('nav-editor')).toBeVisible();
	await page.evaluate(() => localStorage.clear());
	await page.reload();
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.getByTestId('nav-editor').click();
	await page.getByTestId('nav-composition').click();
	await page.getByTestId('nav-animate').click();
	await expect(page.getByTestId('timeline-play')).toBeVisible();
	await page.waitForTimeout(800);
	await expect(page.getByTestId('history-undo')).toBeDisabled();
});

test('deleting a curve right after leaving a playing timeline offers Undo, which brings it back', async ({
	page
}) => {
	await seed(page);
	await page.getByTestId('nav-paths').click();
	await page.getByTestId('tracciati-create').click();
	// The seeded ring starts from curve 11, no longer a base one, and its arrival shape equals
	// it: the conversion made a custom curve of each. The library holds those and the new one, last.
	const deleteCurve = page.locator('[data-testid^="custom-delete-"]');
	await expect(deleteCurve).toHaveCount(3);
	const deleteNew = page.getByTestId((await deleteCurve.last().getAttribute('data-testid'))!);
	await expect(page.getByTestId('history-undo')).toBeEnabled();

	await page.getByTestId('nav-animate').click();
	await page.getByTestId('timeline-play').click();
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	// Leaving Animate pauses it: the step of the new curve can be undone again.
	await page.getByTestId('nav-paths').click();
	await expect(page.getByTestId('history-undo')).toBeEnabled();

	await deleteNew.click();
	await expect(deleteNew).toHaveCount(0);
	await expect(deleteCurve).toHaveCount(2);
	await page.getByTestId('toast-action').click();
	await expect(deleteNew).toHaveCount(1);
	await expect(deleteCurve).toHaveCount(3);
});

test('deleting a ring right after leaving a playing timeline offers Undo, which brings it back', async ({
	page
}) => {
	await seed(page);
	await page.getByTestId('ring-menu-0').click();
	await page.getByTestId('ring-duplicate-0').click();
	await expect(page.getByTestId('ring-row-1')).toBeVisible();
	await expect(page.getByTestId('history-undo')).toBeEnabled();

	await page.getByTestId('nav-animate').click();
	await page.getByTestId('timeline-play').click();
	await expect(page.getByTestId('history-undo')).toBeDisabled();
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('history-undo')).toBeEnabled();

	await page.getByTestId('ring-menu-1').click();
	await page.getByTestId('ring-delete-1').click();
	await expect(page.getByTestId('ring-row-1')).toHaveCount(0);
	await page.getByTestId('toast-action').click();
	await expect(page.getByTestId('ring-row-1')).toBeVisible();
});
