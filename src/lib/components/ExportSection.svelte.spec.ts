import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { previewPresenter } from './preview-presenter.svelte';
import ExportSection from './ExportSection.svelte';
import { colorMode } from '$lib/state/composition';
import { background, setBackgroundColor, setIncludeBackground } from '$lib/state/background.svelte';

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
	});

	it('renders SVG/PNG buttons and resolution, without the background controls', async () => {
		render(ExportSection);
		await expect.element(page.getByRole('button', { name: 'Export SVG' })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Export PNG' })).toBeInTheDocument();
		await expect.element(page.getByLabelText('Resolution')).toBeInTheDocument();
		expect(page.getByLabelText('Include background').query()).toBeNull();
		expect(page.getByLabelText('Background color').query()).toBeNull();
	});

	it('Export SVG and PNG pass the saved include flag', async () => {
		const svg = vi.spyOn(previewPresenter, 'exportSvg').mockImplementation(() => {});
		const png = vi.spyOn(previewPresenter, 'exportPng').mockImplementation(() => {});
		try {
			setIncludeBackground(false);
			render(ExportSection);
			await userEvent.click(page.getByRole('button', { name: 'Export SVG' }));
			expect(svg).toHaveBeenCalledWith({ includeBackground: false });
			await userEvent.click(page.getByRole('button', { name: 'Export PNG' }));
			expect(png).toHaveBeenCalledWith(expect.objectContaining({ includeBackground: false }));
		} finally {
			svg.mockRestore();
			png.mockRestore();
		}
	});

	it('Export SVG calls the shared presenter with the include-background flag', async () => {
		const spy = vi.spyOn(previewPresenter, 'exportSvg').mockImplementation(() => {});
		try {
			render(ExportSection);
			await userEvent.click(page.getByRole('button', { name: 'Export SVG' }));
			expect(spy).toHaveBeenCalledWith({ includeBackground: true });
		} finally {
			spy.mockRestore();
		}
	});

	it('Export PNG passes the selected scale', async () => {
		const spy = vi.spyOn(previewPresenter, 'exportPng').mockImplementation(() => {});
		try {
			render(ExportSection);
			await userEvent.selectOptions(page.getByLabelText('Resolution'), '2');
			await userEvent.click(page.getByRole('button', { name: 'Export PNG' }));
			expect(spy).toHaveBeenCalledWith(
				expect.objectContaining({ includeBackground: true, scale: 2 })
			);
		} finally {
			spy.mockRestore();
		}
	});

	it('under a print format, shows DPI + computed pixels and exports at paper size', async () => {
		const { setPrintFormat, setPrintOrientation } = await import('$lib/state/composition');
		const spy = vi.spyOn(previewPresenter, 'exportPng').mockImplementation(() => {});
		setPrintFormat('a4');
		setPrintOrientation('portrait');
		try {
			render(ExportSection);
			// DPI presets replace the scale multiplier.
			await userEvent.selectOptions(page.getByLabelText('Resolution'), '300');
			await expect.element(page.getByText('2480 × 3508 px')).toBeInTheDocument();

			await userEvent.click(page.getByRole('button', { name: 'Export PNG' }));
			expect(spy).toHaveBeenCalledWith(
				expect.objectContaining({ size: { width: 2480, height: 3508 } })
			);
		} finally {
			spy.mockRestore();
			setPrintFormat(null);
		}
	});
});
