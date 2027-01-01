import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach, vi } from 'vitest';

const goto = vi.hoisted(() => vi.fn());
vi.mock('$app/navigation', async (original) => ({
	...(await original<typeof import('$app/navigation')>()),
	goto
}));
import { resolve } from '$app/paths';
import { render } from 'vitest-browser-svelte';
import EditorPage from './+page.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { composition, setRingExpanded } from '$lib/state/composition';
import { curve, project, ring } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { removeRing } from '$lib/state/animation';
import { selectRing, selection } from '$lib/state/selection.svelte';

describe('Editor page', () => {
	beforeEach(() => switchLocale('en'));

	it('does not render the Animation section', async () => {
		render(EditorPage);
		await expect.element(page.getByText('Animation', { exact: true })).not.toBeInTheDocument();
	});

	it('no longer shows the kaleidoscope panel', async () => {
		render(EditorPage);
		expect(page.getByText('Kaleidoscope', { exact: true }).query()).toBeNull();
		expect(page.getByLabelText('Sectors', { exact: true }).query()).toBeNull();
	});

	it('adds rings only through Tracciati: the add button goes to Paths', async () => {
		project([ring('one', 'a')], [curve('a', 'A', { cmds: ['M', 'L'], crds: [0, 0, 10, 10] })]);
		goto.mockClear();
		render(EditorPage);
		await page.getByTestId('rings-add').click();
		expect(goto).toHaveBeenCalledWith(resolve('/paths'));
		expect(composition.rings).toHaveLength(1);
	});

	it('tells the order of the rings in the list header', async () => {
		render(EditorPage);
		await expect.element(page.getByText('(inside out)')).toBeInTheDocument();
	});

	it('shows an empty-state message pointing to Tracciati when there are no rings', async () => {
		composition.rings = [];
		render(EditorPage);
		await expect
			.element(page.getByText('No rings yet. Create one from Paths.'))
			.toBeInTheDocument();
	});

	it('opens the panel for the ring being edited, one at a time', async () => {
		project(
			[ring('one', 'a'), { ...ring('two', 'a'), name: 'Petali' }],
			[curve('a', 'A', { cmds: ['M', 'L'], crds: [0, 0, 10, 10] })]
		);
		setRingExpanded('one', true);
		setRingExpanded('two', true);
		render(EditorPage);
		const panel = page.getByTestId('curve-editor-panel');
		await page.getByTestId('ring-shape-edit-0').click();
		await expect.element(panel).toHaveTextContent('Ring 1');
		await page.getByTestId('ring-shape-edit-1').click();
		await expect.element(panel).toHaveTextContent('Ring 2 “Petali”');
		expect(page.getByTestId('curve-editor-panel').elements()).toHaveLength(1);
		await page.getByTestId('curve-editor-panel-done').click();
		await expect.element(panel).not.toBeInTheDocument();
	});

	it('closes the panel when its ring is deleted', async () => {
		project([ring('one', 'a')], [curve('a', 'A', { cmds: ['M', 'L'], crds: [0, 0, 10, 10] })]);
		setRingExpanded('one', true);
		render(EditorPage);
		await page.getByTestId('ring-shape-edit-0').click();
		await expect.element(page.getByTestId('curve-editor-panel')).toBeInTheDocument();
		removeRing(0);
		await expect.element(page.getByTestId('curve-editor-panel')).not.toBeInTheDocument();
	});

	describe('a ring moved from the keyboard, for a screen reader', () => {
		const shape = curve('a', 'A', { cmds: ['M', 'L'], crds: [0, 0, 10, 10] });
		const order = () => composition.rings.map((r) => r.id);
		const handle = (n: number) =>
			page.getByRole('button', { name: new RegExp(`· Ring ${n}\\b`) }).first();
		const said = (container: HTMLElement) =>
			container.querySelector<HTMLElement>('p[role="status"]')!;
		const SECOND = 'Ring 2 · A: now number 2 of 3, from the inside';

		async function moveDown(n: number) {
			(handle(n).element() as HTMLElement).focus();
			await userEvent.keyboard('{ArrowDown}');
		}
		beforeEach(() => project([ring('one', 'a'), ring('two', 'a'), ring('three', 'a')], [shape]));

		it('Undo takes away what was said of the move, and the same move says it again', async () => {
			const { container } = await render(EditorPage);
			await moveDown(1);
			expect(order()).toEqual(['two', 'one', 'three']);
			await expect.element(said(container)).toHaveTextContent(SECOND);
			history.undo();
			expect(order()).toEqual(['one', 'two', 'three']);
			await expect.element(said(container)).toHaveTextContent(/^$/);
			await moveDown(1);
			await expect.element(said(container)).toHaveTextContent(SECOND);
		});

		it('another ring that goes to the same place is said too, with the same words', async () => {
			const { container } = await render(EditorPage);
			await moveDown(1);
			await expect.element(said(container)).toHaveTextContent(SECOND);
			// A screen reader speaks when something is added there, not when it stays as it was.
			let added = 0;
			const observer = new MutationObserver((list) => {
				for (const { addedNodes } of list) added += addedNodes.length;
			});
			observer.observe(said(container), { childList: true, subtree: true });
			await moveDown(1);
			expect(order()).toEqual(['one', 'two', 'three']);
			await expect.poll(() => added).toBeGreaterThan(0);
			observer.disconnect();
			await expect.element(said(container)).toHaveTextContent(SECOND);
		});
	});

	it('Escape deselects the ring', async () => {
		project([ring('one', 'a')], [curve('a', 'A', { cmds: ['M', 'L'], crds: [0, 0, 10, 10] })]);
		render(EditorPage);
		selectRing('one');
		await userEvent.keyboard('{Escape}');
		expect(selection.selectedId).toBeNull();
	});
});
