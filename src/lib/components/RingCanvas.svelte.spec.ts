import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import RingCanvas from './RingCanvas.svelte';
import { DEFAULT_GRID_OPTIONS } from '$lib/types';
import type { Path } from '$lib/types';

const PATH: Path = { cmds: ['M', 'L'], crds: [20, 100, 180, 100] };

describe('RingCanvas grid controls', () => {
	it('renders the visible/snap toggles and density slider', async () => {
		render(RingCanvas, { templatePath: PATH, gridOptions: DEFAULT_GRID_OPTIONS });
		await expect.element(page.getByTestId('grid-visible-toggle')).toBeInTheDocument();
		await expect.element(page.getByTestId('grid-snap-toggle')).toBeInTheDocument();
		await expect.element(page.getByTestId('grid-density-slider')).toBeInTheDocument();
	});

	it('emits a gridOptions change when the Snap toggle is clicked', async () => {
		const ongridoptionschange = vi.fn();
		render(RingCanvas, { templatePath: PATH, gridOptions: DEFAULT_GRID_OPTIONS, ongridoptionschange });
		await page.getByTestId('grid-snap-toggle').click();
		expect(ongridoptionschange).toHaveBeenCalledWith({ visible: true, snap: true, density: 8 });
	});
});

describe('RingCanvas after a drag', () => {
	// Both are 200 × 100, so the editor draws them at the same scale: the first point sits at
	// (16, 232) in either, the top of the triangle at (160, 88).
	const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
	const TRAPEZE: Path = { cmds: ['M', 'L', 'L', 'L'], crds: [0, 100, 60, 0, 140, 0, 200, 100] };
	type Point = { x: number; y: number };

	async function drag(container: HTMLElement, from: Point, to: Point) {
		const canvas = page.elementLocator(container.querySelector('canvas')!);
		await userEvent.dragAndDrop(canvas, canvas, { sourcePosition: from, targetPosition: to });
	}

	/** The points as the editor draws them, which is how it reports them. */
	const drawn = (crds: number[]) =>
		crds.map((c, i) => expect.closeTo((i % 2 ? 88 : 16) + c * 1.44, 3));

	/** An editor whose edits come back as its shape at once, as they do in the app. */
	function mount() {
		const onchange = vi.fn((path: Path) => {
			props.templatePath = path;
		});
		const props = $state({ templatePath: TRIANGLE, gridOptions: DEFAULT_GRID_OPTIONS, onchange });
		const { container } = render(RingCanvas, props);
		return { container, props, onchange };
	}

	it('draws the shape it is given next, so the next drag edits that one', async () => {
		const { container, props, onchange } = mount();
		await drag(container, { x: 160, y: 88 }, { x: 200, y: 120 });
		expect(onchange).toHaveBeenCalled();

		props.templatePath = TRAPEZE;
		onchange.mockClear();
		await drag(container, { x: 16, y: 232 }, { x: 60, y: 200 });
		const edited = onchange.mock.lastCall![0];
		expect(edited.cmds).toEqual(TRAPEZE.cmds);
		expect(edited.crds.slice(2)).toEqual(drawn(TRAPEZE.crds).slice(2));
		expect(edited.crds.slice(0, 2)).not.toEqual(drawn(TRAPEZE.crds).slice(0, 2));
	});

	it('reports to the handler it has now', async () => {
		const { container, props, onchange } = mount();
		await drag(container, { x: 160, y: 88 }, { x: 200, y: 120 });
		const next = vi.fn();
		props.onchange = next;
		onchange.mockClear();
		await drag(container, { x: 16, y: 232 }, { x: 60, y: 200 });
		expect(next).toHaveBeenCalled();
		expect(onchange).not.toHaveBeenCalled();
	});
});
