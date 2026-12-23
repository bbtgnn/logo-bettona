import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { previewPresenter } from './preview-presenter.svelte';
import ExportSection from './ExportSection.svelte';
import { colorMode } from '$lib/state/composition';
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

	it('Export SVG and PNG pass the saved include flag', async () => {
		const svg = vi.spyOn(previewPresenter, 'exportSvg').mockImplementation(() => {});
		const png = vi.spyOn(previewPresenter, 'exportPng').mockImplementation(() => {});
		try {
			setIncludeBackground(false);
			render(ExportSection);
			await userEvent.click(page.getByRole('button', { name: 'Export SVG' }));
			expect(svg).toHaveBeenCalledWith({ includeBackground: false });
			await userEvent.click(page.getByRole('button', { name: 'Export PNG' }));
			expect(png).toHaveBeenCalledWith({ includeBackground: false });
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
