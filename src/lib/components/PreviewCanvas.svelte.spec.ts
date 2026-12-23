import type paper from 'paper';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { RenderInput } from '$lib/geometry/render-pipeline';
import { composition, colorMode } from '$lib/state/composition';
import { setFreeRatio } from '$lib/state/tela.svelte';
import { background, setBackgroundColor } from '$lib/state/background.svelte';
import { animationState, setAnimationDurationSec } from '$lib/state/animation';
import { setKaleidoscopeEnabled } from '$lib/state/kaleidoscope.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary } from '$lib/state/path-library';
import type { Path } from '$lib/types';

const SHAPE: Path = {
	cmds: ['M', 'L', 'L', 'L', 'Z'],
	crds: [0, 0, 100, 0, 100, 50, 0, 50]
};

let lastRenderedScope: paper.PaperScope | undefined;
let lastRenderInput: RenderInput | undefined;
let renderCallCount = 0;
let disposeCallCount = 0;

vi.mock('$lib/geometry/render-pipeline', async () => {
	const actual = await vi.importActual<typeof import('$lib/geometry/render-pipeline')>(
		'$lib/geometry/render-pipeline'
	);

	return {
		...actual,
		createRenderPipeline: () => {
			const pipeline = actual.createRenderPipeline();
			return {
				render: (input: RenderInput) => {
					renderCallCount += 1;
					lastRenderedScope = input.scope;
					lastRenderInput = input;
					return pipeline.render(input);
				},
				dispose: () => {
					disposeCallCount += 1;
					pipeline.dispose();
				}
			};
		}
	};
});

import PreviewCanvas from './PreviewCanvas.svelte';

describe('PreviewCanvas.svelte', () => {
	let originalBackground: string;
	let originalComposition: {
		baseRadius: number;
		ringIncrement: number;
		rings: typeof composition.rings;
		monochromePalettes: typeof composition.monochromePalettes;
		fullPalettes: typeof composition.fullPalettes;
	};

	beforeEach(() => {
		switchLocale('en');
		originalBackground = background.color;
		lastRenderedScope = undefined;
		lastRenderInput = undefined;
		renderCallCount = 0;
		disposeCallCount = 0;
		originalComposition = {
			baseRadius: composition.baseRadius,
			ringIncrement: composition.ringIncrement,
			rings: composition.rings.map((ring) => ({ ...ring })),
			monochromePalettes: composition.monochromePalettes.map((palette) => ({ ...palette })),
			fullPalettes: composition.fullPalettes.map((palette) => ({ colors: [...palette.colors] }))
		};

		composition.baseRadius = 100;
		composition.ringIncrement = 50;
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'curve', name: 'Forma', createdAt: 1, path: SHAPE }
		]);
		composition.rings = [
			{
				id: 'test-ring',
				color: '#000000',
				curveId: 'curve',
				arrivalCurveId: null,
				morphT: 0,
				ringHeightOverride: 0.25
			}
		];
	});

	afterEach(() => {
		composition.baseRadius = originalComposition.baseRadius;
		composition.ringIncrement = originalComposition.ringIncrement;
		composition.rings = originalComposition.rings;
		composition.monochromePalettes = originalComposition.monochromePalettes;
		composition.fullPalettes = originalComposition.fullPalettes;
		setBackgroundColor(originalBackground);
	});

	it('delegates preview rendering through pipeline and draws content', async () => {
		expect(() => render(PreviewCanvas)).not.toThrow();

		await vi.waitFor(() => {
			expect(lastRenderedScope).toBeDefined();
			expect(lastRenderedScope?.project.activeLayer.children.length).toBeGreaterThan(0);
		});
	});

	it('re-renders through pipeline when composition changes', async () => {
		render(PreviewCanvas);

		await vi.waitFor(() => {
			expect(renderCallCount).toBeGreaterThanOrEqual(1);
		});

		const initialCount = renderCallCount;
		composition.baseRadius = composition.baseRadius + 20;

		await vi.waitFor(() => {
			expect(renderCallCount).toBeGreaterThan(initialCount);
			expect(lastRenderInput?.composition.baseRadius).toBe(composition.baseRadius);
		});
	});

	it('disposes pipeline on unmount', async () => {
		const view = render(PreviewCanvas);

		await vi.waitFor(() => {
			expect(renderCallCount).toBeGreaterThanOrEqual(1);
		});

		view.unmount();
		expect(disposeCallCount).toBe(1);
	});

	it('shows the Export animation button only on the animate surface', async () => {
		const { rerender } = render(PreviewCanvas);
		expect(page.getByRole('button', { name: 'Export animation' }).query()).toBeNull();

		await rerender({ view: 'animation' });
		await expect
			.element(page.getByRole('button', { name: 'Export animation' }))
			.toBeInTheDocument();
	});

	it('export reads the shared animation duration (no separate export-duration field)', async () => {
		setAnimationDurationSec(7);
		render(PreviewCanvas);
		expect(page.getByLabelText('Durata (s)', { exact: true }).query()).toBeNull();
		expect(animationState.durationSec).toBe(7);
	});

	it('paints the composition background rect behind the rings in flat mode', async () => {
		setBackgroundColor('#112233');

		render(PreviewCanvas);

		await vi.waitFor(() => {
			expect(lastRenderedScope).toBeDefined();
			const children = lastRenderedScope!.project.activeLayer.children;
			const bg = children.find((c) => c.name === 'preview-background');
			expect(bg).toBeDefined();
			// back-most item
			expect(children.indexOf(bg!)).toBe(0);
			expect((bg as paper.Path).fillColor?.toCSS(true)).toBe('#112233');
		});
	});

	it('follows the composition background, not the palette', async () => {
		setBackgroundColor('#112233');
		const backgroundRect = () =>
			lastRenderedScope!.project.activeLayer.children.find(
				(c) => c.name === 'preview-background'
			) as paper.Path | undefined;

		render(PreviewCanvas);
		await vi.waitFor(() => expect(backgroundRect()?.fillColor?.toCSS(true)).toBe('#112233'));

		setBackgroundColor('#445566');
		await vi.waitFor(() => expect(backgroundRect()?.fillColor?.toCSS(true)).toBe('#445566'));

		composition.monochromePalettes = [
			{ primary: '#000000', secondary: '#ffffff', background: '#778899' }
		];
		colorMode.palette = 0;
		flushSync();
		expect(backgroundRect()?.fillColor?.toCSS(true)).toBe('#445566');
	});

	it('keeps the canvas CSS box in the aspect ratio under kaleidoscope mode (no stretch)', async () => {
		setKaleidoscopeEnabled(true);
		setFreeRatio('16:9');
		try {
			render(PreviewCanvas);
			await vi.waitFor(() => {
				const canvas = document.querySelector('canvas') as HTMLCanvasElement;
				expect(canvas).toBeTruthy();
				const w = parseFloat(canvas.style.width);
				const h = parseFloat(canvas.style.height);
				expect(w).toBeGreaterThan(0);
				expect(h).toBeGreaterThan(0);
				expect(w / h).toBeCloseTo(16 / 9, 1);
			});
		} finally {
			setKaleidoscopeEnabled(false);
			setFreeRatio('1:1');
		}
	});
});
