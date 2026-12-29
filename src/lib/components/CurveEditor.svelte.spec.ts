import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CurveEditor from './CurveEditor.svelte';
import { DEFAULT_GRID_OPTIONS } from '$lib/types';
import type { GridOptions, Path } from '$lib/types';
import { m } from '$lib/paraglide/messages';

const PATH: Path = { cmds: ['M', 'L'], crds: [20, 100, 180, 100] };

describe('CurveEditor grid controls', () => {
	it('shows grid and snap at once, density under Advanced', async () => {
		const { container } = render(CurveEditor, {
			templatePath: PATH,
			gridOptions: DEFAULT_GRID_OPTIONS
		});
		// Component tests load no CSS: hidden content is told by the `hidden` attribute.
		const hidden = (testId: string) =>
			container.querySelector(`[data-testid="${testId}"]`)?.closest('[hidden]') != null;
		await expect.element(page.getByTestId('grid-visible-toggle')).toBeInTheDocument();
		expect(hidden('grid-visible-toggle')).toBe(false);
		expect(hidden('grid-snap-toggle')).toBe(false);
		expect(hidden('grid-density-slider')).toBe(true);
		await page.getByTestId('curve-editor-advanced').click();
		await expect.poll(() => hidden('grid-density-slider')).toBe(false);
	});

	it('draws at the size it is given', async () => {
		const { container } = render(CurveEditor, {
			templatePath: PATH,
			gridOptions: DEFAULT_GRID_OPTIONS,
			size: 480
		});
		const canvas = container.querySelector('canvas')!;
		expect(canvas.getBoundingClientRect().width).toBe(480);
		expect(canvas.getBoundingClientRect().height).toBe(480);
	});

	it('says there is no shape when it has none', async () => {
		render(CurveEditor, { templatePath: null, gridOptions: DEFAULT_GRID_OPTIONS });
		await expect.element(page.getByText(m.curve_editor_empty())).toBeInTheDocument();
	});

	it('emits a gridOptions change when the Snap toggle is clicked', async () => {
		const ongridoptionschange = vi.fn();
		render(CurveEditor, {
			templatePath: PATH,
			gridOptions: DEFAULT_GRID_OPTIONS,
			ongridoptionschange
		});
		await page.getByTestId('grid-snap-toggle').click();
		expect(ongridoptionschange).toHaveBeenCalledWith({ visible: true, snap: true, density: 8 });
	});
});

describe('CurveEditor after a drag', () => {
	// Both are 200 × 100, so the editor draws them at the same scale: the first point sits at
	// (16, 232) in either, the top of the triangle at (160, 88).
	const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
	const TRAPEZE: Path = { cmds: ['M', 'L', 'L', 'L'], crds: [0, 100, 60, 0, 140, 0, 200, 100] };
	// 80 × 80, drawn at 3.6: its top point sits at (160, 16).
	const CIRCLE: Path = {
		cmds: ['M', 'C', 'C', 'C', 'C', 'Z'],
		crds: [
			10, 50, 10, 27.9, 27.9, 10, 50, 10, 72.1, 10, 90, 27.9, 90, 50, 90, 72.1, 72.1, 90, 50, 90,
			27.9, 90, 10, 72.1, 10, 50
		]
	};
	type Point = { x: number; y: number };

	async function drag(container: HTMLElement, from: Point, to: Point) {
		const canvas = page.elementLocator(container.querySelector('canvas')!);
		await userEvent.dragAndDrop(canvas, canvas, { sourcePosition: from, targetPosition: to });
	}

	/** An editor whose edits and grid options come back at once, as they do in the app. */
	function mount(
		templatePath: Path = TRIANGLE,
		gridOptions: GridOptions = { ...DEFAULT_GRID_OPTIONS }
	) {
		const onchange = vi.fn((path: Path) => {
			props.templatePath = path;
		});
		const ongridoptionschange = vi.fn((options: GridOptions) => {
			props.gridOptions = options;
		});
		const props = $state({ templatePath, gridOptions, onchange, ongridoptionschange });
		const { container } = render(CurveEditor, props);
		return { container, props, onchange, ongridoptionschange };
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
		expect(edited.crds.slice(2)).toEqual(TRAPEZE.crds.slice(2));
		expect(edited.crds.slice(0, 2)).not.toEqual(TRAPEZE.crds.slice(0, 2));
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

	it('an edit leaves the other points as they were', async () => {
		const { container, onchange } = mount();
		await drag(container, { x: 16, y: 232 }, { x: 60, y: 200 });
		const { crds } = onchange.mock.lastCall![0];
		expect(crds.slice(2)).toEqual([100, 0, 200, 100]);
		// A pixel is 0.69 units, and the pointer lands on whole pixels.
		expect(Math.abs(crds[0] - 30.556)).toBeLessThan(0.7);
		expect(Math.abs(crds[1] - 77.778)).toBeLessThan(0.7);
	});

	it('dragging a handle leaves every point where it was, and turns the opposite handle', async () => {
		// 160 × 100, drawn at 1.8: the top point is at (160, 70), its handles at (106, 70) and (214, 70).
		const ARCH: Path = {
			cmds: ['M', 'C', 'C'],
			crds: [20, 150, 50, 150, 70, 50, 100, 50, 130, 50, 150, 150, 180, 150]
		};
		const { container, onchange } = mount(ARCH);
		await drag(container, { x: 214, y: 70 }, { x: 214, y: 106 });
		expect(onchange).toHaveBeenCalled();
		const { cmds, crds } = onchange.mock.lastCall![0];
		expect(cmds).toEqual(ARCH.cmds);
		const others = (c: number[]) => [...c.slice(0, 4), ...c.slice(6, 8), ...c.slice(10)];
		expect(others(crds)).toEqual(others(ARCH.crds));

		const [inX, inY] = [crds[4] - 100, crds[5] - 50];
		const [outX, outY] = [crds[8] - 100, crds[9] - 50];
		expect(Math.abs(outX - 30)).toBeLessThan(0.6);
		expect(Math.abs(outY - 20)).toBeLessThan(0.6);
		expect(Math.hypot(inX, inY)).toBeCloseTo(30, 6);
		expect(inX * outY - inY * outX).toBeCloseTo(0, 6);
		expect(inX).toBeLessThan(0);
	});

	it('the frame is saved once, before the edit it belongs to', async () => {
		const { container, onchange, ongridoptionschange } = mount();
		await drag(container, { x: 16, y: 232 }, { x: 100, y: 232 });
		expect(ongridoptionschange.mock.calls).toEqual([
			[{ ...DEFAULT_GRID_OPTIONS, frame: { x: 0, y: -50, side: 200 } }]
		]);
		expect(ongridoptionschange.mock.invocationCallOrder[0]).toBeLessThan(
			onchange.mock.invocationCallOrder[0]
		);
	});

	it('a click on a point writes nothing', async () => {
		const { container, onchange, ongridoptionschange } = mount();
		await page
			.elementLocator(container.querySelector('canvas')!)
			.click({ position: { x: 16, y: 232 } });
		expect(onchange).not.toHaveBeenCalled();
		expect(ongridoptionschange).not.toHaveBeenCalled();
	});

	it('the grid switch does not move the curve', async () => {
		const { container, props, onchange } = mount();
		await drag(container, { x: 16, y: 232 }, { x: 100, y: 232 });
		const placed = [...props.templatePath.crds];
		const grid = page.getByTestId('grid-visible-toggle');
		await grid.click();
		await grid.click();
		onchange.mockClear();
		await drag(container, { x: 100, y: 232 }, { x: 60, y: 200 });
		expect(onchange).toHaveBeenCalled();
		const { crds } = onchange.mock.lastCall![0];
		expect(crds.slice(2)).toEqual(placed.slice(2));
		expect(crds.slice(0, 2)).not.toEqual(placed.slice(0, 2));
	});

	it('Fit fills the frame again', async () => {
		const { container, props, onchange } = mount();
		const fit = page.getByTestId('curve-editor-fit');
		await expect.element(fit).toBeDisabled();
		await drag(container, { x: 16, y: 232 }, { x: 100, y: 232 });
		const placed = [...props.templatePath.crds];
		await fit.click();
		await expect.element(fit).toBeDisabled();
		expect(props.templatePath.crds).toEqual(placed);

		// Now 141.67 wide and 100 high: the first point is on the left edge, at (16, 261.6).
		onchange.mockClear();
		await drag(container, { x: 16, y: 262 }, { x: 60, y: 200 });
		const { crds } = onchange.mock.lastCall![0];
		expect(crds.slice(2)).toEqual(placed.slice(2));
		expect(crds.slice(0, 2)).not.toEqual(placed.slice(0, 2));
	});

	it('a frame that does not hold the curve is ignored', async () => {
		const { container, onchange } = mount(TRIANGLE, {
			...DEFAULT_GRID_OPTIONS,
			frame: { x: 1000, y: 1000, side: 10 }
		});
		await drag(container, { x: 16, y: 232 }, { x: 60, y: 200 });
		expect(onchange.mock.lastCall![0].crds.slice(2)).toEqual([100, 0, 200, 100]);
	});

	it('a closed shape can be edited and stays closed', async () => {
		const { container, onchange } = mount(CIRCLE);
		await drag(container, { x: 160, y: 16 }, { x: 160, y: 60 });
		expect(onchange).toHaveBeenCalled();
		const { cmds, crds } = onchange.mock.lastCall![0];
		expect(cmds).toEqual(CIRCLE.cmds);
		expect(crds.slice(-2)).toEqual(crds.slice(0, 2));
	});

	it('a shape that cannot be drawn does not stop the next one', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { container, props, onchange } = mount({ cmds: ['M', 'C'], crds: null as never });
		await expect.element(page.getByText(m.curve_editor_failed())).toBeInTheDocument();
		expect(logged).toHaveBeenCalled();
		logged.mockRestore();

		props.templatePath = TRIANGLE;
		await expect.element(page.getByText(m.curve_editor_failed())).not.toBeInTheDocument();
		await drag(container, { x: 160, y: 88 }, { x: 200, y: 120 });
		expect(onchange).toHaveBeenCalled();
	});
});

describe('CurveEditor read-only', () => {
	const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };

	it('a read-only editor has no grid controls and ignores drags', async () => {
		const onchange = vi.fn();
		const { container } = render(CurveEditor, {
			templatePath: TRIANGLE,
			gridOptions: DEFAULT_GRID_OPTIONS,
			onchange,
			readonly: true
		});
		expect(container.querySelector('[data-testid="grid-visible-toggle"]')).toBeNull();
		expect(container.querySelector('[data-testid="grid-snap-toggle"]')).toBeNull();
		const canvas = page.elementLocator(container.querySelector('canvas')!);
		await userEvent.dragAndDrop(canvas, canvas, {
			sourcePosition: { x: 160, y: 88 },
			targetPosition: { x: 200, y: 120 }
		});
		expect(onchange).not.toHaveBeenCalled();
	});
});
