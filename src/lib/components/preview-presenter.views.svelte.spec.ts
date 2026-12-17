import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { RenderInput } from '$lib/geometry/render-pipeline';
import { composition, setAspectRatio } from '$lib/state/composition';
import { setLayerEnabled } from '$lib/state/animation';
import { setKaleidoscopeEnabled } from '$lib/state/kaleidoscope.svelte';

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
		setAspectRatio('1:1');
		composition.rings = [
			{
				id: 'test-ring',
				color: '#000000',
				templatePath: { cmds: ['M', 'L', 'L', 'L', 'Z'], crds: [0, 0, 100, 0, 100, 50, 0, 50] },
				secondaryTemplatePath: null,
				morphT: 0,
				ringHeight: 0.25
			}
		];
	});

	afterEach(() => {
		mounted?.cleanup();
		mounted = undefined;
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setKaleidoscopeEnabled(false);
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
		setKaleidoscopeEnabled(true);
		mounted = mountWithView('animation');
		await frames(2);
		expect(inputs.at(-1)!.restFit).toEqual({ fraction: 0.45 });
		mounted.setView('layout');
		await frames(2);
		expect(inputs.at(-1)!.restFit).toBeUndefined();
		expect(inputs.at(-1)!.ignoreZoneDrive).toBe(true);
	});

	it('the mark view never paints the kaleidoscope', async () => {
		mounted = mountWithView('mark');
		await frames(2);
		const plain = mounted.canvas.toDataURL();

		setKaleidoscopeEnabled(true);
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
		setAspectRatio('16:9');
		setKaleidoscopeEnabled(true);
		mounted = mountWithView('layout');
		const box = () => [mounted!.canvas.style.width, mounted!.canvas.style.height];
		expect(box()).toEqual(['600px', '338px']);

		mounted.setView('mark');
		setAspectRatio('1:1');
		flushSync();
		expect(box()).toEqual(['600px', '600px']);
	});
});
