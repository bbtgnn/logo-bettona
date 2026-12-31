import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import FullPaletteEditor from './FullPaletteEditor.svelte';
import { colorMode, composition } from '$lib/state/composition';
import { switchLocale } from '$lib/state/locale.svelte';
import { toasts } from '$lib/state/toasts.svelte';

const ring = (id: string, color: string) => ({
	id,
	color,
	curveId: 'builtin-0',
	arrivalCurveId: null,
	morphT: 0
});

describe('FullPaletteEditor', () => {
	beforeEach(() => {
		switchLocale('en');
		composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }];
		colorMode.mode = 'palette';
		colorMode.palette = 0;
		composition.rings = [ring('a', '#aa0000'), ring('b', '#00bb00')];
	});

	it('a colour typed halfway changes no ring until it is confirmed', async () => {
		render(FullPaletteEditor);
		const field = page.getByTestId('palette-colors-input');
		await userEvent.fill(field, '#aa0000, #00f');
		expect(composition.fullPalettes[0].colors).toEqual(['#aa0000', '#00bb00']);
		expect(composition.rings.map((r) => r.color)).toEqual(['#aa0000', '#00bb00']);
		await userEvent.fill(field, '#aa0000, #0000ff');
		await userEvent.keyboard('{Enter}');
		expect(composition.fullPalettes[0].colors).toEqual(['#aa0000', '#0000ff']);
		expect(composition.rings.map((r) => r.color)).toEqual(['#aa0000', '#0000ff']);
	});

	it('Escape puts the palette text back', async () => {
		render(FullPaletteEditor);
		const field = page.getByTestId('palette-colors-input');
		await userEvent.fill(field, '#123456');
		await userEvent.keyboard('{Escape}');
		await expect.element(field).toHaveValue('#aa0000, #00bb00');
		expect(composition.fullPalettes[0].colors).toEqual(['#aa0000', '#00bb00']);
	});

	describe('a text that is not a palette', () => {
		const field = () => page.getByTestId('palette-colors-input');
		const error = () => page.getByTestId('palette-colors-error');
		const type = async (text: string, key = '{Enter}') => {
			await userEvent.fill(field(), text);
			await userEvent.keyboard(key);
		};

		it('changes nothing, stays in the field, and says which word is wrong', async () => {
			render(FullPaletteEditor);
			await type('#ff0000, blu, #00ff00');
			await expect.element(error()).toHaveTextContent('“blu” is not a color');
			await expect.element(field()).toHaveValue('#ff0000, blu, #00ff00');
			await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
			expect(field().element().getAttribute('aria-describedby')).toBe(error().element().id);
			expect(composition.fullPalettes[0].colors).toEqual(['#aa0000', '#00bb00']);
			expect(composition.rings.map((r) => r.color)).toEqual(['#aa0000', '#00bb00']);
		});

		it('is applied once corrected, and the message goes', async () => {
			render(FullPaletteEditor);
			await type('rosso', '{Tab}');
			await expect.element(error()).toBeInTheDocument();
			await type('#ff0000 #0000ff');
			await expect.element(error()).not.toBeInTheDocument();
			await expect.element(field()).toHaveValue('#ff0000, #0000ff');
			await expect.element(field()).not.toHaveAttribute('aria-invalid');
			expect(composition.fullPalettes[0].colors).toEqual(['#ff0000', '#0000ff']);
		});

		it('goes away with Escape, and an empty field shows the saved colours', async () => {
			render(FullPaletteEditor);
			await type('rosso');
			await userEvent.keyboard('{Escape}');
			await expect.element(field()).toHaveValue('#aa0000, #00bb00');
			await expect.element(error()).not.toBeInTheDocument();
			await type('');
			await expect.element(field()).toHaveValue('#aa0000, #00bb00');
			expect(composition.fullPalettes[0].colors).toEqual(['#aa0000', '#00bb00']);
		});

		it('is neither shown for nor given to another palette', async () => {
			composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#111111'] }];
			render(FullPaletteEditor);
			const choose = (i: number) =>
				page.getByRole('button', { name: `Palette ${i + 1}, colors` }).click();
			await userEvent.fill(field(), 'rosso');
			await choose(1);
			await expect.element(field()).toHaveValue('#111111');
			await expect.element(error()).not.toBeInTheDocument();
			await choose(0);
			await expect.element(field()).toHaveValue('#aa0000, #00bb00');
			expect(composition.fullPalettes.map((p) => p.colors)).toEqual([
				['#aa0000', '#00bb00'],
				['#111111']
			]);
		});
	});

	it('a wrong text is not shown for the palette that Undo puts back in its place', async () => {
		composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#111111'] }];
		render(FullPaletteEditor);
		const field = page.getByTestId('palette-colors-input');
		const error = page.getByTestId('palette-colors-error');
		await page.getByTestId('palette-delete-0').click();
		await expect.element(field).toHaveValue('#111111');
		await userEvent.fill(field, '#ff0000, blu');
		await userEvent.keyboard('{Enter}');
		await expect.element(error).toBeInTheDocument();

		toasts.items.at(-1)!.action!.run();
		await expect.element(field).toHaveValue('#aa0000, #00bb00');
		await expect.element(error).not.toBeInTheDocument();
		await userEvent.click(field);
		await userEvent.keyboard('{Enter}');
		expect(composition.fullPalettes.map((p) => p.colors)).toEqual([
			['#aa0000', '#00bb00'],
			['#111111']
		]);
	});

	it('deleting another palette with the keyboard leaves the one in use, and the rings', async () => {
		composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#111111'] }];
		render(FullPaletteEditor);
		(page.getByTestId('palette-delete-1').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(composition.fullPalettes.map((p) => p.colors)).toEqual([['#aa0000', '#00bb00']]);
		expect(composition.rings.map((r) => r.color)).toEqual(['#aa0000', '#00bb00']);
		toasts.items.at(-1)!.action!.run();
		expect(composition.fullPalettes).toHaveLength(2);
		expect(colorMode.palette).toBe(0);
		expect(composition.rings.map((r) => r.color)).toEqual(['#aa0000', '#00bb00']);
	});

	it('shows only the beginning of a very long wrong word', async () => {
		render(FullPaletteEditor);
		await userEvent.fill(page.getByTestId('palette-colors-input'), 'x'.repeat(300));
		await userEvent.keyboard('{Enter}');
		await expect
			.element(page.getByTestId('palette-colors-error'))
			.toHaveTextContent(`“${'x'.repeat(20)}…” is not a color`);
	});

	it('deleting a palette gives a notice that undoes it', async () => {
		composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#111111'] }];
		render(FullPaletteEditor);
		await page.getByTestId('palette-delete-0').click();
		expect(composition.fullPalettes.map((p) => p.colors)).toEqual([['#111111']]);
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toBe('Palette deleted');
		notice.action!.run();
		expect(composition.fullPalettes.map((p) => p.colors)).toEqual([
			['#aa0000', '#00bb00'],
			['#111111']
		]);
		expect(composition.rings.map((r) => r.color)).toEqual(['#aa0000', '#00bb00']);
	});

	it('a palette with the same colour twice shows both swatches', async () => {
		composition.fullPalettes = [{ colors: ['#000000', '#000000'] }];
		render(FullPaletteEditor);
		await expect.element(page.getByTestId('palette-colors-input')).toHaveValue('#000000, #000000');
		expect(page.getByTestId('palette-swatch').all()).toHaveLength(2);
	});

	for (const [name, key] of [
		['Space', ' '],
		['Enter', '{Enter}']
	]) {
		it(`${name} chooses a palette`, async () => {
			composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#111111'] }];
			render(FullPaletteEditor);
			const second = page.getByRole('button', { name: 'Palette 2, colors: 1', exact: true });
			await expect.element(second).toHaveAttribute('aria-pressed', 'false');
			(second.element() as HTMLElement).focus();
			await userEvent.keyboard(key);
			expect(colorMode.palette).toBe(1);
			await expect.element(second).toHaveAttribute('aria-pressed', 'true');
		});
	}

	it('the bin is beside the button of its palette, with a name of its own', async () => {
		composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }, { colors: ['#111111'] }];
		render(FullPaletteEditor);
		const row = page.getByTestId('palette-row-0');
		await expect
			.element(row.getByRole('button', { name: 'Palette 1, colors: 2', exact: true }))
			.toBeInTheDocument();
		await expect
			.element(row.getByRole('button', { name: 'Delete palette 1', exact: true }))
			.toBeInTheDocument();
		expect(row.element().querySelector('button button, [role=button]')).toBeNull();
	});

	it('the field of the colours has a name', async () => {
		render(FullPaletteEditor);
		await expect
			.element(page.getByRole('textbox', { name: 'Colors of the palette' }))
			.toHaveValue('#aa0000, #00bb00');
	});
});
