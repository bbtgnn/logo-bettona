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

	it('draws at the size it is given, where there is room', async () => {
		await page.viewport(1280, 720);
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

describe('CurveEditor explains itself', () => {
	// 200 × 100 in a frame of 200, drawn at 1.44: from (16, 232) to (304, 232), the top at (160, 88).
	const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
	const LINE = [161, 161, 161]; // CANVAS_COLORS.line

	function mount(readonly = false) {
		const onchange = vi.fn();
		const { container } = render(CurveEditor, {
			templatePath: TRIANGLE,
			gridOptions: { ...DEFAULT_GRID_OPTIONS, visible: false },
			onchange,
			readonly
		});
		return { container, onchange, canvas: container.querySelector('canvas')! };
	}

	/** Whether a line of the neighbour's colour passes within 3 px of a place of the canvas. */
	function lineAt(canvas: HTMLCanvasElement, x: number, y: number): boolean {
		const ratio = canvas.width / canvas.getBoundingClientRect().width;
		const side = Math.round(6 * ratio);
		const { data } = canvas
			.getContext('2d')!
			.getImageData(Math.round((x - 3) * ratio), Math.round((y - 3) * ratio), side, side);
		for (let i = 0; i < data.length; i += 4) {
			if (data[i + 3] > 90 && LINE.every((c, n) => Math.abs(data[i + n] - c) < 6)) return true;
		}
		return false;
	}

	it('says which side is outside', async () => {
		const { canvas } = mount();
		const outside = page.getByText('outside', { exact: true });
		const inside = page.getByText('inside', { exact: true });
		await expect.element(outside).toBeInTheDocument();
		await expect.element(inside).toBeInTheDocument();
		await expect
			.element(page.elementLocator(canvas))
			.toHaveAccessibleDescription(/top.*outside.*bottom.*inside/i);
	});

	it.each([false, true])('draws the copies beside the curve (read-only: %s)', async (readonly) => {
		const { canvas } = mount(readonly);
		// A copy is the curve mirrored on its side, as the ring joins them.
		await expect.poll(() => lineAt(canvas, 6, 222)).toBe(true);
		expect(lineAt(canvas, 314, 222)).toBe(true);
		// Not the curve moved by its width, which would go down on both sides.
		expect(lineAt(canvas, 6, 242)).toBe(false);
	});

	it('a copy beside the curve cannot be taken', async () => {
		const { container, canvas, onchange } = mount();
		const target = page.elementLocator(canvas);
		await userEvent.dragAndDrop(target, target, {
			sourcePosition: { x: 2, y: 216 },
			targetPosition: { x: 40, y: 180 }
		});
		expect(onchange).not.toHaveBeenCalled();
		expect(container.querySelector('[data-curve-point][aria-pressed="true"]')).toBeNull();
	});

	it('the copies follow the curve during the drag', async () => {
		const { canvas } = mount();
		const send = (target: EventTarget, type: string, x: number, y: number) => {
			const box = canvas.getBoundingClientRect();
			target.dispatchEvent(
				new MouseEvent(type, {
					clientX: box.left + x,
					clientY: box.top + y,
					bubbles: true,
					buttons: 1
				})
			);
		};
		send(canvas, 'mousedown', 16, 232);
		send(document, 'mousemove', 88, 232);
		try {
			// The side is at 88 now: its top, 72 px from there, has its image as far on the left.
			await expect.poll(() => lineAt(canvas, 52, 160)).toBe(true);
		} finally {
			send(document, 'mouseup', 88, 232);
		}
	});

	it('the 45° hint is beside Snap, without opening Advanced', async () => {
		mount();
		const hint = page.getByText('Shift: constrain to 45°');
		await expect.element(hint).toBeInTheDocument();
		expect(hint.element().closest('[hidden]')).toBeNull();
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

	it('a point is taken from a little way off and does not jump; further off, nothing is', async () => {
		const { container, onchange } = mount();
		await drag(container, { x: 160, y: 102 }, { x: 200, y: 134 });
		expect(onchange).not.toHaveBeenCalled();
		await drag(container, { x: 160, y: 98 }, { x: 160, y: 134 });
		const { crds } = onchange.mock.lastCall![0];
		expect(Math.abs(crds[2] - 100)).toBeLessThan(0.7);
		// 36 px down, drawn at 1.44.
		expect(Math.abs(crds[3] - 25)).toBeLessThan(0.7);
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

describe('CurveEditor from the keyboard', () => {
	// 200 × 100 in a frame of 200: 1% of it is 2 units. The top is smooth; X from 0 to 200, Y from
	// -50 to 150.
	const ARCH: Path = {
		cmds: ['M', 'C', 'C'],
		crds: [0, 100, 20, 100, 70, 0, 100, 0, 130, 0, 200, 100, 200, 100]
	};
	const names = (container: HTMLElement) =>
		[...container.querySelectorAll('[data-curve-point]')].map((e) => e.getAttribute('aria-label'));
	const button = (name: string) => page.getByRole('button', { name, exact: true });
	const focusOn = (name: string) => (button(name).element() as HTMLElement).focus();
	const field = (axis: 'X' | 'Y') => page.getByRole('spinbutton', { name: axis, exact: true });

	function mount(gridOptions: Partial<GridOptions> = {}, readonly = false) {
		const onchange = vi.fn((path: Path) => {
			props.templatePath = path;
		});
		const ongridoptionschange = vi.fn((options: GridOptions) => {
			props.gridOptions = options;
		});
		const props = $state({
			templatePath: ARCH,
			gridOptions: { ...DEFAULT_GRID_OPTIONS, ...gridOptions } as GridOptions,
			onchange,
			ongridoptionschange,
			readonly
		});
		const { container } = render(CurveEditor, props);
		return { container, props, onchange, ongridoptionschange };
	}
	const crds = (props: { templatePath: Path }) =>
		props.templatePath.crds.map((n) => Math.round(n * 1000) / 1000);

	it('has a button for each point, followed by its handles', () => {
		const { container } = mount();
		expect(names(container)).toEqual([
			'Point 1',
			'Outgoing handle of point 1',
			'Point 2',
			'Incoming handle of point 2',
			'Outgoing handle of point 2',
			'Point 3'
		]);
	});

	it('an arrow moves by 1% of the frame, by 10% with Shift, and the point stays in use', async () => {
		const { props, onchange, ongridoptionschange } = mount();
		focusOn('Point 1');
		await userEvent.keyboard('{ArrowRight}');
		expect(crds(props).slice(0, 4)).toEqual([2, 100, 22, 100]);
		expect(ongridoptionschange).toHaveBeenCalledOnce();
		expect(ongridoptionschange.mock.invocationCallOrder[0]).toBeLessThan(
			onchange.mock.invocationCallOrder[0]
		);
		await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
		expect(crds(props).slice(0, 4)).toEqual([2, 80, 22, 80]);
		await expect.element(button('Point 1')).toHaveFocus();

		focusOn('Outgoing handle of point 2');
		await userEvent.keyboard('{ArrowDown}');
		const [inX, inY, , , outX, outY] = crds(props).slice(4);
		expect([outX, outY]).toEqual([130, 2]);
		expect(Math.hypot(inX - 100, inY)).toBeCloseTo(30, 2); // the opposite handle has turned
		expect(inY).toBeLessThan(0);
	});

	it('with Snap an arrow goes to the next line of the grid', async () => {
		// Eight squares of 25 from -50.
		const { props } = mount({ snap: true });
		focusOn('Outgoing handle of point 1');
		await userEvent.keyboard('{ArrowRight}');
		expect(crds(props).slice(2, 4)).toEqual([25, 100]);
		await userEvent.keyboard('{ArrowRight}');
		expect(crds(props).slice(2, 4)).toEqual([50, 100]);
		await userEvent.keyboard('{ArrowUp}{ArrowLeft}');
		expect(crds(props).slice(2, 4)).toEqual([25, 75]);
	});

	it('never leaves the frame; at its edge an arrow writes nothing', async () => {
		const { props, onchange } = mount();
		focusOn('Point 1');
		await userEvent.keyboard('{ArrowLeft}');
		expect(onchange).not.toHaveBeenCalled();
		for (let i = 0; i < 6; i++) await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
		expect(crds(props).slice(0, 2)).toEqual([0, 150]);
		await expect.element(button('Point 1')).toHaveFocus();
	});

	it('shows X and Y of the point in use, and moves it where they say', async () => {
		const { container, props, onchange } = mount();
		await expect.element(page.getByText('Choose a point to read its X and Y')).toBeInTheDocument();
		expect(field('X').query()).toBeNull();
		focusOn('Point 2');
		await expect.element(field('X')).toHaveValue(100);
		await expect.element(field('Y')).toHaveValue(0);
		await userEvent.fill(field('X'), '80.25');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(crds(props).slice(4, 10)).toEqual([50.25, 0, 80.25, 0, 110.25, 0]);
		await expect.element(field('X')).toHaveValue(80.3);
		await userEvent.fill(field('X'), '900');
		await userEvent.keyboard('{Enter}');
		expect(crds(props)[6]).toBe(200);
		await expect.element(field('X')).toHaveValue(200);
		await userEvent.fill(field('X'), '');
		await userEvent.keyboard('{Tab}');
		expect(crds(props)[6]).toBe(200);
		await expect.element(field('X')).toHaveValue(200);
		expect(names(container)).toHaveLength(6);
	});

	it('a press chooses a point and writes nothing', async () => {
		const { container, onchange, ongridoptionschange } = mount();
		const canvas = page.elementLocator(container.querySelector('canvas')!);
		await canvas.click({ position: { x: 16, y: 232 } });
		await expect.element(field('X')).toHaveValue(0);
		await expect.element(field('Y')).toHaveValue(100);
		await expect.element(button('Point 1')).toHaveAttribute('aria-pressed', 'true');
		await canvas.click({ position: { x: 160, y: 88 } });
		await expect.element(field('X')).toHaveValue(100);
		expect(onchange).not.toHaveBeenCalled();
		expect(ongridoptionschange).not.toHaveBeenCalled();
	});

	it('a value typed for a point goes to that one, also when it is confirmed by choosing another', async () => {
		const { container, props } = mount();
		focusOn('Point 1');
		await userEvent.fill(field('Y'), '90');
		await page
			.elementLocator(container.querySelector('canvas')!)
			.click({ position: { x: 160, y: 88 } });
		expect(crds(props).slice(0, 2)).toEqual([0, 90]);
		expect(crds(props).slice(6, 8)).toEqual([100, 0]);
		await expect.element(field('Y')).toHaveValue(0);
	});

	it('a handle never ends on its point, where both would be lost', async () => {
		const { container, props, onchange } = mount({ snap: true });
		focusOn('Incoming handle of point 2');
		await userEvent.keyboard('{ArrowRight}');
		expect(crds(props).slice(4, 6)).toEqual([75, 0]);
		await userEvent.keyboard('{ArrowRight}'); // the next line is the one of the point
		expect(crds(props).slice(4, 6)).toEqual([125, 0]);
		await expect.element(button('Incoming handle of point 2')).toHaveFocus();

		// Point 1 is on the edge: there is no line further on.
		onchange.mockClear();
		focusOn('Outgoing handle of point 1');
		await userEvent.keyboard('{ArrowLeft}');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.fill(field('X'), '0');
		await userEvent.keyboard('{Enter}');
		expect(onchange).not.toHaveBeenCalled();
		await expect.element(field('X')).toHaveValue(20);
		expect(names(container)).toHaveLength(6);
	});

	it('a handle dragged onto its point gives the focus to the point', async () => {
		const { container } = mount({ snap: true });
		focusOn('Outgoing handle of point 1');
		const canvas = page.elementLocator(container.querySelector('canvas')!);
		await userEvent.dragAndDrop(canvas, canvas, {
			sourcePosition: { x: 45, y: 232 },
			targetPosition: { x: 17, y: 232 }
		});
		expect(names(container)).toHaveLength(5);
		await expect.element(button('Point 1')).toHaveFocus();
	});

	it('a handle out of the frame comes back by steps, and its button stays in sight', async () => {
		const { props, onchange } = mount({ frame: { x: 0, y: -50, side: 200 } });
		const crossing = [...ARCH.crds];
		crossing[10] = 230;
		props.templatePath = { ...ARCH, crds: crossing };
		const handle = button('Incoming handle of point 3');
		await expect.element(handle).toBeInTheDocument();
		expect(parseFloat((handle.element() as HTMLElement).style.left)).toBe(100);
		focusOn('Incoming handle of point 3');
		await userEvent.keyboard('{ArrowRight}');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.keyboard('{ArrowLeft}');
		expect(crds(props).slice(10, 12)).toEqual([228, 100]);
	});

	it('read-only has neither buttons nor fields', async () => {
		const { container } = mount({}, true);
		await expect.element(page.getByTestId('curve-editor')).toBeInTheDocument();
		expect(names(container)).toEqual([]);
		expect(page.getByText('Choose a point to read its X and Y').query()).toBeNull();
	});
});

describe('CurveEditor in a narrow box', () => {
	// 200 × 100. In a box of 300 it is drawn at 1.34: the first point is at (16, 217), the top at
	// (150, 83), the last point at (284, 217).
	const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
	type Point = { x: number; y: number };

	/** An editor of 360 px at most, in a box narrower than that. */
	function mount(width: number) {
		const box = document.createElement('div');
		box.style.width = `${width}px`;
		document.body.append(box);
		const onchange = vi.fn((path: Path) => {
			props.templatePath = path;
		});
		const ongridoptionschange = vi.fn((options: GridOptions) => {
			props.gridOptions = options;
		});
		const props = $state({
			templatePath: TRIANGLE,
			gridOptions: { ...DEFAULT_GRID_OPTIONS } as GridOptions,
			onchange,
			ongridoptionschange,
			size: 360
		});
		render(CurveEditor, { target: box, props });
		return { box, canvas: box.querySelector('canvas')!, onchange, ongridoptionschange };
	}

	/** A mouse event at a place of the canvas: at that very place, which a simulated drag rounds. */
	function send(target: EventTarget, type: string, canvas: HTMLCanvasElement, { x, y }: Point) {
		const { left, top } = canvas.getBoundingClientRect();
		const at = { clientX: left + x, clientY: top + y };
		target.dispatchEvent(new MouseEvent(type, { ...at, bubbles: true, buttons: 1 }));
	}

	/** The middle of the point drawn near `at`: the only white on the canvas. */
	function pointNear(canvas: HTMLCanvasElement, at: Point): Point | null {
		const ratio = canvas.width / canvas.getBoundingClientRect().width;
		const { data, width } = canvas
			.getContext('2d')!
			.getImageData(0, 0, canvas.width, canvas.height);
		const white: Point[] = [];
		for (let i = 0; i < data.length; i += 4) {
			if (Math.min(data[i], data[i + 1], data[i + 2], data[i + 3]) < 255) continue;
			const x = (((i / 4) % width) + 0.5) / ratio;
			const y = (Math.floor(i / 4 / width) + 0.5) / ratio;
			if (Math.hypot(x - at.x, y - at.y) < 12) white.push({ x, y });
		}
		if (white.length === 0) return null;
		const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
		return { x: mean(white.map((p) => p.x)), y: mean(white.map((p) => p.y)) };
	}

	function expectPointAt(canvas: HTMLCanvasElement, at: Point) {
		const drawn = pointNear(canvas, at);
		expect(drawn, `a point near ${at.x}, ${at.y}`).not.toBeNull();
		expect(Math.hypot(drawn!.x - at.x, drawn!.y - at.y)).toBeLessThan(1);
	}

	it('the whole curve is drawn in a narrow box', async () => {
		const { box, canvas } = mount(300);
		await expect.poll(() => canvas.getBoundingClientRect().width).toBe(300);
		expect(canvas.getBoundingClientRect().height).toBe(300);
		expect(canvas.getBoundingClientRect().right).toBeLessThanOrEqual(
			box.getBoundingClientRect().right
		);
		expectPointAt(canvas, { x: 16, y: 217 });
		expectPointAt(canvas, { x: 150, y: 83 });
		expectPointAt(canvas, { x: 284, y: 217 });
	});

	it('a point is dragged to where it is released in a narrow box', async () => {
		const { canvas, onchange } = mount(300);
		await expect.poll(() => canvas.getBoundingClientRect().width).toBe(300);
		send(canvas, 'mousedown', canvas, { x: 284, y: 217 });
		send(document, 'mousemove', canvas, { x: 230, y: 150 });
		send(document, 'mouseup', canvas, { x: 230, y: 150 });
		expect(onchange).toHaveBeenCalled();
		await expect.poll(() => pointNear(canvas, { x: 230, y: 150 })).not.toBeNull();
		expectPointAt(canvas, { x: 230, y: 150 });
	});

	it('it changes size only after a drag', async () => {
		const { box, canvas, onchange, ongridoptionschange } = mount(300);
		const width = () => canvas.getBoundingClientRect().width;
		await expect.poll(width).toBe(300);
		const frames = async (count: number) => {
			for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame);
		};

		send(canvas, 'mousedown', canvas, { x: 150, y: 83 });
		box.style.width = '260px';
		await frames(4);
		expect(width()).toBe(300);
		send(document, 'mousemove', canvas, { x: 170, y: 110 });
		send(document, 'mouseup', canvas, { x: 170, y: 110 });
		await expect.poll(width).toBe(260);
		await frames(4);

		// (170, 110) in the curve's units: 200 of them take 268 px.
		expect(onchange).toHaveBeenCalledTimes(1);
		const { crds } = onchange.mock.lastCall![0];
		expect(crds[2]).toBeCloseTo((170 - 16) / 1.34, 1);
		expect(crds[3]).toBeCloseTo((110 - 16) / 1.34 - 50, 1);
		expect([...crds.slice(0, 2), ...crds.slice(4)]).toEqual([0, 100, 200, 100]);
		expect(ongridoptionschange).toHaveBeenCalledTimes(1);
		// The same point, now that 200 units take 228 px.
		expectPointAt(canvas, { x: 16 + crds[2] * 1.14, y: 16 + (crds[3] + 50) * 1.14 });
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
