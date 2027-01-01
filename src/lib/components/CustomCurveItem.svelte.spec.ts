import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import CustomCurveItem from './CustomCurveItem.svelte';
import { pathLibrary } from '$lib/state/path-library';
import { toasts } from '$lib/state/toasts.svelte';
import { history } from '$lib/state/history.svelte';
import { animationState, stopAnimation, togglePlay } from '$lib/state/animation';
import { composition } from '$lib/state/composition';
import { drawableRing } from '$lib/state/curve-links';
import { ring } from '$lib/state/fixtures/curve-project';
import type { PathLibraryEntry } from '$lib/types';

const ENTRY: PathLibraryEntry = {
	id: 'u1',
	name: 'Nuova curva 1',
	createdAt: 1,
	path: { cmds: ['M', 'Q'], crds: [20, 100, 100, 40, 180, 100] }
};

describe('CustomCurveItem', () => {
	beforeEach(() => {
		pathLibrary.entries = [{ ...ENTRY }];
	});

	it('calls onselect with the id when the row is clicked', async () => {
		const onselect = vi.fn();
		render(CustomCurveItem, { entry: ENTRY, selected: false, onselect });
		await page.getByTestId('custom-name-u1').click();
		expect(onselect).toHaveBeenCalledWith('u1');
	});

	it('each icon has a tooltip with what it does', async () => {
		render(CustomCurveItem, { entry: ENTRY, selected: false, onselect: vi.fn() });
		for (const [icon, does] of [
			['rename', 'Rename'],
			['duplicate', 'Duplicate'],
			['delete', 'Delete']
		]) {
			await expect.element(page.getByTestId(`custom-${icon}-u1`)).toHaveAttribute('title', does);
		}
	});

	it('deletes at once and offers Undo', async () => {
		// Close the setup as its own step, so the deletion is a step of its own.
		flushSync();
		history.commit();
		render(CustomCurveItem, { entry: ENTRY, selected: true, onselect: vi.fn() });
		await page.getByTestId('custom-delete-u1').click();
		expect(pathLibrary.entries.find((e) => e.id === 'u1')).toBeUndefined();
		const notice = toasts.items.at(-1)!;
		notice.action!.run();
		expect(pathLibrary.entries.find((e) => e.id === 'u1')).toBeDefined();
	});

	it('deleting a curve in use keeps the rings drawn and names them', async () => {
		composition.rings = [{ ...ring('a', 'u1'), name: 'Corona' }];
		render(CustomCurveItem, { entry: ENTRY, selected: true, onselect: vi.fn() });
		await page.getByTestId('custom-delete-u1').click();
		expect(drawableRing(composition.rings[0]).templatePath).toEqual(ENTRY.path);
		expect(toasts.items.at(-1)!.message).toContain('Corona');
	});

	it('deleting during playback pauses first, so the notice can undo it', async () => {
		flushSync();
		history.commit();
		render(CustomCurveItem, { entry: ENTRY, selected: true, onselect: vi.fn() });
		togglePlay();
		flushSync();
		try {
			await page.getByTestId('custom-delete-u1').click();
			expect(pathLibrary.entries.find((e) => e.id === 'u1')).toBeUndefined();
			expect(animationState.isPlaying).toBe(false);
			toasts.items.at(-1)!.action!.run();
			expect(pathLibrary.entries.find((e) => e.id === 'u1')).toBeDefined();
		} finally {
			stopAnimation();
		}
	});

	it('reveals the rename field when the pencil is clicked', async () => {
		render(CustomCurveItem, { entry: ENTRY, selected: true, onselect: vi.fn() });
		// name is a plain clickable row by default; the input only appears on rename
		await page.getByTestId('custom-rename-u1').click();
		await expect.element(page.getByTestId('custom-rename-input-u1')).toBeInTheDocument();
	});

	describe('renaming', () => {
		const field = () => page.getByTestId('custom-rename-input-u1');
		const name = () => pathLibrary.entries.find((e) => e.id === 'u1')!.name;

		async function type(text: string) {
			render(CustomCurveItem, { entry: ENTRY, selected: true, onselect: vi.fn() });
			await page.getByTestId('custom-rename-u1').click();
			await field().fill(text);
		}

		/** How many times the library is written until `stop`. */
		function countWrites() {
			let writes = -1;
			const stop = $effect.root(() => {
				$effect(() => {
					void pathLibrary.entries;
					writes++;
				});
			});
			flushSync();
			return () => {
				flushSync();
				stop();
				return writes;
			};
		}

		it('Escape leaves the name as it was', async () => {
			await type('SCARTATO');
			await userEvent.keyboard('{Escape}');
			await expect.element(field()).not.toBeInTheDocument();
			expect(name()).toBe(ENTRY.name);
		});

		it('Enter saves the name, once', async () => {
			await type('Petali');
			const writes = countWrites();
			await userEvent.keyboard('{Enter}');
			await expect.element(field()).not.toBeInTheDocument();
			expect(name()).toBe('Petali');
			expect(writes()).toBe(1);
		});

		it('leaving the field saves the name, once', async () => {
			await type('Petali');
			const writes = countWrites();
			await userEvent.tab();
			await expect.element(field()).not.toBeInTheDocument();
			expect(name()).toBe('Petali');
			expect(writes()).toBe(1);
		});
	});

	it('duplicating chooses the copy', async () => {
		const onselect = vi.fn();
		render(CustomCurveItem, { entry: ENTRY, selected: true, onselect });
		await page.getByTestId('custom-duplicate-u1').click();
		expect(pathLibrary.entries).toHaveLength(2);
		expect(onselect.mock.calls).toEqual([[pathLibrary.entries[1].id]]);
	});
});
