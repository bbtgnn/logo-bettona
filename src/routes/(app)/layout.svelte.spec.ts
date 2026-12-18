import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const goto = vi.hoisted(() => vi.fn());
vi.mock('$app/navigation', async (original) => ({
	...(await original<typeof import('$app/navigation')>()),
	goto
}));
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import Layout from './+layout.svelte';
import { resolve } from '$app/paths';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';

const emptyChildren = createRawSnippet(() => ({ render: () => '<span></span>' }));

describe('(app) shell layout', () => {
	beforeEach(async () => {
		// The shadcn Sidebar renders an off-canvas Sheet (closed by default) below the
		// `md` breakpoint, which would hide sidebar content from the DOM entirely.
		// Force a desktop-sized viewport so the sidebar's inline content renders.
		await page.viewport(1280, 800);
	});

	it('renders the workspace nav and the persistent canvas wrapper', async () => {
		render(Layout, { props: { children: emptyChildren } });
		await expect.element(page.getByTestId('workspace-nav')).toBeInTheDocument();
		await expect.element(page.getByTestId('app-canvas')).toBeInTheDocument();
	});

	it('renders the section nav inside the sidebar', async () => {
		render(Layout, { props: { children: emptyChildren } });
		const sidebar = page.getByTestId('sidebar-content');
		await expect.element(sidebar.getByTestId('workspace-nav')).toBeInTheDocument();
	});

	describe('empty mark', () => {
		/** The canvas stays mounted while the doors show: it is hidden, not removed. */
		const canvasHidden = () =>
			page.getByTestId('app-canvas').element().querySelector('canvas')?.closest('[hidden]') != null;

		it('an empty mark shows the two doors instead of the canvas', async () => {
			switchLocale('en');
			project([]);
			render(Layout, { props: { children: emptyChildren } });
			const doors = page.getByTestId('app-canvas').getByTestId('empty-mark');
			await expect.element(doors).toBeInTheDocument();
			await expect
				.element(doors.getByTestId('empty-mark-choose-curve'))
				.toHaveTextContent('Choose a curve');
			await expect.element(doors.getByText('the first becomes Ring 1')).toBeInTheDocument();
			expect(canvasHidden()).toBe(true);
		});

		it('Choose a curve goes to Paths', async () => {
			project([]);
			goto.mockClear();
			render(Layout, { props: { children: emptyChildren } });
			await page.getByTestId('empty-mark-choose-curve').click();
			expect(goto).toHaveBeenCalledWith(resolve('/paths'));
		});

		it('with rings the canvas is back', async () => {
			project([ring('a', 'builtin-0')]);
			render(Layout, { props: { children: emptyChildren } });
			await expect.element(page.getByTestId('app-canvas')).toBeInTheDocument();
			expect(page.getByTestId('empty-mark').query()).toBeNull();
			expect(canvasHidden()).toBe(false);
		});
	});
});
