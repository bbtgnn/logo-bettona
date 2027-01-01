import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';

// Each render records the copies it was asked for.
const drawnCopies = vi.hoisted(() => [] as number[]);
vi.mock('$lib/geometry/render-pipeline', () => ({
	createRenderPipeline: () => ({
		render: (input: { composition: { copies: number } }) => {
			drawnCopies.push(input.composition.copies);
		},
		dispose: () => {}
	})
}));

import { render } from 'vitest-browser-svelte';
import LibraryPickerSheet from './LibraryPickerSheet.svelte';
import { addCurve, pathLibrary } from '$lib/state/path-library';
import { switchLocale } from '$lib/state/locale.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';

const PATH = { cmds: ['M', 'L', 'Z'] as ('M' | 'L' | 'Z')[], crds: [0, 0, 10, 0] };

describe('LibraryPickerSheet', () => {
	beforeEach(() => {
		switchLocale('en');
		pathLibrary.entries = [];
		addCurve({ name: 'Mine', path: PATH });
	});

	const entry = (id: string) => page.getByTestId(`library-picker-entry-${id}`);
	const confirm = page.getByTestId('library-picker-confirm');
	const preview = page.getByTestId('path-preview');

	it('a press chooses, Apply applies', async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		const onapply = vi.fn();
		render(LibraryPickerSheet, { open: true, currentId: 'builtin-1', onapply });
		// Nothing to apply yet: the one chosen is the one in use.
		await expect.element(confirm).toBeDisabled();
		await userEvent.click(entry('builtin-2'));
		await expect.element(entry('builtin-2').getByRole('radio')).toBeChecked();
		expect(onapply).not.toHaveBeenCalled();
		await userEvent.click(entry('builtin-1'));
		await expect.element(confirm).toBeDisabled();
		await userEvent.click(entry('builtin-2'));
		await userEvent.click(confirm);
		expect(onapply.mock.calls.map(([curve]) => curve.id)).toEqual(['builtin-2']);
		await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
	});

	it('the arrows go from the curve in use to the next ones', async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		render(LibraryPickerSheet, { open: true, currentId: 'builtin-4', onapply: () => {} });
		await expect.element(entry('builtin-4').getByRole('radio')).toHaveFocus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(entry('builtin-5').getByRole('radio')).toBeChecked();
		await expect.element(preview).toHaveTextContent('Curve 6');
	});

	it('previews the curve under the pointer, else the chosen one, else the one in use', async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		render(LibraryPickerSheet, { open: true, currentId: 'builtin-1', onapply: () => {} });
		await expect.element(preview).toHaveTextContent('Curve 2');
		await userEvent.hover(entry('builtin-3'));
		await expect.element(preview).toHaveTextContent('Curve 4');
		await userEvent.hover(page.getByRole('heading'));
		await expect.element(preview).toHaveTextContent('Curve 2');
		await userEvent.click(entry('builtin-5'));
		await userEvent.hover(page.getByRole('heading'));
		await expect.element(preview).toHaveTextContent('Curve 6');
	});

	it('previews what the arrows choose, also with the pointer left on another curve', async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		render(LibraryPickerSheet, { open: true, currentId: 'builtin-1', onapply: () => {} });
		await userEvent.click(entry('builtin-2'));
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await expect.element(entry('builtin-4').getByRole('radio')).toBeChecked();
		await expect.element(preview).toHaveTextContent('Curve 5');
		// The list scrolls to what has the focus, and another curve comes under the still pointer.
		entry('builtin-7').element().dispatchEvent(new PointerEvent('pointerenter'));
		await new Promise(requestAnimationFrame);
		await expect.element(preview).toHaveTextContent('Curve 5');
	});

	it('shows the base curves with their translated names', async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		render(LibraryPickerSheet, { open: true, onapply: () => {} });
		await expect.element(page.getByText('Curve 1', { exact: true })).toBeInTheDocument();
	});

	it('previews with the copies it is given', async () => {
		drawnCopies.length = 0;
		render(LibraryPickerSheet, { open: true, copies: 5, onapply: () => {} });
		expect(preview.element().querySelector('canvas')).toBeNull();
		await userEvent.hover(entry(pathLibrary.entries[0].id));
		await expect.poll(() => drawnCopies).toEqual([5]);
	});

	it('marks the curve in use', async () => {
		pathLibrary.entries = withBuiltinCurves(pathLibrary.entries);
		const mine = pathLibrary.entries.find((e) => e.name === 'Mine')!;
		render(LibraryPickerSheet, { open: true, currentId: mine.id, onapply: () => {} });
		await expect.element(entry(mine.id)).toHaveTextContent('in use');
		await expect.element(entry(mine.id).getByRole('radio')).toBeChecked();
		await expect.element(entry('builtin-0')).not.toHaveTextContent('in use');
	});
});
