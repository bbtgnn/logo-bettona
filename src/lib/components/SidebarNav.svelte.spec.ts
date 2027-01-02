import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import SidebarNav from './SidebarNav.svelte';

describe('SidebarNav', () => {
	it('names the section of rings and curves "Marchio"', async () => {
		switchLocale('it');
		render(SidebarNav);
		await expect.element(page.getByTestId('nav-editor')).toHaveTextContent('Marchio');
		switchLocale('en');
	});

	it('renders the three section tabs with hrefs in order', async () => {
		render(SidebarNav);
		await expect.element(page.getByTestId('nav-editor')).toHaveAttribute('href', '/editor');
		await expect
			.element(page.getByTestId('nav-composition'))
			.toHaveAttribute('href', '/composition');
		await expect.element(page.getByTestId('nav-animate')).toHaveAttribute('href', '/animate');
		const links = Array.from(document.querySelectorAll('a[data-testid^="nav-"]'));
		expect(links.map((l) => l.getAttribute('data-testid'))).toEqual([
			'nav-editor',
			'nav-composition',
			'nav-animate'
		]);
	});
});
