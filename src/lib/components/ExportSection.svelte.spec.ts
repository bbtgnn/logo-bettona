import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { previewPresenter } from './preview-presenter.svelte';
import ExportSection from './ExportSection.svelte';
import { animationState, scrubTo, setAnimationDurationSec } from '$lib/state/animation';
import { colorMode, composition } from '$lib/state/composition';
import { exportStatus } from '$lib/state/export-status.svelte';
import { project, ring, track } from '$lib/state/fixtures/curve-project';
import { keyframes } from '$lib/state/keyframes.svelte';
import { setLayoutMode } from '$lib/state/layout.svelte';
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
		project([ring('a', 'builtin-1', 'builtin-0')]); // first: it undoes everything
		setIncludeBackground(true);
		setAnimationDurationSec(3);
		scrubTo(0);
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
		setLayoutMode('single');
		scrubTo(0);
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

	it('says layout and background', async () => {
		setLayoutMode('pattern');
		setBackgroundColor('#3366cc');
		render(ExportSection);
		const contents = page.getByTestId('export-contents');
		await expect.element(contents).toHaveTextContent('Pattern · background #3366CC');
		setIncludeBackground(false);
		await expect.element(contents).toHaveTextContent('Pattern · no background');
		switchLocale('it');
		setLayoutMode('kaleidoscope');
		await expect.element(contents).toHaveTextContent('Caleidoscopio · senza sfondo');
	});

	describe('which frame comes out', () => {
		const line = () => page.getByText(/^Frame at/);
		const toStart = () => page.getByRole('button', { name: 'Go to the start' });
		function animated() {
			keyframes.addKeyframe(track('a'), { time: 0, value: 0 });
			keyframes.addKeyframe(track('a'), { time: 1, value: 1 });
			keyframes.setTrackEnabled(track('a'), true);
			scrubTo(0.4);
		}

		it('says it, and goes back to the start', async () => {
			animated();
			render(ExportSection);
			await expect.element(line()).toHaveTextContent('Frame at 1.2 s of the animation.');
			await userEvent.click(toStart());
			await expect.element(line()).not.toBeInTheDocument();
			expect(animationState.progress).toBe(0);
			// The button went away with its line: the keyboard goes on from the next one.
			await expect.element(page.getByRole('button', { name: 'Export SVG' })).toHaveFocus();
		});

		it('writes the time in the language of the app', async () => {
			animated();
			switchLocale('it');
			render(ExportSection);
			await expect.element(page.getByText("Fotogramma a 1,2 s dell'animazione.")).toBeVisible();
		});

		it('says nothing when nothing is animated', async () => {
			scrubTo(0.4);
			render(ExportSection);
			await expect.element(page.getByTestId('export-contents')).toBeInTheDocument();
			expect(line().query()).toBeNull();
		});

		it('goes back to where Stop does with a track that starts later', async () => {
			animated();
			keyframes.setTrackInPoint(track('a'), 1 / 3);
			render(ExportSection);
			await userEvent.click(toStart());
			await expect.element(line()).not.toBeInTheDocument();
			expect(animationState.progress).toBe(0);
			expect(composition.rings[0].morphT).toBeCloseTo(1 / 3, 6); // the first frame of a video too
		});
	});

	it('an empty mark cannot be exported, and it says why', async () => {
		composition.rings = [];
		render(ExportSection);
		const buttons = ['Export SVG', 'Export PNG'].map((name) => page.getByRole('button', { name }));
		const reason = page.getByText('The mark is empty: add a ring in Rings.');
		await expect.element(reason).toBeVisible();
		for (const button of buttons) await expect.element(button).toBeDisabled();
		composition.rings = [ring('a', 'builtin-1')];
		for (const button of buttons) await expect.element(button).toBeEnabled();
		await expect.element(reason).not.toBeInTheDocument();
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
