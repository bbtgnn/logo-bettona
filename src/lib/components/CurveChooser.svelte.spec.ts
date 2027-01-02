import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import CurveChooser from './CurveChooser.svelte';
import { composition } from '$lib/state/composition';
import { findCurve } from '$lib/state/curve-links';
import {
	PETAL,
	THREE_POINTS,
	WIDE,
	closeStep,
	curve,
	project,
	ring
} from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { pathLibrary } from '$lib/state/path-library';
import { selectRing, selection, startAdding } from '$lib/state/selection.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';

const tile = (id: string) => page.getByTestId(`curve-tile-${id}`);
const custom = () => pathLibrary.entries.filter((e) => !e.builtin);
const first = { kind: 'existing', index: 0 } as const;
const show = (target: { kind: 'existing'; index: number } | { kind: 'new' } = first) =>
	render(CurveChooser, { props: { target, onedit: vi.fn() } });

beforeEach(async () => {
	await page.viewport(1280, 800);
	switchLocale('en');
	selectRing(null);
	project(
		[ring('a', 'u1', 'u2'), { ...ring('b', 'builtin-1'), name: 'Corona' }],
		[curve('u1', 'Petali', PETAL), curve('u2', 'Onde', WIDE), curve('u3', 'Punte', THREE_POINTS)]
	);
	for (const { id } of toasts.items) dismissToast(id);
});

describe('CurveChooser', () => {
	it('says whose curve it is, and shows every curve as the ring it makes', async () => {
		show();
		await expect.element(page.getByRole('heading', { name: 'Curve of Ring 1' })).toBeVisible();
		expect(page.getByTestId(/^curve-tile-/).elements()).toHaveLength(11);
		const drawing = (id: string) => tile(id).element().querySelector('path')!.getAttribute('d');
		expect(new Set(['builtin-0', 'builtin-4', 'builtin-6'].map(drawing)).size).toBe(3);
		const before = drawing('builtin-0');
		composition.ringHeight = 0.4;
		await expect.poll(() => drawing('builtin-0')).not.toBe(before);
	});

	it('marks the one in use, and says who else starts from one and what it would take away', async () => {
		show();
		await expect.element(tile('u1')).toHaveAttribute('aria-pressed', 'true');
		await expect.element(tile('u2')).toHaveAttribute('aria-pressed', 'false');
		await expect.element(tile('u1')).toHaveAccessibleName('Petali');
		await expect.element(tile('builtin-1')).toHaveAccessibleName(/^Curve 2 · used by: Corona/);
		await expect.element(tile('u3')).toHaveAccessibleName('Punte · loses its arrival shape');
	});

	it('tells the arrival shape, and while one is tried that it would go away', async () => {
		show();
		const note = page.getByTestId('curve-note');
		await expect.element(note).toHaveTextContent('In Animate it becomes Onde');
		await userEvent.hover(tile('u3'));
		await expect.element(note).toHaveTextContent('Punte: loses its arrival shape');
		await userEvent.unhover(tile('u3'));
		await expect.element(note).toHaveTextContent('In Animate it becomes Onde');
	});

	it('the pointer tries a curve, and writes nothing', async () => {
		show();
		await userEvent.hover(tile('builtin-3'));
		expect(selection.triedCurveId).toBe('builtin-3');
		await userEvent.hover(tile('builtin-4'));
		expect(selection.triedCurveId).toBe('builtin-4');
		await userEvent.hover(page.getByRole('heading', { name: 'Curve of Ring 1' }));
		expect(selection.triedCurveId).toBeNull();
		closeStep();
		expect(composition.rings[0].curveId).toBe('u1');
		expect(history.canUndo).toBe(false);
	});

	it('a curve that comes under a still pointer is not tried', async () => {
		show();
		const at = { pointerType: 'mouse', bubbles: true, clientX: 100, clientY: 300 };
		const send = (type: string, id: string, more = {}) =>
			tile(id)
				.element()
				.dispatchEvent(new PointerEvent(type, { ...at, ...more }));
		send('pointermove', 'builtin-3');
		expect(selection.triedCurveId).toBe('builtin-3');
		send('pointerdown', 'builtin-3');
		(tile('builtin-3').element() as HTMLElement).click();
		expect(selection.triedCurveId).toBeNull();
		// The page moved, the pointer did not.
		send('pointerenter', 'builtin-4');
		send('pointermove', 'builtin-4');
		expect(selection.triedCurveId).toBeNull();
		send('pointermove', 'builtin-4', { clientX: 103 });
		expect(selection.triedCurveId).toBe('builtin-4');
	});

	it('the second press of a double click applies nothing', async () => {
		show();
		tile('builtin-4')
			.element()
			.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
		expect(composition.rings[0].curveId).toBe('u1');
	});

	it('says in its name who arrives at a curve', async () => {
		show({ kind: 'existing', index: 1 });
		await expect.element(tile('u2')).toHaveAccessibleName('Onde · arrival shape of: Ring 1');
	});

	it('a finger tries nothing', async () => {
		show();
		const touch = { pointerType: 'touch', bubbles: false };
		tile('builtin-3').element().dispatchEvent(new PointerEvent('pointermove', touch));
		expect(selection.triedCurveId).toBeNull();
	});

	it('a press applies, as one step and without a notice', async () => {
		show();
		await tile('u2').click();
		expect(composition.rings[0].curveId).toBe('u2');
		await expect.element(tile('u2')).toHaveAttribute('aria-pressed', 'true');
		expect(toasts.items).toEqual([]);
		// The pointer is still there: what was tried would hide Undo.
		expect(selection.triedCurveId).toBeNull();
		history.undo();
		expect(composition.rings[0].curveId).toBe('u1');
		expect(selection.triedCurveId).toBeNull();
		expect(history.canUndo).toBe(false);
	});

	it('a press that takes the arrival shape away says so, and can be undone there', async () => {
		show();
		await tile('u3').click();
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(toasts.items).toHaveLength(1);
		toasts.items[0].action!.run();
		expect(composition.rings[0]).toMatchObject({ curveId: 'u1', arrivalCurveId: 'u2' });
	});

	it('while adding, a press makes the ring and chooses it', async () => {
		startAdding();
		show({ kind: 'new' });
		await expect
			.element(page.getByRole('heading', { name: 'Curve of the new ring' }))
			.toBeVisible();
		await tile('builtin-3').click();
		expect(composition.rings.map((r) => r.curveId)).toEqual(['u1', 'builtin-1', 'builtin-3']);
		expect(selection).toMatchObject({ selectedId: composition.rings[2].id, adding: false });
		history.undo();
		expect(composition.rings).toHaveLength(2);
	});

	it('the arrows move among the curves and try them, Enter applies', async () => {
		show();
		const tabStops = () =>
			page
				.getByTestId(/^curve-tile-/)
				.elements()
				.filter((t) => (t as HTMLElement).tabIndex === 0);
		expect(tabStops()).toEqual([tile('u1').element()]);
		(tile('u1').element() as HTMLElement).focus();
		await userEvent.keyboard('{Home}');
		await expect.element(tile('builtin-0')).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(tile('builtin-4')).toHaveFocus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(tile('builtin-5')).toHaveFocus();
		expect(selection.triedCurveId).toBe('builtin-5');
		expect(tabStops()).toEqual([tile('builtin-5').element()]);
		expect(composition.rings[0].curveId).toBe('u1');
		await userEvent.keyboard('{Enter}');
		expect(composition.rings[0].curveId).toBe('builtin-5');
		expect(selection.triedCurveId).toBeNull();
		await userEvent.keyboard('{End}');
		await expect.element(tile('u3')).toHaveFocus();
		await userEvent.tab();
		expect(selection.triedCurveId).toBeNull();
	});

	it('nothing stays tried when it goes away', async () => {
		const { unmount } = await show();
		await userEvent.hover(tile('builtin-3'));
		await unmount();
		expect(selection.triedCurveId).toBeNull();
	});

	it('edits the curve of the ring, and makes independent one that others use', async () => {
		project(
			[ring('a', 'u1'), { ...ring('b', 'u1'), name: 'Corona' }],
			[curve('u1', 'Petali', PETAL)]
		);
		const onedit = vi.fn();
		render(CurveChooser, { props: { target: first, onedit } });
		await page.getByTestId('curve-edit').click();
		expect(onedit).toHaveBeenCalledWith('a');
		await page.getByTestId('curve-detach').click();
		expect(findCurve(composition.rings[0].curveId)!.name).toBe('Petali (copy)');
		await expect.element(page.getByTestId('curve-detach')).not.toBeInTheDocument();
		await expect.element(page.getByTestId('curve-edit')).toHaveFocus();
	});

	it('a ring without a curve has nothing to edit', async () => {
		project([ring('a', null)]);
		show();
		await expect.element(tile('builtin-0')).toBeVisible();
		expect(page.getByTestId('curve-edit').query()).toBeNull();
	});
});

describe('the designer\u2019s curves', () => {
	const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10 L20 0"/></svg>';
	const file = (text: string, name: string) => new File([text], name, { type: 'image/svg+xml' });
	const item = async (what: string, id = 'u1') => {
		await page.getByTestId(`curve-menu-${id}`).click();
		await page.getByTestId(`curve-${what}-${id}`).click();
	};

	it('base curves have no menu', async () => {
		show();
		await expect.element(page.getByTestId('curve-menu-u1')).toBeVisible();
		expect(page.getByTestId('curve-menu-builtin-0').query()).toBeNull();
	});

	describe('renaming', () => {
		const field = () => page.getByTestId('curve-rename-input-u1');

		it.each([
			['Enter saves', '{Enter}', 'Mia'],
			['Escape does not', '{Escape}', 'Petali'],
			['leaving the field saves', '{Tab}', 'Mia']
		])('%s', async (_, key, name) => {
			show();
			await item('rename');
			await expect.element(field()).toHaveFocus();
			// The name under it does not show through.
			expect(getComputedStyle(field().element()).backgroundColor).not.toMatch(/, 0\)$/);
			await field().fill('Mia');
			await userEvent.keyboard(key);
			await expect.element(field()).not.toBeInTheDocument();
			expect(findCurve('u1')!.name).toBe(name);
			if (key !== '{Tab}') {
				await expect.element(page.getByTestId('curve-menu-u1')).toHaveFocus();
			}
			closeStep();
			expect(history.canUndo).toBe(name === 'Mia');
		});
	});

	it('duplicating adds a copy and does not apply it', async () => {
		show();
		await item('duplicate');
		const copy = custom().at(-1)!;
		expect(copy.name).toBe('Petali (copy)');
		expect(composition.rings[0].curveId).toBe('u1');
		await expect.element(tile(copy.id)).toHaveFocus();
	});

	it('deleting says who had it, can be undone, and the focus goes beside', async () => {
		show();
		await item('delete');
		expect(findCurve('u1')).toBeNull();
		expect(toasts.items.at(-1)!.message).toContain('Ring 1');
		await expect.element(tile('u2')).toHaveFocus();
		toasts.items.at(-1)!.action!.run();
		expect(composition.rings[0].curveId).toBe('u1');
	});

	it('the last one deleted leaves the focus to a curve', async () => {
		project([ring('a', 'builtin-0')], [curve('u1', 'Petali', PETAL)]);
		show();
		await item('delete');
		await expect.element(tile('builtin-7')).toHaveFocus();
	});

	it('a created curve goes to the ring, in one step', async () => {
		show();
		await page.getByTestId('curve-create').click();
		expect(custom()).toHaveLength(4);
		expect(composition.rings[0].curveId).toBe(custom().at(-1)!.id);
		history.undo();
		expect(custom()).toHaveLength(3);
		expect(composition.rings[0].curveId).toBe('u1');
		expect(history.canUndo).toBe(false);
	});

	it('an imported curve makes the first ring, in one step', async () => {
		project([]);
		show({ kind: 'new' });
		await userEvent.upload(page.getByTestId('curve-import-input'), file(SVG, 'onda.svg'));
		await expect.poll(() => composition.rings).toHaveLength(1);
		expect(findCurve(composition.rings[0].curveId)!.name).toBe('onda');
		history.undo();
		expect(composition.rings).toEqual([]);
		expect(custom()).toEqual([]);
	});

	it('a file without a usable shape changes nothing and says why', async () => {
		show();
		const input = page.getByTestId('curve-import-input');
		await userEvent.upload(input, file('ciao', 'nota.svg'));
		await expect.poll(() => toasts.items.at(-1)?.message).toContain('nota.svg');
		expect(custom()).toHaveLength(3);
		expect(composition.rings[0].curveId).toBe('u1');
		expect((input.element() as HTMLInputElement).value).toBe('');
	});

	it('says how many paths the file had, when it takes one of several', async () => {
		show();
		const input = page.getByTestId('curve-import-input');
		await userEvent.upload(input, file(SVG, 'uno.svg'));
		await expect.poll(() => custom()).toHaveLength(4);
		expect(toasts.items.some((t) => /of 2/.test(t.message))).toBe(false);
		const two = SVG.replace('<path', '<circle r="9"/><path');
		await userEvent.upload(input, file(two, 'due.svg'));
		await expect.poll(() => custom()).toHaveLength(5);
		expect(toasts.items.some((t) => /of 2/.test(t.message))).toBe(true);
	});

	it('the arrows go by the rows that are seen, also with the designer’s curves scrolled', async () => {
		project(
			[ring('a', 'builtin-0')],
			Array.from({ length: 30 }, (_, i) => curve(`c${i}`, `C ${i}`, PETAL))
		);
		show();
		(tile('builtin-0').element() as HTMLElement).focus();
		await userEvent.keyboard('{End}');
		await expect.element(tile('c29')).toHaveFocus();
		await userEvent.keyboard('{Home}{ArrowDown}');
		await expect.element(tile('builtin-4')).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(tile('c0')).toHaveFocus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.element(tile('builtin-4')).toHaveFocus();
	});

	describe('a file still being read when the choice changes', () => {
		/** A file that is read when the test says so. */
		function slowFile() {
			const file = new File([SVG], 'onda.svg', { type: 'image/svg+xml' });
			let finish = () => {};
			const wait = new Promise<void>((resolve) => (finish = resolve));
			file.text = () => wait.then(() => SVG);
			return { file, finish };
		}
		async function choose(file: File) {
			const input = page.getByTestId('curve-import-input').element() as HTMLInputElement;
			Object.defineProperty(input, 'files', { value: [file], configurable: true });
			input.dispatchEvent(new Event('change', { bubbles: true }));
		}

		it('goes to the ring it was for', async () => {
			const { rerender } = await show();
			const { file, finish } = slowFile();
			await choose(file);
			await rerender({ target: { kind: 'existing', index: 1 } });
			finish();
			await expect.poll(() => findCurve(composition.rings[0].curveId)?.name).toBe('onda');
			expect(composition.rings[1].curveId).toBe('builtin-1');
		});

		it('stays among the curves when that ring is gone', async () => {
			const { unmount } = await show();
			const { file, finish } = slowFile();
			await choose(file);
			composition.rings.splice(0, 1);
			await unmount();
			finish();
			await expect.poll(() => custom().map((e) => e.name)).toContain('onda');
			expect(composition.rings.map((r) => r.curveId)).toEqual(['builtin-1']);
		});
	});

	it('sixty of them scroll in a room of their own', async () => {
		project(
			[ring('a', 'builtin-0')],
			Array.from({ length: 60 }, (_, i) => curve(`c${i}`, `C ${i}`, i % 2 ? PETAL : WIDE))
		);
		show();
		const room = page.getByTestId('curve-custom').element();
		expect(room.scrollHeight).toBeGreaterThan(room.clientHeight);
		expect(room.clientHeight).toBeLessThanOrEqual(800 * 0.4);
	});
});
