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
	await page.goto('/paths');
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('nav-editor')).toHaveAttribute('aria-current', 'page');
	expect(errors).toEqual([]);
});
