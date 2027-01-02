import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import EditorPage from './+page.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { composition } from '$lib/state/composition';
import { closeStep, curve, project, ring } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { removeRing } from '$lib/state/animation';
import { selectRing, selection } from '$lib/state/selection.svelte';

describe('Editor page', () => {
	const shape = curve('a', 'A', { cmds: ['M', 'L'], crds: [0, 0, 10, 10] });
	const title = (n: number) => page.getByRole('button', { name: new RegExp(`^Ring ${n}`) });

	beforeEach(() => {
		switchLocale('en');
		selectRing(null);
	});

	it('on arrival shows the values of the whole mark, and no curve', async () => {
		project([ring('one', 'a')], [shape]);
		render(EditorPage);
		await expect.element(page.getByTestId('work-whole')).toHaveAttribute('aria-current', 'true');
		await expect.element(page.getByTestId('mark-copies-input')).toBeInTheDocument();
		await expect.element(page.getByTestId('colors-reapply')).toBeInTheDocument();
		expect(page.getByTestId('curve-chooser').query()).toBeNull();
	});

	it('a ring shows its curve and its values, and nothing of the mark', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [shape]);
		render(EditorPage);
		await title(2).click();
		await expect.element(page.getByRole('heading', { name: 'Curve of Ring 2' })).toBeVisible();
		await expect.element(page.getByTestId('ring-height-1-input')).toBeInTheDocument();
		expect(page.getByTestId('mark-copies-input').query()).toBeNull();
		expect(page.getByTestId('colors-reapply').query()).toBeNull();
	});

	it('a ring that goes away leaves the whole mark, and comes back with Undo', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [shape]);
		render(EditorPage);
		await title(2).click();
		removeRing(1);
		closeStep();
		await expect.element(page.getByTestId('mark-copies-input')).toBeInTheDocument();
		history.undo();
		await expect.element(page.getByTestId('ring-height-1-input')).toBeInTheDocument();
	});

	it('adding a ring shows the curves only, and the first press on one makes it', async () => {
		project([ring('one', 'a')], [shape]);
		render(EditorPage);
		await page.getByTestId('rings-add').click();
		await expect.element(page.getByTestId('curve-chooser')).toBeVisible();
		expect(page.getByTestId(/^ring-height-/).query()).toBeNull();
		expect(page.getByTestId('mark-copies-input').query()).toBeNull();
		await page.getByTestId('curve-tile-builtin-2').click();
		expect(composition.rings.map((r) => r.curveId)).toEqual(['a', 'builtin-2']);
		await expect.element(page.getByRole('heading', { name: 'Curve of Ring 2' })).toBeVisible();
	});

	it('with no rings shows the curves, not the values of a mark that is not there', async () => {
		project([]);
		render(EditorPage);
		await expect.element(page.getByTestId('curve-chooser')).toBeVisible();
		expect(page.getByTestId('mark-copies-input').query()).toBeNull();
	});

	it('does not render the Animation section', async () => {
		render(EditorPage);
		await expect.element(page.getByText('Animation', { exact: true })).not.toBeInTheDocument();
	});

	it('no longer shows the kaleidoscope panel', async () => {
		render(EditorPage);
		expect(page.getByText('Kaleidoscope', { exact: true }).query()).toBeNull();
		expect(page.getByLabelText('Sectors', { exact: true }).query()).toBeNull();
	});

	it('tells the order of the rings in the list header', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [shape]);
		render(EditorPage);
		await expect.element(page.getByText('(inside out)')).toBeInTheDocument();
	});

	it('opens the points editor of the ring, and closes it with the ring', async () => {
		project([ring('one', 'a'), { ...ring('two', 'a'), name: 'Petali' }], [shape]);
		render(EditorPage);
		const panel = page.getByTestId('curve-editor-panel');
		selectRing('two');
		await page.getByTestId('curve-edit').click();
		await expect.element(panel).toHaveTextContent('Ring 2 “Petali”');
		await page.getByTestId('curve-editor-panel-done').click();
		await expect.element(panel).not.toBeInTheDocument();
		await page.getByTestId('curve-edit').click();
		await expect.element(panel).toBeInTheDocument();
		removeRing(1);
		await expect.element(panel).not.toBeInTheDocument();
	});

	describe('a ring moved from the keyboard, for a screen reader', () => {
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

	it('Escape goes back to the whole mark, with the focus', async () => {
		project([ring('one', 'a')], [shape]);
		render(EditorPage);
		await title(1).click();
		(page.getByTestId('curve-edit').element() as HTMLElement).focus();
		await userEvent.keyboard('{Escape}');
		expect(selection.selectedId).toBeNull();
		await expect.element(page.getByTestId('work-whole')).toHaveFocus();
	});

	it('Escape in the points editor closes it, and the ring is still the one in use', async () => {
		project([ring('one', 'a')], [shape]);
		render(EditorPage);
		await title(1).click();
		await page.getByTestId('curve-edit').click();
		await expect.element(page.getByTestId('curve-editor-panel')).toBeInTheDocument();
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByTestId('curve-editor-panel')).not.toBeInTheDocument();
		expect(selection.selectedId).toBe('one');
		await expect.element(page.getByTestId('curve-edit')).toHaveFocus();
	});

	it('Escape leaves a ring that was being added', async () => {
		project([ring('one', 'a')], [shape]);
		render(EditorPage);
		await page.getByTestId('rings-add').click();
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByTestId('mark-copies-input')).toBeInTheDocument();
	});
});
