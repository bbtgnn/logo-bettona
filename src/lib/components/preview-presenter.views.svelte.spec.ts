import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { RenderInput } from '$lib/geometry/render-pipeline';
import { composition } from '$lib/state/composition';
import { setFreeRatio } from '$lib/state/tela.svelte';
import { setLayerEnabled } from '$lib/state/animation';
import { setLiveTile } from '$lib/state/kaleidoscope.svelte';
import { layout, setLayoutMode, setSingleOffsetX, setSingleSize } from '$lib/state/layout.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { editCurve } from '$lib/state/curve-links';
import { pathLibrary } from '$lib/state/path-library';
import type { Path } from '$lib/types';

const SHAPE: Path = {
	cmds: ['M', 'L', 'L', 'L', 'Z'],
	crds: [0, 0, 100, 0, 100, 50, 0, 50]
};
// As many points, another outline.
const EDITED: Path = { ...SHAPE, crds: [0, 0, 100, 20, 90, 70, 10, 50] };

let inputs: RenderInput[] = [];

vi.mock('$lib/geometry/render-pipeline', async () => {
	const actual = await vi.importActual<typeof import('$lib/geometry/render-pipeline')>(
		'$lib/geometry/render-pipeline'
	);
	return {
		...actual,
		createRenderPipeline: () => {
			const pipeline = actual.createRenderPipeline();
			return {
				...pipeline,
				render: (input: RenderInput) => {
					inputs.push(input);
					return pipeline.render(input);
				}
			};
		}
	};
});

import { createPreviewPresenter, type PreviewView } from './preview-presenter.svelte';

function mountWithView(initial: PreviewView) {
	const canvas = document.createElement('canvas');
	canvas.width = 600;
	canvas.height = 600;
	document.body.appendChild(canvas);
	let view = $state(initial);
	let detach: (() => void) | undefined;
	const disposeRoot = $effect.root(() => {
		detach = createPreviewPresenter().attach(canvas, () => view);
	});
	flushSync();
	return {
		canvas,
		setView(next: PreviewView) {
			view = next;
			flushSync();
		},
		cleanup() {
			detach?.();
			disposeRoot();
			canvas.remove();
		}
	};
}

async function frames(n: number) {
	for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
}

describe('preview-presenter views', () => {
	let mounted: ReturnType<typeof mountWithView> | undefined;

	beforeEach(() => {
		inputs = [];
		setFreeRatio('1:1');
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
		mounted?.cleanup();
		mounted = undefined;
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setLayoutMode('single');
	});

	it.each(['mark', 'layout'] as const)(
		'the %s view leaves audio out and keeps the morph',
		(view) => {
			setLayerEnabled('audioBars', true);
			setLayerEnabled('audioZones', true);
			mounted = mountWithView(view);
			const input = inputs.at(-1)!;
			expect(input.ignoreWave).toBe(true);
			expect(input.ignoreZoneDrive).toBe(true);
			expect(input.ignoreMorph ?? false).toBe(false);
			expect(input.restFit).toBeUndefined();
		}
	);

	it('only the layout and animation views place the mark', () => {
		const saved = { ...layout.single };
		setSingleSize(0.5);
		setSingleOffsetX(0.3);
		try {
			mounted = mountWithView('mark');
			expect(inputs.at(-1)!.placement).toBeUndefined();
			mounted.setView('layout');
			flushSync();
			expect(inputs.at(-1)!.placement).toEqual({ size: 0.5, offsetX: 0.3, offsetY: 0 });
			mounted.setView('animation');
			flushSync();
			expect(inputs.at(-1)!.placement).toEqual({ size: 0.5, offsetX: 0.3, offsetY: 0 });
		} finally {
			Object.assign(layout.single, saved);
		}
	});

	it("the animation view keeps today's audio rendering", () => {
		setLayerEnabled('audioZones', true);
		mounted = mountWithView('animation');
		const input = inputs.at(-1)!;
		expect(input.ignoreMorph).toBe(true);
		expect(input.restFit).toEqual({ fraction: 0.45 });
		expect(input.ignoreWave ?? false).toBe(false);
		expect(input.ignoreZoneDrive ?? false).toBe(false);
	});

	it('the kaleidoscope tile follows the view too', async () => {
		setLayerEnabled('audioZones', true);
		setLayoutMode('kaleidoscope');
		mounted = mountWithView('animation');
		await frames(2);
		expect(inputs.at(-1)!.restFit).toEqual({ fraction: 0.45 });
		mounted.setView('layout');
		await frames(2);
		expect(inputs.at(-1)!.restFit).toBeUndefined();
		expect(inputs.at(-1)!.ignoreZoneDrive).toBe(true);
	});

	it('editing a curve redraws the rings that use it', () => {
		mounted = mountWithView('layout');
		const plain = mounted.canvas.toDataURL();
		expect(inputs.at(-1)!.composition.rings[0].templatePath).toEqual(SHAPE);
		const renders = inputs.length;

		editCurve('curve', EDITED);
		flushSync();
		expect(inputs.length).toBeGreaterThan(renders);
		expect(inputs.at(-1)!.composition.rings[0].templatePath).toEqual(EDITED);
		expect(mounted.canvas.toDataURL()).not.toBe(plain);
	});

	it('editing a curve redraws the still kaleidoscope tile', async () => {
		setLiveTile(false);
		setLayoutMode('kaleidoscope');
		mounted = mountWithView('layout');
		await frames(3);
		const before = mounted.canvas.toDataURL();
		const renders = inputs.length;
		// A still tile is drawn once, not at every frame.
		await frames(3);
		expect(inputs).toHaveLength(renders);

		editCurve('curve', EDITED);
		flushSync();
		expect(inputs).toHaveLength(renders + 1);
		expect(inputs.at(-1)!.composition.rings[0].templatePath).toEqual(EDITED);
		await frames(3);
		expect(mounted.canvas.toDataURL()).not.toBe(before);
	});

	it('the mark view never paints the kaleidoscope', async () => {
		mounted = mountWithView('mark');
		await frames(2);
		const plain = mounted.canvas.toDataURL();

		setLayoutMode('kaleidoscope');
		flushSync();
		await frames(3);
		expect(mounted.canvas.toDataURL()).toBe(plain);

		mounted.setView('layout');
		await frames(3);
		expect(mounted.canvas.toDataURL()).not.toBe(plain);

		mounted.setView('mark');
		await frames(3);
		expect(mounted.canvas.toDataURL()).toBe(plain);
	});

	it('the flat drawing takes the canvas box back from the kaleidoscope', () => {
		setFreeRatio('16:9');
		setLayoutMode('kaleidoscope');
		mounted = mountWithView('layout');
		const box = () => [mounted!.canvas.style.width, mounted!.canvas.style.height];
		expect(box()).toEqual(['600px', '338px']);

		mounted.setView('mark');
		setFreeRatio('1:1');
		flushSync();
		expect(box()).toEqual(['600px', '600px']);
	});
});
