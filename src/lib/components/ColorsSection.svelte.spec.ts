import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ColorsSection from './ColorsSection.svelte';
import { colorMode, composition } from '$lib/state/composition';
import { switchLocale } from '$lib/state/locale.svelte';

const BLACK = '#000000';
const WHITE = '#ffffff';
const ring = (id: string, color: string, colorOverride?: string) => ({
	id,
	color,
	curveId: 'builtin-0',
	arrivalCurveId: null,
	morphT: 0,
	...(colorOverride ? { colorOverride } : {})
});

describe('ColorsSection', () => {
	beforeEach(() => {
		switchLocale('en');
		composition.monochromePalettes = [{ primary: BLACK, secondary: WHITE, background: WHITE }];
		composition.fullPalettes = [{ colors: ['#aa0000', '#00bb00'] }];
		colorMode.mode = 'monochrome';
		colorMode.palette = 0;
		composition.rings = [ring('a', '#123456'), ring('b', '#123456', '#ff00ff')];
	});

	it('has two schemes and no Manual', async () => {
		render(ColorsSection);
		await expect.element(page.getByTestId('colors-mode-monochrome')).toBeInTheDocument();
		await expect.element(page.getByTestId('colors-mode-palette')).toBeInTheDocument();
		expect(page.getByRole('button', { name: 'Manual' }).query()).toBeNull();
	});

	it('"Reapply scheme" gives the scheme colours and keeps exceptions', async () => {
		render(ColorsSection);
		await expect.element(page.getByTestId('colors-reapply')).toHaveTextContent('Reapply scheme');
		expect(page.getByTestId('colors-reshuffle').query()).toBeNull();
		await page.getByTestId('colors-reapply').click();
		expect(composition.rings.map((r) => r.color)).toEqual([WHITE, BLACK]);
		expect(composition.rings[1].colorOverride).toBe('#ff00ff');
	});

	it('in Palette the button is "Reshuffle"', async () => {
		render(ColorsSection);
		await page.getByTestId('colors-mode-palette').click();
		await expect.element(page.getByTestId('colors-reshuffle')).toHaveTextContent('Reshuffle');
		expect(page.getByTestId('colors-reapply').query()).toBeNull();
		await page.getByTestId('colors-reshuffle').click();
		expect(composition.rings.every((r) => ['#aa0000', '#00bb00'].includes(r.color))).toBe(true);
	});
});
