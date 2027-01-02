import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { RenderInput } from '$lib/geometry/render-pipeline';
import { composition } from '$lib/state/composition';
import { setFreeRatio } from '$lib/state/tela.svelte';
import {
	animationState,
	setCombineMorph,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from '$lib/state/animation';
import { exportStatus } from '$lib/state/export-status.svelte';
import { showArrivalOf } from '$lib/state/selection.svelte';
import { kaleidoscope, setFollowAudio } from '$lib/state/kaleidoscope.svelte';
import { layout, setLayoutMode, setSingleOffsetX, setSingleSize } from '$lib/state/layout.svelte';
import { background } from '$lib/state/background.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { editCurve } from '$lib/state/curve-links';
import { pathLibrary } from '$lib/state/path-library';
import type { Path } from '$lib/types';
import { DEFAULT_PATTERN, type PatternParams } from '$lib/geometry/pattern';
import { pixelsOf, repeatsEvery } from './fixtures/pixels';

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
	let longSide = $state(600);
	let detach: (() => void) | undefined;
	const disposeRoot = $effect.root(() => {
		detach = createPreviewPresenter().attach(
			canvas,
			() => view,
			() => longSide
		);
	});
	flushSync();
	return {
		canvas,
		setLongSide(next: number) {
			longSide = next;
			flushSync();
		},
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
		setLayerEnabled('morph', true);
		setCombineMorph(false);
		setFollowAudio(true);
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
		expect(input.ignoreZoneDrive ?? false).toBe(false);
	});

	it('draws only the effects that are on: in pause one switched off leaves its last pose', () => {
		setLayerEnabled('audioZones', true);
		mounted = mountWithView('animation');
		expect(inputs.at(-1)!.ignoreWave).toBe(true);
		setLayerEnabled('audioBars', true);
		flushSync();
		expect(inputs.at(-1)!.ignoreWave).toBe(false);
		setLayerEnabled('audioZones', false);
		flushSync();
		expect(inputs.at(-1)!).toMatchObject({ ignoreWave: false, ignoreZoneDrive: true });
	});

	it('combined, the morph and the audio are drawn together', () => {
		setLayerEnabled('audioZones', true);
		setCombineMorph(true);
		mounted = mountWithView('animation');
		const input = inputs.at(-1)!;
		expect(input.ignoreMorph ?? false).toBe(false);
		expect(input.restFit).toEqual({ fraction: 0.45 });
		expect(input.ignoreZoneDrive ?? false).toBe(false);
	});

	it.each(['mark', 'layout', 'animation'] as const)(
		'with the morph off the %s view shows the starting shape',
		(view) => {
			setLayerEnabled('morph', false);
			setCombineMorph(true);
			mounted = mountWithView(view);
			expect(inputs.at(-1)!.ignoreMorph).toBe(true);
			setLayerEnabled('morph', true);
			flushSync();
			expect(inputs.at(-1)!.ignoreMorph ?? false).toBe(false);
		}
	);

	describe('with the arrival shape of a ring in the editor', () => {
		const blends = () => inputs.at(-1)!.composition.rings.map((r) => r.morphT);
		beforeEach(() => {
			pathLibrary.entries = withBuiltinCurves([
				{ id: 'curve', name: 'Forma', createdAt: 1, path: SHAPE },
				{ id: 'arrival', name: 'Arrivo', createdAt: 1, path: EDITED }
			]);
			const [first] = composition.rings;
			composition.rings = [
				{ ...first, arrivalCurveId: 'arrival' },
				{ ...first, id: 'other', arrivalCurveId: 'arrival', morphT: 0.3 }
			];
		});
		afterEach(() => {
			showArrivalOf(null);
			exportStatus.rendering = false;
			stopAnimation();
		});

		it('the stopped animation shows it, and leaves the other rings as they are', () => {
			mounted = mountWithView('animation');
			expect(blends()).toEqual([0, 0.3]);
			showArrivalOf('test-ring');
			flushSync();
			expect(blends()).toEqual([1, 0.3]);
			expect(composition.rings.map((r) => r.morphT)).toEqual([0, 0.3]);
			showArrivalOf(null);
			flushSync();
			expect(blends()).toEqual([0, 0.3]);
		});

		it('shows it with the morph held back or off too, without moving the other rings', () => {
			setLayerEnabled('audioBars', true);
			setLayerEnabled('audioZones', true);
			mounted = mountWithView('animation');
			showArrivalOf('test-ring');
			flushSync();
			expect(blends()).toEqual([1, 0]);
			expect(inputs.at(-1)!).toMatchObject({
				ignoreMorph: false,
				ignoreWave: true,
				ignoreZoneDrive: true,
				restFit: { fraction: 0.45 } // the size does not jump
			});
			setLayerEnabled('audioBars', false);
			setLayerEnabled('audioZones', false);
			setLayerEnabled('morph', false);
			flushSync();
			expect(blends()).toEqual([1, 0]);
		});

		it('playback, a recording and the other views do not', () => {
			showArrivalOf('test-ring');
			mounted = mountWithView('mark');
			expect(blends()).toEqual([0, 0.3]);
			mounted.setView('layout');
			expect(blends()).toEqual([0, 0.3]);
			mounted.setView('animation');
			expect(blends()).toEqual([1, 0.3]);
			exportStatus.rendering = true;
			flushSync();
			expect(blends()).toEqual([0, 0.3]);
			exportStatus.rendering = false;
			togglePlay();
			flushSync();
			expect(animationState.isPlaying).toBe(true);
			expect(blends()[0]).toBeLessThan(1);
		});

		it('the kaleidoscope shows it too', async () => {
			setLayoutMode('kaleidoscope');
			mounted = mountWithView('animation');
			showArrivalOf('test-ring');
			flushSync();
			await frames(2);
			expect(blends()).toEqual([1, 0.3]);
		});

		it('a ring that lost its arrival shape is drawn as usual', () => {
			composition.rings = [{ ...composition.rings[0], arrivalCurveId: null }];
			mounted = mountWithView('animation');
			showArrivalOf('test-ring');
			flushSync();
			expect(blends()).toEqual([0]);
		});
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

	it('a kaleidoscope that does not follow the audio leaves the effects out', () => {
		setLayerEnabled('audioBars', true);
		setLayerEnabled('audioZones', true);
		setLayoutMode('kaleidoscope');
		setFollowAudio(false);
		mounted = mountWithView('animation');
		const still = inputs.at(-1)!;
		expect(still.ignoreWave).toBe(true);
		expect(still.ignoreZoneDrive).toBe(true);
		expect(still.restFit).toBeUndefined();
		// Nothing holds the morph back: the effects do not show.
		expect(still.ignoreMorph ?? false).toBe(false);

		setFollowAudio(true);
		flushSync();
		const following = inputs.at(-1)!;
		expect(following.ignoreWave ?? false).toBe(false);
		expect(following.ignoreZoneDrive ?? false).toBe(false);
		expect(following.restFit).toEqual({ fraction: 0.45 });
		expect(following.ignoreMorph).toBe(true);
	});

	it('the other layouts always follow the audio', () => {
		setLayerEnabled('audioBars', true);
		setFollowAudio(false);
		mounted = mountWithView('animation');
		expect(inputs.at(-1)!.ignoreWave ?? false).toBe(false);
		expect(inputs.at(-1)!.ignoreMorph).toBe(true);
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

	describe('Pattern', () => {
		let saved = { ...layout.pattern };
		beforeEach(() => {
			saved = { ...layout.pattern };
			// A mark every 165 px on the 600 px canvas.
			Object.assign(layout.pattern, DEFAULT_PATTERN);
		});
		afterEach(() => {
			Object.assign(layout.pattern, saved);
		});
		const canvasRepeats = async (step = 165) => {
			const { canvas } = mounted!;
			return repeatsEvery(await pixelsOf(canvas), (step * canvas.width) / 600);
		};

		it('the layout and animation views repeat the mark, the mark view does not', async () => {
			mounted = mountWithView('mark');
			const plain = mounted.canvas.toDataURL();
			setLayoutMode('pattern');
			flushSync();
			expect(mounted.canvas.toDataURL()).toBe(plain);
			expect(await canvasRepeats()).toBe(false);
			for (const view of ['layout', 'animation'] as const) {
				mounted.setView(view);
				expect(await canvasRepeats()).toBe(true);
				expect(await canvasRepeats(100)).toBe(false);
			}
			mounted.setView('mark');
			expect(mounted.canvas.toDataURL()).toBe(plain);
		});

		it.each([
			{ arrangement: 'bricks' },
			{ arrangement: 'hexagons' },
			{ spacingY: 0.6 },
			{ arrangement: 'bricks', rowShift: 0.2 },
			{ markRotation: 20 },
			{ rotation: 30 },
			{ offsetX: 0.3 },
			{ offsetY: 0.3 }
		] satisfies Partial<PatternParams>[])('%o reaches the canvas, not Anelli', (change) => {
			setLayoutMode('pattern');
			// The row shift is compared with Mattoni at its usual shift.
			if ('rowShift' in change) layout.pattern.arrangement = 'bricks';
			mounted = mountWithView('layout');
			const before = mounted.canvas.toDataURL();
			mounted.setView('mark');
			const mark = mounted.canvas.toDataURL();

			Object.assign(layout.pattern, change);
			flushSync();
			expect(mounted.canvas.toDataURL()).toBe(mark);
			mounted.setView('layout');
			expect(mounted.canvas.toDataURL()).not.toBe(before);
		});

		it('every mark follows the morph', async () => {
			pathLibrary.entries = [
				...pathLibrary.entries,
				{ id: 'arrival', name: 'Arrivo', createdAt: 2, path: EDITED }
			];
			composition.rings[0].arrivalCurveId = 'arrival';
			setLayoutMode('pattern');
			mounted = mountWithView('animation');
			const start = mounted.canvas.toDataURL();
			composition.rings[0].morphT = 1;
			flushSync();
			expect(mounted.canvas.toDataURL()).not.toBe(start);
			expect(await canvasRepeats()).toBe(true);
			expect(await canvasRepeats(100)).toBe(false);
		});

		it('an empty mark shows only the background', async () => {
			composition.rings = [];
			setLayoutMode('pattern');
			mounted = mountWithView('layout');
			const { data } = await pixelsOf(mounted.canvas);
			const colours = new Set<string>();
			for (let i = 0; i < data.length; i += 4) colours.add(data.slice(i, i + 4).join());
			const hex = background.color.slice(1);
			const rgb = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
			expect([...colours]).toEqual([[...rgb, 255].join()]);
		});

		it('takes the canvas back from the kaleidoscope', async () => {
			setFreeRatio('16:9');
			setLayoutMode('pattern');
			mounted = mountWithView('layout');
			const before = mounted.canvas.toDataURL();
			setLayoutMode('kaleidoscope');
			flushSync();
			await frames(3);
			expect(mounted.canvas.toDataURL()).not.toBe(before);
			setLayoutMode('pattern');
			flushSync();
			await frames(3);
			expect(mounted.canvas.toDataURL()).toBe(before);
			expect(mounted.canvas.style.height).toBe('338px');
		});
	});

	describe('at another size', () => {
		it.each(['mark', 'layout'] as const)('draws the same picture, larger (%s)', (view) => {
			mounted = mountWithView(view);
			/** The part of the canvas the mark takes, and the size of the canvas. */
			const drawn = () => {
				const { scope } = inputs.at(-1)!;
				const mark = scope.project.activeLayer.children.find(
					(c) => c.name !== 'preview-background'
				);
				return [mark!.bounds.width / scope.view.viewSize.width, scope.view.viewSize.width];
			};
			const [share] = drawn();
			mounted.setLongSide(1200);
			expect(drawn()[0]).toBeCloseTo(share, 5);
			expect(drawn()[1]).toBe(1200);
			expect(mounted.canvas.style.width).toBe('1200px');
		});

		it('the kaleidoscope is never blank while the size changes', async () => {
			setLayoutMode('kaleidoscope');
			mounted = mountWithView('layout');
			await frames(3);
			mounted.setLongSide(700);
			// Before the next frame: changing the size of a canvas wipes it.
			const { data } = mounted.canvas.getContext('2d')!.getImageData(350, 350, 1, 1);
			expect(mounted.canvas.width).toBe(700);
			expect(data[3]).toBe(255);
		});
	});

	it('on a dense screen the kaleidoscope is as fine as the screen, up to the same limit', () => {
		const screen = vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2);
		try {
			setLayoutMode('kaleidoscope');
			mounted = mountWithView('layout');
			mounted.setLongSide(300);
			expect([mounted.canvas.width, mounted.canvas.style.width]).toEqual([600, '300px']);
			mounted.setLongSide(450);
			expect([mounted.canvas.width, mounted.canvas.style.width]).toEqual([800, '450px']);
		} finally {
			screen.mockRestore();
		}
	});

	it('once its size has changed, a new setting of the kaleidoscope does not draw the mark again', () => {
		setLayoutMode('kaleidoscope');
		mounted = mountWithView('layout');
		mounted.setLongSide(700);
		const drawn = inputs.length;
		const { sectors } = kaleidoscope;
		try {
			kaleidoscope.sectors = sectors + 2;
			flushSync();
			expect(inputs.length).toBe(drawn);
		} finally {
			kaleidoscope.sectors = sectors;
		}
	});

	it('the kaleidoscope is drawn with 800 px at most, and shown as large as the others', () => {
		setFreeRatio('16:9');
		setLayoutMode('kaleidoscope');
		mounted = mountWithView('layout');
		mounted.setLongSide(1600);
		const { canvas } = mounted;
		expect([canvas.width, canvas.height]).toEqual([800, 450]);
		expect([canvas.style.width, canvas.style.height]).toEqual(['1600px', '900px']);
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
