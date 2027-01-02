import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import paper from 'paper';
import type { RenderResult } from '$lib/geometry/render-pipeline';
import { composition } from '$lib/state/composition';
import { closeStep } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { CANDIDATE_RING_ID } from '$lib/geometry/mark-highlight';
import { setFreeRatio } from '$lib/state/tela.svelte';
import { layout, setLayoutMode, setSingleOffsetX, setSingleSize } from '$lib/state/layout.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary } from '$lib/state/path-library';
import {
	hoverRing,
	selectRing,
	selection,
	startAdding,
	tryCurve
} from '$lib/state/selection.svelte';
import { judgeColors } from '$lib/actions/judge-colors';
import type { Path, Ring } from '$lib/types';

const SHAPE: Path = {
	cmds: ['M', 'L', 'L', 'L', 'Z'],
	crds: [0, 0, 100, 0, 100, 50, 0, 50]
};

let results: RenderResult[] = [];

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
				render: (input: Parameters<typeof pipeline.render>[0]) => {
					const result = pipeline.render(input);
					results.push(result);
					return result;
				}
			};
		}
	};
});

import { createPreviewPresenter, type PreviewView } from './preview-presenter.svelte';

function ring(id: string): Ring {
	return { id, color: '#000000', curveId: 'curve', arrivalCurveId: null, morphT: 0 };
}

let canvas: HTMLCanvasElement | undefined;
let cleanup: (() => void) | undefined;

function mount(view: PreviewView) {
	canvas = document.createElement('canvas');
	canvas.width = 600;
	canvas.height = 600;
	document.body.appendChild(canvas);
	let detach: (() => void) | undefined;
	const disposeRoot = $effect.root(() => {
		detach = createPreviewPresenter().attach(canvas!, () => view);
	});
	flushSync();
	cleanup = () => {
		detach?.();
		disposeRoot();
		canvas?.remove();
	};
}

/** The items of the last visible render: the presenter draws the canvas, nothing else here. */
function lastItems() {
	return results.at(-1)!.ringItems;
}

function opacityOf(ringId: string): number {
	return lastItems().find((r) => r.ringId === ringId)!.item.opacity;
}

/**
 * A point where the ring shows on the page: inside it and outside every ring drawn over it
 * (rings are filled shapes, inner ones on top), clear of their edges by more than the click
 * tolerance. Found through the same view that drew it.
 */
function clientPointOf(ringId: string | null): { x: number; y: number } {
	const rect = canvas!.getBoundingClientRect();
	if (ringId === null) return { x: rect.left + 2, y: rect.top + 2 };
	const items = lastItems();
	const at = items.findIndex((r) => r.ringId === ringId);
	const item = items[at].item as paper.PathItem;
	const above = items.slice(at + 1).map((r) => r.item as paper.PathItem);
	const { center, leftCenter } = item.bounds;
	for (let t = 0; t <= 1; t += 0.01) {
		const candidate = center.add(leftCenter.subtract(center).multiply(t));
		const clear = (other: paper.PathItem) =>
			!other.hitTest(candidate, { fill: true, curves: true, tolerance: 8 });
		if (item.contains(candidate) && above.every(clear)) {
			const view = item.project.view;
			const p = view.projectToView(candidate);
			// The page may show the canvas at another size than its drawing.
			const scale = rect.width / view.viewSize.width;
			return { x: rect.left + p.x * scale, y: rect.top + p.y * scale };
		}
	}
	throw new Error(`ring ${ringId} is not visible anywhere on the line to its left edge`);
}

function pointer(type: string, ringId: string | null, pointerType = 'mouse') {
	const { x, y } = clientPointOf(ringId);
	const init = { clientX: x, clientY: y, pointerType, bubbles: true };
	canvas!.dispatchEvent(
		type === 'click' ? new MouseEvent(type, init) : new PointerEvent(type, init)
	);
	flushSync();
}

describe('preview-presenter selection', () => {
	beforeEach(() => {
		results = [];
		setFreeRatio('1:1');
		setLayoutMode('single');
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'curve', name: 'Forma', createdAt: 1, path: SHAPE }
		]);
		composition.baseRadius = 5;
		composition.ringIncrement = 4;
		composition.rings = [ring('a'), ring('b')];
		selectRing(null);
		hoverRing(null);
	});

	afterEach(() => {
		cleanup?.();
		cleanup = undefined;
	});
	describe('a curve being tried', () => {
		const ids = () => lastItems().map((r) => r.ringId);
		const shapeOf = (id: string) =>
			(lastItems().find((r) => r.ringId === id)!.item as paper.Path).pathData;

		it('shows on the chosen ring, and nothing is written', () => {
			mount('mark');
			selectRing('a');
			flushSync();
			const before = shapeOf('a');
			closeStep();
			tryCurve('builtin-3');
			flushSync();
			expect(shapeOf('a')).not.toBe(before);
			expect(opacityOf('b')).toBe(0.25);
			expect(composition.rings[0].curveId).toBe('curve');
			expect(history.commit()).toBeNull();
			tryCurve(null);
			flushSync();
			expect(shapeOf('a')).toBe(before);
		});

		it('shows as a ring outside the others while adding, whole and in evidence', () => {
			mount('mark');
			startAdding();
			flushSync();
			expect(ids()).toEqual(['b', 'a']);
			tryCurve('builtin-3');
			flushSync();
			expect(ids()).toEqual([CANDIDATE_RING_ID, 'b', 'a']);
			const { item } = lastItems()[0];
			expect(item.fillColor).not.toBeNull();
			expect(item.dashArray ?? []).toEqual([]);
			expect([item.strokeWidth, item.opacity]).toEqual([2, 1]);
			expect(opacityOf('a')).toBe(0.25);
		});

		it('shows nothing for the whole mark, for a curve that is gone, or in the other sections', () => {
			mount('mark');
			flushSync();
			const drawn = results.length;
			const before = shapeOf('a');
			tryCurve('builtin-3');
			flushSync();
			expect(shapeOf('a')).toBe(before);
			selectRing('a');
			tryCurve('gone');
			flushSync();
			expect(shapeOf('a')).toBe(before);
			expect(results.length).toBeGreaterThan(drawn);
			cleanup?.();
			mount('layout');
			const laidOut = shapeOf('a');
			tryCurve('builtin-3');
			flushSync();
			expect(shapeOf('a')).toBe(laidOut);
		});
	});

	describe('while a colour is chosen', () => {
		const strokeOf = (id: string) => lastItems().find((r) => r.ringId === id)!.item.strokeWidth;

		/** Two fields of a colour and one of something else. */
		function fields() {
			const box = document.createElement('div');
			box.innerHTML = '<div><input type="color"><input></div><input>';
			document.body.append(box);
			const [swatch, hex, other] = box.querySelectorAll('input');
			const leave = judgeColors(box.firstElementChild as HTMLElement) as () => void;
			return { box, swatch, hex, other, leave };
		}

		it('the other rings do not fade, and the outline stays, until the fields are left', () => {
			mount('mark');
			selectRing('a');
			flushSync();
			expect(opacityOf('b')).toBe(0.25);
			const { box, swatch, hex, other, leave } = fields();
			for (const field of [swatch, hex]) {
				field.focus();
				flushSync();
				expect(opacityOf('b')).toBe(1);
				expect(strokeOf('a')).toBe(2);
				expect(strokeOf('b')).not.toBe(2);
			}
			other.focus();
			flushSync();
			expect(opacityOf('b')).toBe(0.25);
			leave();
			box.remove();
		});

		it('they fade again when the field goes away with its card', () => {
			mount('mark');
			selectRing('a');
			const { box, swatch, leave } = fields();
			swatch.focus();
			flushSync();
			expect(opacityOf('b')).toBe(1);
			leave();
			box.remove();
			flushSync();
			expect(opacityOf('b')).toBe(0.25);
		});

		it('the window of the colours, outside the page, is still part of it', () => {
			mount('mark');
			selectRing('a');
			const { box, swatch, leave } = fields();
			swatch.focus();
			// The browser tells the field that the window lost the focus; the field keeps its place.
			swatch.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
			flushSync();
			expect(opacityOf('b')).toBe(1);
			leave();
			box.remove();
		});
	});

	it('a white ring in evidence can be told from the white page', () => {
		composition.rings = [{ ...ring('a'), colorOverride: '#ffffff' }];
		mount('mark');
		const tinted = () => {
			const { data } = canvas!.getContext('2d')!.getImageData(0, 0, canvas!.width, canvas!.height);
			let count = 0;
			for (let i = 0; i < data.length; i += 4) if (data[i + 2] - data[i] > 60) count++;
			return count;
		};
		expect(tinted()).toBe(0);
		selectRing('a');
		flushSync();
		expect(tinted()).toBeGreaterThan(500);
	});

	it('dims the other rings around the selected one in the mark view', () => {
		mount('mark');
		selectRing('a');
		flushSync();
		expect(opacityOf('a')).toBe(1);
		expect(opacityOf('b')).toBe(0.25);
	});

	it('dims nothing in the layout view', () => {
		mount('layout');
		selectRing('a');
		flushSync();
		expect(opacityOf('b')).toBe(1);
	});

	it('dims nothing when the highlighted ring is not drawn', () => {
		composition.rings = [ring('a'), { ...ring('b'), curveId: null }];
		mount('mark');
		selectRing('b');
		flushSync();
		expect(lastItems().map((r) => r.ringId)).toEqual(['a']);
		expect(opacityOf('a')).toBe(1);
	});

	it('selects the ring under the click and opens its card', () => {
		mount('mark');
		pointer('click', 'b');
		expect(selection.selectedId).toBe('b');
	});

	it('a moved and resized layout does not move the rings in the mark view', () => {
		const saved = { ...layout.single };
		mount('mark');
		const before = lastItems().map((r) => r.item.bounds.toString());
		setSingleSize(0.5);
		setSingleOffsetX(0.3);
		flushSync();
		try {
			expect(lastItems().map((r) => r.item.bounds.toString())).toEqual(before);
			pointer('click', 'b');
			expect(selection.selectedId).toBe('b');
		} finally {
			Object.assign(layout.single, saved);
		}
	});

	it('picks the right ring when the page shows the canvas smaller than its drawing', () => {
		mount('mark');
		canvas!.style.maxWidth = '300px';
		canvas!.style.maxHeight = '300px';
		pointer('click', 'b');
		expect(selection.selectedId).toBe('b');
		pointer('click', 'a');
		expect(selection.selectedId).toBe('a');
	});

	it('a click outside the rings deselects', () => {
		mount('mark');
		selectRing('a');
		pointer('click', null);
		expect(selection.selectedId).toBeNull();
	});

	it('hovering a ring highlights it over the selection', () => {
		mount('mark');
		selectRing('a');
		pointer('pointermove', 'b');
		expect(selection.hoveredId).toBe('b');
		expect(opacityOf('a')).toBe(0.25);
	});

	it('pointerleave clears the hover only', () => {
		mount('mark');
		selectRing('a');
		pointer('pointermove', 'b');
		pointer('pointerleave', null);
		expect(selection.hoveredId).toBeNull();
		expect(selection.selectedId).toBe('a');
	});

	it('touch pointers never hover', () => {
		mount('mark');
		pointer('pointermove', 'b', 'touch');
		expect(selection.hoveredId).toBeNull();
	});

	it('ignores pointer events outside the mark view', () => {
		mount('layout');
		pointer('click', 'b');
		pointer('pointermove', 'b');
		expect(selection.selectedId).toBeNull();
		expect(selection.hoveredId).toBeNull();
	});
});
