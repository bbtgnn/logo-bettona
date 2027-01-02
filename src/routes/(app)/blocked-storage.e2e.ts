import { expect, test } from '@playwright/test';

test('the app opens and works with browser storage blocked', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await page.addInitScript(() => {
		const deny = () => {
			throw new DOMException('denied', 'SecurityError');
		};
		for (const method of ['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const) {
			Storage.prototype[method] = deny as never;
		}
	});
	await page.goto('/editor');
	await page.getByTestId('curve-tile-builtin-0').click();
	await expect(page.getByTestId('ring-row-0')).toBeVisible();
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('nav-composition')).toHaveAttribute('aria-current', 'page');
	expect(errors).toEqual([]);
});
