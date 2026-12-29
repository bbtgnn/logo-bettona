import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CurveEditor from './CurveEditor.svelte';
import { DEFAULT_GRID_OPTIONS } from '$lib/types';
import type { Path } from '$lib/types';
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

	/** The points as the editor draws them, which is how it reports them. */
	const drawn = (crds: number[]) =>
		crds.map((c, i) => expect.closeTo((i % 2 ? 88 : 16) + c * 1.44, 3));

	/** An editor whose edits come back as its shape at once, as they do in the app. */
	function mount(templatePath: Path = TRIANGLE) {
		const onchange = vi.fn((path: Path) => {
			props.templatePath = path;
		});
		const props = $state({ templatePath, gridOptions: DEFAULT_GRID_OPTIONS, onchange });
		const { container } = render(CurveEditor, props);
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
