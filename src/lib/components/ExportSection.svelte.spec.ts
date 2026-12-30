import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { previewPresenter } from './preview-presenter.svelte';
import ExportSection from './ExportSection.svelte';
import { colorMode } from '$lib/state/composition';
import { exportStatus } from '$lib/state/export-status.svelte';
import { background, setBackgroundColor, setIncludeBackground } from '$lib/state/background.svelte';
import {
	setDestination,
	setDpi,
	setOrientation,
	setPrintFormat,
	setScreenFormat
} from '$lib/state/tela.svelte';

describe('ExportSection', () => {
	let originalColorMode: (typeof colorMode)['mode'];
	let originalBackgroundColor: string;
	let originalInclude: boolean;

	beforeEach(async () => {
		originalColorMode = colorMode.mode;
		originalBackgroundColor = background.color;
		originalInclude = background.include;
		setIncludeBackground(true);
		switchLocale('en');
		await page.viewport(1280, 800);
	});

	afterEach(() => {
		colorMode.mode = originalColorMode;
		setBackgroundColor(originalBackgroundColor);
		setIncludeBackground(originalInclude);
		exportStatus.preparing = null;
		setDestination('screen');
		setScreenFormat('post-square');
	});

	it('renders SVG/PNG buttons, without resolution or background controls', async () => {
		render(ExportSection);
		await expect.element(page.getByRole('button', { name: 'Export SVG' })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Export PNG' })).toBeInTheDocument();
		expect(page.getByLabelText('Resolution').query()).toBeNull();
		expect(page.getByLabelText('Include background').query()).toBeNull();
		expect(page.getByLabelText('Background color').query()).toBeNull();
	});

	it.each([[true], [false]])('both buttons follow Include background: %s', async (include) => {
		const svg = vi.spyOn(previewPresenter, 'svgFile').mockReturnValue(null);
		const png = vi.spyOn(previewPresenter, 'pngFile').mockResolvedValue(null);
		try {
			setIncludeBackground(include);
			render(ExportSection);
			await userEvent.click(page.getByRole('button', { name: 'Export SVG' }));
			await vi.waitFor(() => expect(svg).toHaveBeenCalledWith({ includeBackground: include }));
			await userEvent.click(page.getByRole('button', { name: 'Export PNG' }));
			await vi.waitFor(() => expect(png).toHaveBeenCalledWith({ includeBackground: include }));
		} finally {
			svg.mockRestore();
			png.mockRestore();
		}
	});

	it.each([
		['png', 'Export SVG', 'Export PNG'],
		['svg', 'Export PNG', 'Export SVG']
	] as const)(
		'while the %s is made its button says so, and both are off',
		async (kind, other, own) => {
			render(ExportSection);
			exportStatus.preparing = kind;
			await expect.element(page.getByRole('button', { name: 'Preparing…' })).toBeDisabled();
			await expect.element(page.getByRole('button', { name: other })).toBeDisabled();
			expect(page.getByRole('button', { name: own }).query()).toBeNull();
			exportStatus.preparing = null;
			await expect.element(page.getByRole('button', { name: own })).toBeEnabled();
		}
	);

	it('gives the focus back to the button that was pressed', async () => {
		const png = vi.spyOn(previewPresenter, 'pngFile').mockResolvedValue(new Blob(['x']));
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		try {
			render(ExportSection);
			const button = page.getByRole('button', { name: 'Export PNG' });
			await userEvent.click(button);
			await vi.waitFor(() => expect(click).toHaveBeenCalledOnce());
			await expect.element(button).toHaveFocus();
		} finally {
			png.mockRestore();
			click.mockRestore();
		}
	});

	it('sums up a screen tela in px', async () => {
		setScreenFormat('post-portrait');
		render(ExportSection);
		await expect.element(page.getByText('PNG 1080 × 1350 px · SVG')).toBeInTheDocument();
	});

	it('sums up a print tela with the SVG in mm', async () => {
		setDestination('print');
		setPrintFormat('a4');
		setOrientation('portrait');
		setDpi(300);
		render(ExportSection);
		await expect
			.element(page.getByText('PNG 2480 × 3508 px · SVG 210 × 297 mm'))
			.toBeInTheDocument();
	});
});
