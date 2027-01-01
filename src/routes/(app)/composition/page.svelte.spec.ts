import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CompositionPage from './+page.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { setLayoutMode } from '$lib/state/layout.svelte';

describe('Composition page', () => {
	beforeEach(async () => {
		switchLocale('en');
		await page.viewport(1280, 800);
	});

	it('renders the Canvas panel with its destination', async () => {
		render(CompositionPage);

		await expect.element(page.getByText('Canvas', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByRole('group', { name: 'Destination' })).toBeInTheDocument();
	});

	it('renders the layout switch and gates the kaleidoscope panel on mode', async () => {
		setLayoutMode('single');
		render(CompositionPage);

		await expect.element(page.getByRole('button', { name: 'Single' })).toBeInTheDocument();
		expect(page.getByRole('spinbutton', { name: 'Sectors', exact: true }).query()).toBeNull();

		await userEvent.click(page.getByRole('button', { name: 'Kaleidoscope' }));
		await expect
			.element(page.getByRole('spinbutton', { name: 'Sectors', exact: true }))
			.toBeInTheDocument();
	});

	it('the Tela switches to the print controls', async () => {
		const { setDestination } = await import('$lib/state/tela.svelte');
		setDestination('screen');
		render(CompositionPage);

		await expect.element(page.getByLabelText('Format')).toBeInTheDocument();
		expect(page.getByLabelText('Resolution').query()).toBeNull();
		await userEvent.click(page.getByRole('button', { name: 'Print' }));
		await expect.element(page.getByLabelText('Resolution')).toBeInTheDocument();
		await expect.element(page.getByTestId('tela-orientation-portrait')).toBeInTheDocument();

		setDestination('screen');
	});
	it('shows Background between the layout and Export', async () => {
		setLayoutMode('single');
		render(CompositionPage);
		await expect.element(page.getByText('Background', { exact: true })).toBeInTheDocument();
		const order = ['Canvas', 'Background', 'Export'].map((name) =>
			page.getByText(name, { exact: true }).element()
		);
		const layout = page.getByRole('button', { name: 'Single' }).element();
		const follows = (a: Element, b: Element) =>
			Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
		expect(follows(order[0], layout)).toBe(true);
		expect(follows(layout, order[1])).toBe(true);
		expect(follows(order[1], order[2])).toBe(true);
	});
});
