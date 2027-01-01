import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';

const goto = vi.hoisted(() => vi.fn());
vi.mock('$app/navigation', async (original) => ({
	...(await original<typeof import('$app/navigation')>()),
	goto
}));
import { render } from 'vitest-browser-svelte';
import PathsPage from './+page.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary, updateEntryPath } from '$lib/state/path-library';
import { composition, isRingExpanded } from '$lib/state/composition';
import { resolve } from '$app/paths';
import { drawableRing } from '$lib/state/curve-links';
import { LINE, PETAL, WIDE, curve, ring } from '$lib/state/fixtures/curve-project';
import { deleteCurveWithUndo } from '$lib/state/curve-actions';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import { newRingId } from '$lib/state/ring-id';
import { selection } from '$lib/state/selection.svelte';
import { history } from '$lib/state/history.svelte';
import { m } from '$lib/paraglide/messages';
import { closeStep, project } from '$lib/state/fixtures/curve-project';

describe('Tracciati v2 page', () => {
	beforeEach(async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		selection.curveId = null;
		selection.earlierCurveIds = [];
		// On a desktop: on a phone the panel comes from below, and may close by itself.
		await page.viewport(1280, 800);
	});

	it('lists the base curves as selectable', async () => {
		render(PathsPage);
		await expect.element(page.getByTestId('base-curve-builtin-0')).toBeInTheDocument();
		await expect.element(page.getByTestId('base-curve-builtin-10')).toBeInTheDocument();
	});

	it('creates a custom curve from the Create button', async () => {
		render(PathsPage);
		await page.getByTestId('tracciati-create').click();
		expect(pathLibrary.entries.filter((e) => !e.builtin)).toHaveLength(1);
	});

	it('shows a preview of the selected curve', async () => {
		render(PathsPage);
		await expect.element(page.getByTestId('tracciati-preview')).toBeInTheDocument();
	});

	it('reflects a live path edit of the selected custom curve', async () => {
		render(PathsPage);
		await page.getByTestId('tracciati-create').click();
		const draft = pathLibrary.entries.find((e) => !e.builtin)!;
		const NEW = { cmds: ['M', 'L'] as ('M' | 'L')[], crds: [1, 1, 9, 9] };
		updateEntryPath(draft.id, NEW);
		// the live-resolved entry (what the preview reads) carries the new path
		const live = pathLibrary.entries.find((e) => e.id === draft.id)!;
		expect(live.path).toEqual(NEW);
	});

	it('opens the apply sheet from the "Use this curve" button', async () => {
		composition.rings = [ring('a', 'builtin-3')];
		render(PathsPage);
		await page.getByTestId('tracciati-apply').click();
		await expect.element(page.getByTestId('apply-confirm')).toBeInTheDocument();
	});

	it('says who starts from the curve and who arrives at it, and draws the arrival', async () => {
		project([ring('a', 'builtin-3', 'builtin-0'), ring('b', 'builtin-5')]);
		render(PathsPage);
		const header = page.getByTestId('tracciati-curve-header');
		const arrival = page.getByTestId('tracciati-arrival-shown');
		await page.getByTestId('base-curve-builtin-0').click();
		await expect
			.element(header)
			.toHaveTextContent('Curve 1 · base curve · arrival shape of: Ring 1');
		await expect.element(arrival).toHaveTextContent('With the arrival shape: Ring 1');

		composition.rings = [composition.rings[0], ring('b', 'builtin-0', 'builtin-0')];
		await expect
			.element(header)
			.toHaveTextContent(
				'Curve 1 · base curve · used by: Ring 2 · arrival shape of: Ring 1, Ring 2'
			);
		await expect.element(arrival).toHaveTextContent('With the arrival shape: Ring 1');

		await page.getByTestId('base-curve-builtin-3').click();
		await expect.element(header).toHaveTextContent('Curve 4 · base curve · used by: Ring 1');
		await expect.element(arrival).not.toBeInTheDocument();
	});

	it('on an empty mark, the first curve makes Ring 1 at once', async () => {
		project([]);
		render(PathsPage);
		await page.getByTestId('base-curve-builtin-0').click();
		await expect.element(page.getByText('Becomes Ring 1')).toBeInTheDocument();
		await page.getByTestId('tracciati-apply').click();
		expect(composition.rings.map((r) => r.curveId)).toEqual(['builtin-0']);
		await expect.element(page.getByTestId('apply-confirm')).not.toBeInTheDocument();
		expect(toasts.items.at(-1)!.message).toBe('Ring 1 created');
		await expect.element(page.getByText('Becomes Ring 1')).not.toBeInTheDocument();
	});

	it('with rings, it opens the apply panel on a new ring', async () => {
		project([ring('a', 'builtin-3')]);
		render(PathsPage);
		await page.getByTestId('tracciati-apply').click();
		const input = page.getByTestId('apply-target-new').element().querySelector('input')!;
		expect((input as HTMLInputElement).checked).toBe(true);
	});

	it('a new ring from the panel gives the notice with Undo', async () => {
		project([ring('a', 'builtin-3')]);
		render(PathsPage);
		await page.getByTestId('base-curve-builtin-0').click();
		const curve = pathLibrary.entries.find((e) => e.id === 'builtin-0')!;
		await page.getByTestId('tracciati-apply').click();
		await page.getByTestId('apply-confirm').click();
		expect(composition.rings.map((r) => r.curveId)).toEqual(['builtin-3', 'builtin-0']);
		expect(drawableRing(composition.rings[1]).templatePath).toEqual(curve.path);
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toBe('Ring 2 created');
		notice.action!.run();
		expect(composition.rings.map((r) => r.id)).toEqual(['a']);
	});

	it('Go to Rings opens the new ring', async () => {
		project([ring('a', 'builtin-3')]);
		goto.mockClear();
		render(PathsPage);
		await page.getByTestId('tracciati-apply').click();
		await page.getByTestId('apply-confirm').click();
		toasts.items.at(-1)!.secondaryAction!.run();
		expect(isRingExpanded(composition.rings[1].id)).toBe(true);
		expect(goto).toHaveBeenCalledWith(resolve('/editor'));
	});

	it('after Undo, Go to Rings is no longer offered', async () => {
		project([]);
		goto.mockClear();
		render(PathsPage);
		await page.getByTestId('tracciati-apply').click();
		const notice = toasts.items.at(-1)!;
		expect(notice.secondaryAction!.available!()).toBe(true);
		notice.action!.run();
		expect(composition.rings).toEqual([]);
		expect(notice.secondaryAction!.available!()).toBe(false);
		notice.secondaryAction!.run();
		expect(goto).not.toHaveBeenCalled();
	});

	it('applying to an existing ring replaces its primary curve, preserving other ring fields', async () => {
		composition.rings = [
			{
				id: newRingId(),
				color: '#000',
				curveId: 'builtin-3',
				arrivalCurveId: null,
				morphT: 0,
				ringHeightOverride: 0.1
			}
		];
		render(PathsPage);
		await page.getByTestId('base-curve-builtin-0').click();
		const curve = pathLibrary.entries.find((e) => e.id === 'builtin-0')!;
		await page.getByTestId('tracciati-apply').click();
		await page.getByTestId('apply-target-existing-0').click();
		await page.getByTestId('apply-confirm').click();
		expect(composition.rings).toHaveLength(1);
		expect(composition.rings[0].curveId).toBe('builtin-0');
		expect(drawableRing(composition.rings[0]).templatePath).toEqual(curve.path);
		expect(composition.rings[0].ringHeightOverride).toBe(0.1);
	});

	it('applying a curve that breaks the morph of a ring shows a notice with Undo', async () => {
		pathLibrary.entries = withBuiltinCurves([curve('u1', 'Line', LINE)]);
		composition.rings = [ring('a', 'builtin-0', 'builtin-1')];
		render(PathsPage);
		await page.getByTestId('custom-name-u1').click();
		await page.getByTestId('tracciati-apply').click();
		await page.getByTestId('apply-target-existing-0').click();
		await page.getByTestId('apply-confirm').click();
		expect(composition.rings[0]).toMatchObject({ curveId: 'u1', arrivalCurveId: null });
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toContain('Ring 1');
		notice.action!.run();
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-1');
	});

	describe('main area', () => {
		const header = () => page.getByTestId('tracciati-curve-header');

		it('heads the curve with its kind and the rings that use it', async () => {
			pathLibrary.entries = withBuiltinCurves([curve('u1', 'Petali', PETAL)]);
			composition.rings = [
				ring('a', 'builtin-0'),
				ring('b', 'u1'),
				ring('c', 'builtin-0'),
				{ ...ring('d', 'builtin-1', 'u1'), name: 'Onde' }
			];
			render(PathsPage);
			await page.getByTestId('custom-name-u1').click();
			await expect
				.element(header())
				.toHaveTextContent('Petali · custom curve · used by: Ring 2 · arrival shape of: Onde');
		});

		it('says when no ring uses the curve', async () => {
			composition.rings = [];
			render(PathsPage);
			await page.getByTestId('base-curve-builtin-0').click();
			await expect
				.element(header())
				.toHaveTextContent('Curve 1 · base curve · not used in the mark');
		});

		it('edits a custom curve in the main editor', async () => {
			pathLibrary.entries = withBuiltinCurves([curve('u1', 'Petali', PETAL)]);
			render(PathsPage);
			await page.getByTestId('custom-name-u1').click();
			const editor = page.getByTestId('tracciati-editor');
			await editor.getByTestId('grid-snap-toggle').click();
			const entry = pathLibrary.entries.find((e) => e.id === 'u1')!;
			expect(entry.gridOptions).toEqual({ visible: true, snap: true, density: 8 });
		});

		it('a point chosen on a curve is not chosen on the next one', async () => {
			pathLibrary.entries = withBuiltinCurves([
				curve('u1', 'Petali', PETAL),
				curve('u2', 'Onde', WIDE)
			]);
			render(PathsPage);
			await page.getByTestId('custom-name-u1').click();
			const editor = page.getByTestId('tracciati-editor');
			const x = editor.getByTestId('curve-point-x');
			const point = editor.getByRole('button', { name: 'Point 2', exact: true });
			await expect.element(point).toBeInTheDocument();
			(point.element() as HTMLElement).focus();
			await expect.element(x).toHaveValue(100);
			// An edit, which makes the curve a new object, leaves the point in use.
			await userEvent.keyboard('{ArrowLeft}');
			await expect.element(x).not.toHaveValue(100);

			await page.getByTestId('custom-name-u2').click();
			await expect.element(header()).toHaveTextContent('Onde');
			await expect.element(editor.getByText('Choose a point to read its X and Y')).toBeVisible();
			expect(x.query()).toBeNull();
			await expect.element(point).toHaveAttribute('aria-pressed', 'false');
		});

		it('shows a base curve without handles and offers a copy to edit', async () => {
			render(PathsPage);
			await page.getByTestId('base-curve-builtin-0').click();
			const editor = page.getByTestId('tracciati-editor');
			await expect.element(editor.getByTestId('curve-editor')).toBeInTheDocument();
			await expect.element(editor.getByTestId('grid-snap-toggle')).not.toBeInTheDocument();
			await page.getByTestId('tracciati-duplicate-to-edit').click();
			const copy = pathLibrary.entries.find((e) => !e.builtin)!;
			expect(copy.name).toBe('Curve 1 (copy)');
			await expect.element(header()).toHaveTextContent('Curve 1 (copy) · custom curve');
			await expect.element(editor.getByTestId('grid-snap-toggle')).toBeInTheDocument();
		});

		it('goes back to the first base curve when the selected one disappears', async () => {
			pathLibrary.entries = withBuiltinCurves([curve('u1', 'Petali', PETAL)]);
			render(PathsPage);
			await page.getByTestId('custom-name-u1').click();
			await expect.element(header()).toHaveTextContent('Petali');
			deleteCurveWithUndo(pathLibrary.entries.find((e) => e.id === 'u1')!);
			await expect.element(header()).toHaveTextContent('Curve 1 · base curve');
		});

		it('remembers the chosen curve from one visit to the next', async () => {
			const { unmount } = await render(PathsPage);
			await page.getByTestId('base-curve-builtin-8').click();
			await expect.element(header()).toHaveTextContent('Curve 9 · base curve');
			await unmount();
			render(PathsPage);
			await expect.element(header()).toHaveTextContent('Curve 9 · base curve');
		});

		it('goes back to the first one when the chosen curve was deleted in the meantime', async () => {
			pathLibrary.entries = withBuiltinCurves([curve('u1', 'Petali', PETAL)]);
			const { unmount } = await render(PathsPage);
			await page.getByTestId('custom-name-u1').click();
			await unmount();
			pathLibrary.entries = withBuiltinCurves([]);
			render(PathsPage);
			await expect.element(header()).toHaveTextContent('Curve 1 · base curve');
		});

		it('shows the dashed hint only when no ring uses the curve', async () => {
			composition.rings = [ring('a', 'builtin-0')];
			render(PathsPage);
			const hint = page.getByText('Dashed: it would become a new outer ring');
			await page.getByTestId('base-curve-builtin-1').click();
			await expect.element(hint).toBeInTheDocument();
			await page.getByTestId('base-curve-builtin-0').click();
			await expect.element(hint).not.toBeInTheDocument();
		});
	});

	describe('curve list', () => {
		const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10 L20 0"/></svg>';
		const custom = () => pathLibrary.entries.filter((e) => !e.builtin);

		it('counts the rings that use each curve', async () => {
			composition.rings = [ring('a', 'builtin-0'), ring('b', 'builtin-0')];
			render(PathsPage);
			await expect.element(page.getByTestId('curve-uses-builtin-0')).toHaveTextContent('×2');
			await expect
				.element(page.getByTestId('curve-uses-builtin-0'))
				.toHaveAttribute('title', 'Rings using it: 2');
			await expect.element(page.getByTestId('curve-uses-builtin-1')).not.toBeInTheDocument();
		});

		it('counts a ring using a curve as start and arrival once', async () => {
			pathLibrary.entries = withBuiltinCurves([curve('u1', 'Petali', PETAL)]);
			composition.rings = [ring('a', 'u1', 'u1')];
			render(PathsPage);
			await expect.element(page.getByTestId('curve-uses-u1')).toHaveTextContent('×1');
		});

		it('copies a base curve from the list and selects the copy', async () => {
			const before = JSON.parse(
				JSON.stringify(pathLibrary.entries.find((e) => e.id === 'builtin-0'))
			);
			render(PathsPage);
			await page.getByTestId('base-copy-builtin-0').click();
			expect(custom()).toHaveLength(1);
			await expect
				.element(page.getByTestId('tracciati-curve-header'))
				.toHaveTextContent('Curve 1 (copy) · custom curve');
			expect(pathLibrary.entries.find((e) => e.id === 'builtin-0')).toEqual(before);
		});

		it('imports an SVG as a new curve named after the file', async () => {
			project([]);
			render(PathsPage);
			await userEvent.upload(
				page.getByTestId('tracciati-import-input'),
				new File([SVG], 'onda.svg', { type: 'image/svg+xml' })
			);
			await expect.poll(() => custom().map((e) => e.name)).toEqual(['onda']);
			await expect
				.element(page.getByTestId('tracciati-curve-header'))
				.toHaveTextContent('onda · custom curve');
			closeStep();
			history.undo();
			await expect.poll(() => custom()).toHaveLength(0);
			await expect
				.element(page.getByTestId('tracciati-curve-header'))
				.toHaveTextContent('Curve 1 · base curve');
		});

		const press = (testId: string) => () => page.getByTestId(testId).click();

		it.each([
			['a copy of a base curve', press('base-copy-builtin-3'), 'Curve 4 (copy)'],
			['a copy of a custom curve', press('custom-duplicate-u1'), 'Petali (copy)'],
			['a created curve', press('tracciati-create'), 'New curve 1 · custom curve'],
			[
				'an imported curve',
				() =>
					userEvent.upload(
						page.getByTestId('tracciati-import-input'),
						new File([SVG], 'onda.svg', { type: 'image/svg+xml' })
					),
				'onda'
			]
		])('Undo of %s goes back to the curve chosen before, Redo to it', async (_, add, name) => {
			project([], [curve('u1', 'Petali', PETAL)]);
			render(PathsPage);
			const header = page.getByTestId('tracciati-curve-header');
			await page.getByTestId('base-curve-builtin-8').click();
			await add();
			await expect.element(header).toHaveTextContent(name);
			closeStep();
			history.undo();
			await expect.element(header).toHaveTextContent('Curve 9 · base curve');
			history.redo();
			await expect.element(header).toHaveTextContent(name);
		});

		it('goes back as many choices as the curves that are gone', async () => {
			project([]);
			render(PathsPage);
			const header = page.getByTestId('tracciati-curve-header');
			await page.getByTestId('base-curve-builtin-8').click();
			for (const copies of [1, 2]) {
				await page.getByTestId('tracciati-create').click();
				await expect.poll(() => custom()).toHaveLength(copies);
				closeStep();
			}
			history.undo();
			history.undo();
			await expect.element(header).toHaveTextContent('Curve 9 · base curve');
		});

		it('says how many paths the file had, when it takes one of several', async () => {
			render(PathsPage);
			const input = page.getByTestId('tracciati-import-input');
			// Notices of earlier tests would go away by themselves in the middle of this one.
			for (const { id } of toasts.items) dismissToast(id);
			await userEvent.upload(input, new File([SVG], 'uno.svg', { type: 'image/svg+xml' }));
			await expect.poll(() => custom()).toHaveLength(1);
			expect(toasts.items).toHaveLength(0);

			const two = SVG.replace('<path', '<circle r="9"/><path');
			await userEvent.upload(input, new File([two], 'due.svg', { type: 'image/svg+xml' }));
			await expect.poll(() => custom()).toHaveLength(2);
			expect(toasts.items.at(-1)!.message).toBe(m.toast_svg_one_of({ count: 2 }));
		});

		it('a file without a usable shape adds nothing and says why', async () => {
			render(PathsPage);
			const input = page.getByTestId('tracciati-import-input');
			await userEvent.upload(input, new File(['ciao'], 'nota.svg', { type: 'image/svg+xml' }));
			await expect
				.poll(() => toasts.items.at(-1)?.message)
				.toBe(m.editor_svg_unreadable({ file: 'nota.svg' }));
			expect(custom()).toHaveLength(0);
			expect((input.element() as HTMLInputElement).value).toBe('');
		});
	});

	describe('empty mark', () => {
		it('on an empty mark, "In the mark" shows the two doors', async () => {
			project([]);
			render(PathsPage);
			const doors = page.getByTestId('tracciati-in-mark').getByTestId('empty-mark');
			await expect.element(doors).toBeInTheDocument();
			await expect
				.element(doors.getByTestId('tracciati-apply'))
				.toHaveTextContent('Use this curve');
			await expect.element(doors.getByText('Becomes Ring 1')).toBeInTheDocument();
			expect(page.getByTestId('tracciati-apply').elements()).toHaveLength(1);
			expect(page.getByTestId('mark-preview').query()).toBeNull();
		});

		it('with rings, "In the mark" shows the mark', async () => {
			project([ring('a', 'builtin-0')]);
			render(PathsPage);
			await expect.element(page.getByTestId('mark-preview')).toBeInTheDocument();
			expect(page.getByTestId('empty-mark').query()).toBeNull();
		});
	});
});
