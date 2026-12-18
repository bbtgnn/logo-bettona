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
import type { PathLibraryEntry } from '$lib/types';
import { withBuiltinCurves } from '$lib/state/builtin-curves';

const PATH = { cmds: ['M', 'L', 'Z'] as ('M' | 'L' | 'Z')[], crds: [0, 0, 10, 0] };

describe('LibraryPickerSheet', () => {
	beforeEach(() => {
		switchLocale('en');
		pathLibrary.entries = [];
		addCurve({ name: 'Mine', path: PATH });
	});

	it('applies the chosen curve after the confirmation', async () => {
		let applied: PathLibraryEntry | null = null;
		render(LibraryPickerSheet, {
			open: true,
			onapply: (entry: PathLibraryEntry) => (applied = entry)
		});
		await userEvent.click(page.getByTestId(`library-picker-entry-${pathLibrary.entries[0].id}`));
		expect(applied).toBeNull();
		await userEvent.click(page.getByTestId('library-picker-confirm'));
		expect(applied).not.toBeNull();
		expect(applied!.id).toBe(pathLibrary.entries[0].id);
	});

	it('shows the base curves with their translated names', async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		render(LibraryPickerSheet, { open: true, onapply: () => {} });
		await expect.element(page.getByText('Curve 1', { exact: true })).toBeInTheDocument();
	});

	it('previews with the copies it is given', async () => {
		drawnCopies.length = 0;
		render(LibraryPickerSheet, { open: true, copies: 5, onapply: () => {} });
		await userEvent.hover(page.getByTestId(`library-picker-entry-${pathLibrary.entries[0].id}`));
		await expect.element(page.getByTestId('path-preview-popover')).toBeInTheDocument();
		await expect.poll(() => drawnCopies).toEqual([5]);
	});
});
