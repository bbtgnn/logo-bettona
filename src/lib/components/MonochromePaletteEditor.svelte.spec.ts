import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { colorMode, composition } from '$lib/state/composition';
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
});
