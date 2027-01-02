import { page, userEvent } from 'vitest/browser';
import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Path } from '$lib/types';
import CurveEditorPanel from './CurveEditorPanel.svelte';
import { composition } from '$lib/state/composition';
import { findCurve } from '$lib/state/curve-links';
import { closeStep, curve, project, ring } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { removeRingMorph } from '$lib/state/animation';
import { pathLibrary } from '$lib/state/path-library';
import { selection } from '$lib/state/selection.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import { m } from '$lib/paraglide/messages';

// 200 × 100, drawn centred with 16 px around. In a drawing of 360 px the scale is
// (360 - 32) / 200, and the top of the triangle sits at (180, 98).
const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
const OTHER_TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 50, 20, 200, 100] };

const panel = () => page.getByTestId('curve-editor-panel');

/** A place of a drawing of 360 px, in one as large as this: it takes the room it has. */
function placeIn(canvas: Element, { x, y }: { x: number; y: number }) {
	const scale = (canvas.getBoundingClientRect().width - 32) / 328;
	return { x: 16 + (x - 16) * scale, y: 16 + (y - 16) * scale };
}

async function dragTop(from = { x: 180, y: 98 }, to = { x: 220, y: 130 }) {
	const canvas = panel().element().querySelector('canvas')!;
	const target = page.elementLocator(canvas);
	await userEvent.dragAndDrop(target, target, {
		sourcePosition: placeIn(canvas, from),
		targetPosition: placeIn(canvas, to)
	});
}

function open(ringId = 'one', onclose = vi.fn()) {
	render(CurveEditorPanel, { ringId, onclose });
	return onclose;
}

describe('CurveEditorPanel', () => {
	beforeEach(() => {
		switchLocale('en');
	});
	afterEach(() => {
		for (const { id } of toasts.items) dismissToast(id);
	});

	it('titles the panel with the curve and the ring', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toHaveTextContent('Edit “A”');
		await expect.element(panel()).toHaveTextContent('Ring 1');
	});

	it('says when other rings share the curve', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toHaveTextContent('Also used by Ring 2: edits apply there too');
	});

	it('makes a shared curve independent before it is touched', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [curve('a', 'A', TRIANGLE)]);
		closeStep();
		const onclose = open();
		await panel().getByRole('button', { name: m.curve_detach() }).click();
		const [one, two] = composition.rings.map((r) => r.curveId);
		expect(one).not.toBe('a');
		expect(two).toBe('a');
		expect(findCurve(one)!.path).toEqual(TRIANGLE);
		await expect.element(panel()).not.toHaveTextContent('Also used by');
		await expect.element(page.getByRole('heading', { name: 'Edit “A (copy)”' })).toHaveFocus();
		expect(onclose).not.toHaveBeenCalled();
		closeStep();
		history.undo();
		expect(composition.rings.map((r) => r.curveId)).toEqual(['a', 'a']);
		await expect.element(panel()).toHaveTextContent('Also used by Ring 2');
	});

	it('one button closes it, after the title and before the drawing', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toBeInTheDocument();
		const names = [...panel().element().querySelectorAll('button')].map(
			(b) => b.getAttribute('aria-label') ?? b.textContent!.trim()
		);
		expect(names.filter((name) => name === m.curve_panel_done())).toHaveLength(1);
		expect(names[0]).toBe(m.curve_panel_done());
	});

	it('says that a base curve is copied at the first edit', async () => {
		project([ring('one', 'builtin-0')]);
		open();
		await expect.element(panel()).toHaveTextContent(m.curve_panel_base());
		expect(panel().getByRole('button', { name: m.curve_detach() }).query()).toBeNull();
	});

	it('a drag reshapes the curve the ring uses, and every ring that uses it', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await dragTop();
		expect(findCurve('a')!.path).not.toEqual(TRIANGLE);
		expect(composition.rings.map((r) => r.curveId)).toEqual(['a', 'a']);
	});

	it('a drag on a base curve moves the ring to a copy, and the title follows', async () => {
		project([ring('one', 'builtin-0')]);
		// A base curve with the triangle's shape, so the drag hits its top point.
		pathLibrary.entries = pathLibrary.entries.map((e) =>
			e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
		);
		open();
		await dragTop();
		expect(composition.rings[0].curveId).not.toBe('builtin-0');
		expect(findCurve('builtin-0')!.path).toEqual(TRIANGLE);
		await expect.element(panel()).toHaveTextContent('Edit “Curve 1 (copy)”');
	});

	it.each(['shape', 'arrival'] as const)(
		'nothing moves under the pointer when a drag makes the copy of a base curve (%s)',
		async (slot) => {
			project([ring('one', 'builtin-0', 'builtin-0')]);
			pathLibrary.entries = pathLibrary.entries.map((e) =>
				e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
			);
			render(CurveEditorPanel, { ringId: 'one', slot, onclose: vi.fn() });
			const canvas = panel().element().querySelector('canvas')!;
			const { left, top } = canvas.getBoundingClientRect();
			const send = (target: EventTarget, type: string, x: number, y: number) => {
				const at = placeIn(canvas, { x, y });
				const place = { clientX: left + at.x, clientY: top + at.y };
				target.dispatchEvent(new MouseEvent(type, { ...place, bubbles: true, buttons: 1 }));
			};
			const used = () => composition.rings[0][slot === 'shape' ? 'curveId' : 'arrivalCurveId'];

			send(canvas, 'mousedown', 180, 98);
			send(document, 'mousemove', 190, 108);
			await expect.poll(used).not.toBe('builtin-0');
			await tick();
			expect(canvas.getBoundingClientRect().top).toBe(top);
			await expect.element(panel()).toHaveTextContent(m.curve_panel_base());

			send(document, 'mouseup', 190, 108);
			await expect.element(panel()).not.toHaveTextContent(m.curve_panel_base());
			await expect.element(panel()).toHaveTextContent('Edit “Curve 1 (copy)”');
		}
	);

	it('grid switches work on a base curve, and its copy keeps them', async () => {
		project([ring('one', 'builtin-0')]);
		pathLibrary.entries = pathLibrary.entries.map((e) =>
			e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
		);
		open();
		const snap = page.getByTestId('grid-snap-toggle');
		await snap.click();
		await expect.element(snap).toBeChecked();
		await dragTop();
		const copy = findCurve(composition.rings[0].curveId)!;
		expect(copy.builtin).toBeFalsy();
		expect(copy.gridOptions).toMatchObject({ snap: true });
		await expect.element(snap).toBeChecked();
	});

	it('the copy of a base curve stays where it was put when the grid is switched', async () => {
		project([ring('one', 'builtin-0')]);
		pathLibrary.entries = pathLibrary.entries.map((e) =>
			e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
		);
		const curves = pathLibrary.entries.length;
		open();
		await page.getByTestId('grid-snap-toggle').click();
		await dragTop();
		const { curveId } = composition.rings[0];
		const placed = findCurve(curveId)!;
		expect(placed.gridOptions).toMatchObject({ snap: true, frame: { x: 0, y: -50, side: 200 } });

		await page.getByTestId('grid-visible-toggle').click();
		// The step of the grid is 41 px: the point went to its fifth column and third row.
		await dragTop({ x: 221, y: 139 }, { x: 262, y: 180 });
		const moved = findCurve(composition.rings[0].curveId)!;
		expect(moved.id).toBe(curveId);
		expect(pathLibrary.entries).toHaveLength(curves + 1);
		const others = (crds: number[]) => [...crds.slice(0, 2), ...crds.slice(4)];
		expect(others(moved.path.crds)).toEqual(others(placed.path.crds));
		expect(moved.path.crds.slice(2, 4)).not.toEqual(placed.path.crds.slice(2, 4));
	});

	it('a drag keeps the morph of a ring that shares the curve', async () => {
		project(
			[ring('one', 'a'), ring('two', 'a', 'c')],
			[curve('a', 'A', TRIANGLE), curve('c', 'C', OTHER_TRIANGLE)]
		);
		open();
		await dragTop();
		expect(composition.rings[1].arrivalCurveId).toBe('c');
		expect(toasts.items).toEqual([]);
	});

	it('closes with Done and with Escape', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		const onclose = open();
		await page.getByTestId('curve-editor-panel-done').click();
		expect(onclose).toHaveBeenCalledTimes(1);
		await userEvent.keyboard('{Escape}');
		expect(onclose).toHaveBeenCalledTimes(2);
	});

	it('goes away with its ring', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toBeInTheDocument();
		composition.rings = [];
		await expect.element(panel()).not.toBeInTheDocument();
	});

	describe('on the arrival shape', () => {
		function openArrival(curveId: string, arrivalId: string) {
			project(
				[{ ...ring('one', curveId, arrivalId), name: 'Petals' }],
				[curve('a', 'A', TRIANGLE), curve('c', 'C', OTHER_TRIANGLE)]
			);
			const onclose = vi.fn();
			return { onclose, ...render(CurveEditorPanel, { ringId: 'one', slot: 'arrival', onclose }) };
		}

		it('reshapes that curve and leaves the starting one alone', async () => {
			openArrival('c', 'a');
			await expect.element(panel()).toHaveTextContent('Edit “A”');
			await expect.element(panel()).toHaveTextContent(m.curve_panel_arrival());
			await dragTop();
			expect(findCurve('a')!.path).not.toEqual(TRIANGLE);
			expect(findCurve('c')!.path).toEqual(OTHER_TRIANGLE);
			expect(composition.rings[0]).toMatchObject({ curveId: 'c', arrivalCurveId: 'a' });
		});

		it('copies a base curve at the first edit, for the arrival shape only', async () => {
			project([ring('one', 'builtin-0', 'builtin-0')]);
			pathLibrary.entries = pathLibrary.entries.map((e) =>
				e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
			);
			render(CurveEditorPanel, { ringId: 'one', slot: 'arrival', onclose: vi.fn() });
			await expect.element(panel()).toHaveTextContent(m.curve_panel_base());
			await expect.element(panel()).not.toHaveTextContent(m.curve_panel_both());
			await dragTop();
			expect(composition.rings[0].curveId).toBe('builtin-0');
			expect(composition.rings[0].arrivalCurveId).not.toBe('builtin-0');
			expect(findCurve('builtin-0')!.path).toEqual(TRIANGLE);
		});

		it('says when the same curve is the starting shape too', async () => {
			openArrival('a', 'a');
			await expect.element(panel()).toHaveTextContent(m.curve_panel_both());
		});

		it('names the ring for the canvas while it is open', async () => {
			const { unmount } = openArrival('c', 'a');
			await expect.element(panel()).toBeInTheDocument();
			expect(selection.editedArrivalId).toBe('one');
			await unmount();
			expect(selection.editedArrivalId).toBeNull();
		});

		it('closes once when the arrival shape goes away', async () => {
			const { onclose } = openArrival('c', 'a');
			await expect.element(panel()).toBeInTheDocument();
			removeRingMorph(0);
			await expect.element(panel()).not.toBeInTheDocument();
			expect(onclose).toHaveBeenCalledOnce();
		});

		it.each(['done', 'gone'])(
			'gives the focus to the row of the ring when its opener is gone (%s)',
			async (how) => {
				const row = document.createElement('div');
				row.tabIndex = -1;
				row.dataset.ringRow = 'one';
				document.body.append(row);
				openArrival('c', 'a');
				await expect.element(panel()).toBeInTheDocument();
				if (how === 'done') await page.getByTestId('curve-editor-panel-done').click();
				else removeRingMorph(0);
				await expect.poll(() => document.activeElement).toBe(row);
				row.remove();
			}
		);
	});

	it('follows its ring when an earlier ring goes away', async () => {
		project(
			[ring('zero', 'b'), ring('one', 'a')],
			[curve('a', 'A', TRIANGLE), curve('b', 'B', TRIANGLE)]
		);
		open('one');
		await expect.element(panel()).toHaveTextContent('Ring 2');
		composition.rings = composition.rings.slice(1);
		await expect.element(panel()).toHaveTextContent('Edit “A”');
		await expect.element(panel()).toHaveTextContent('Ring 1');
	});

	it('takes the focus when it opens, named by its title', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toBeInTheDocument();
		expect(panel().element().contains(document.activeElement)).toBe(true);
		await expect.element(page.getByRole('complementary', { name: 'Edit “A”' })).toBeInTheDocument();
	});

	it('gives the focus back to the button that opened it', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		const opener = document.createElement('button');
		opener.textContent = 'Edit';
		document.body.append(opener);
		opener.focus();
		open();
		await page.getByTestId('curve-editor-panel-done').click();
		expect(document.activeElement).toBe(opener);
		opener.remove();
	});
});
