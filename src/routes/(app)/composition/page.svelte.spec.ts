import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CompositionPage from './+page.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { setKaleidoscopeEnabled } from '$lib/state/kaleidoscope.svelte';

describe('Composition page', () => {
	beforeEach(async () => {
		switchLocale('en');
		await page.viewport(1280, 800);
	});

	it('renders the Canvas panel with the aspect-ratio control', async () => {
		render(CompositionPage);

		await expect.element(page.getByText('Canvas', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByLabelText('Aspect ratio')).toBeInTheDocument();
	});

	it('renders the layout switch and gates the kaleidoscope panel on mode', async () => {
		setKaleidoscopeEnabled(false);
		render(CompositionPage);

		await expect.element(page.getByRole('button', { name: 'Poster' })).toBeInTheDocument();
		expect(page.getByLabelText('Sectors', { exact: true }).query()).toBeNull();

		await userEvent.click(page.getByRole('button', { name: 'Kaleidoscope' }));
		await expect.element(page.getByLabelText('Sectors', { exact: true })).toBeInTheDocument();
	});

	it('disables the aspect select when a print format is chosen and shows orientation', async () => {
		const { setPrintFormat } = await import('$lib/state/composition');
		setPrintFormat(null);
		render(CompositionPage);

		const aspect = page.getByLabelText('Aspect ratio');
		await expect.element(aspect).toBeInTheDocument();
		expect((aspect.element() as HTMLSelectElement).disabled).toBe(false);

		await userEvent.selectOptions(page.getByLabelText('Print format'), 'a4');
		expect((aspect.element() as HTMLSelectElement).disabled).toBe(true);
		await expect.element(page.getByLabelText('Orientation')).toBeInTheDocument();

		setPrintFormat(null);
	});
	it('shows Background between the layout and Export', async () => {
		setKaleidoscopeEnabled(false);
		render(CompositionPage);
		await expect.element(page.getByText('Background', { exact: true })).toBeInTheDocument();
		const order = ['Canvas', 'Background', 'Export'].map((name) =>
			page.getByText(name, { exact: true }).element()
		);
		const layout = page.getByRole('button', { name: 'Poster' }).element();
		const follows = (a: Element, b: Element) =>
			Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
		expect(follows(order[0], layout)).toBe(true);
		expect(follows(layout, order[1])).toBe(true);
		expect(follows(order[1], order[2])).toBe(true);
	});
});
