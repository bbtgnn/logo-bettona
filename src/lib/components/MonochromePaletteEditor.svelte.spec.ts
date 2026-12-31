import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { colorMode, composition } from '$lib/state/composition';
import { toasts } from '$lib/state/toasts.svelte';
import type { MonochromePalette } from '$lib/types';
import MonochromePaletteEditor from './MonochromePaletteEditor.svelte';

describe('MonochromePaletteEditor', () => {
	let palettes: MonochromePalette[];
	let index: number;

	beforeEach(() => {
		palettes = composition.monochromePalettes;
		index = colorMode.palette;
		composition.monochromePalettes = [
			{ primary: '#000000', secondary: '#ffffff', background: '#abcdef' }
		];
		colorMode.palette = 0;
		switchLocale('en');
	});

	afterEach(() => {
		composition.monochromePalettes = palettes;
		colorMode.palette = index;
	});

	it('says the palette background is only a proposal, applied from Composition', async () => {
		render(MonochromePaletteEditor);
		await expect
			.element(page.getByText('Proposed: apply it in Composition → Background.'))
			.toBeInTheDocument();
	});

	it('deleting a palette gives a notice that undoes it', async () => {
		const [kept] = composition.monochromePalettes;
		const other = { primary: '#ff0000', secondary: '#00ff00', background: '#0000ff' };
		composition.monochromePalettes = [kept, other];
		render(MonochromePaletteEditor);
		await page.getByTestId('palette-delete-1').click();
		expect(composition.monochromePalettes).toHaveLength(1);
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toBe('Palette deleted');
		notice.action!.run();
		expect(composition.monochromePalettes[1]).toEqual(other);
	});

	it('deleting another palette with the keyboard leaves the one in use', async () => {
		const [kept] = composition.monochromePalettes;
		composition.monochromePalettes = [
			kept,
			{ primary: '#ff0000', secondary: '#00ff00', background: '#0000ff' }
		];
		render(MonochromePaletteEditor);
		(page.getByTestId('palette-delete-1').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(composition.monochromePalettes).toEqual([kept]);
		toasts.items.at(-1)!.action!.run();
		expect(composition.monochromePalettes).toHaveLength(2);
		expect(colorMode.palette).toBe(0);
	});

	for (const [name, key] of [
		['Space', ' '],
		['Enter', '{Enter}']
	]) {
		it(`${name} chooses a palette`, async () => {
			composition.monochromePalettes = [
				...composition.monochromePalettes,
				{ primary: '#ff0000', secondary: '#00ff00', background: '#0000ff' }
			];
			render(MonochromePaletteEditor);
			const second = page.getByRole('button', { name: 'Palette 2, colors: 3', exact: true });
			(second.element() as HTMLElement).focus();
			await userEvent.keyboard(key);
			expect(colorMode.palette).toBe(1);
			await expect.element(second).toHaveAttribute('aria-pressed', 'true');
			await expect
				.element(
					page.getByTestId('palette-row-1').getByRole('button', { name: 'Delete palette 2' })
				)
				.toBeInTheDocument();
			expect(document.querySelector('button button, [role=button]')).toBeNull();
		});
	}

	it('the three colours are found by their names', async () => {
		render(MonochromePaletteEditor);
		await expect.element(page.getByLabelText('Primary')).toHaveValue('#000000');
		await expect.element(page.getByLabelText('Secondary')).toHaveValue('#ffffff');
		await expect.element(page.getByLabelText('Background')).toHaveValue('#abcdef');
	});
});
