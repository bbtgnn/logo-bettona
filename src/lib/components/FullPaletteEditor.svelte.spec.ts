import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import FullPaletteEditor from './FullPaletteEditor.svelte';
import { colorMode, composition } from '$lib/state/composition';
import { switchLocale } from '$lib/state/locale.svelte';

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

	it('a palette with the same colour twice shows both swatches', async () => {
		composition.fullPalettes = [{ colors: ['#000000', '#000000'] }];
		render(FullPaletteEditor);
		await expect.element(page.getByTestId('palette-colors-input')).toHaveValue('#000000, #000000');
		expect(page.getByTestId('palette-swatch').all()).toHaveLength(2);
	});
});
