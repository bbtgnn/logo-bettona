import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { flushSync } from 'svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { background, setBackgroundColor } from '$lib/state/background.svelte';
import { colorMode, composition } from '$lib/state/composition';
import { history } from '$lib/state/history.svelte';
import { closeStep } from '$lib/state/fixtures/curve-project';
import type { MonochromePalette } from '$lib/types';
import BackgroundSection from './BackgroundSection.svelte';

const picker = () => page.getByLabelText('Background color', { exact: true });
function pick(color: string) {
	const input = picker().element() as HTMLInputElement;
	input.value = color;
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('BackgroundSection', () => {
	let saved: { include: boolean; color: string };
	let mode: typeof colorMode.mode;
	let index: number;
	let palettes: MonochromePalette[];

	beforeEach(async () => {
		saved = { include: background.include, color: background.color };
		mode = colorMode.mode;
		index = colorMode.palette;
		palettes = composition.monochromePalettes;
		composition.monochromePalettes = [
			{ primary: '#000000', secondary: '#ffffff', background: '#abcdef' }
		];
		colorMode.mode = 'monochrome';
		colorMode.palette = 0;
		background.include = true;
		setBackgroundColor('#ffffff');
		flushSync();
		switchLocale('en');
		await page.viewport(1280, 800);
	});

	afterEach(() => {
		background.include = saved.include;
		background.color = saved.color;
		colorMode.mode = mode;
		colorMode.palette = index;
		composition.monochromePalettes = palettes;
		flushSync();
	});

	it('shows include, colour with hex, the palette button and the hint', async () => {
		render(BackgroundSection);
		await expect.element(page.getByLabelText('Include background')).toBeChecked();
		await expect.element(picker()).toHaveValue('#ffffff');
		await expect.element(page.getByTestId('background-hex')).toHaveValue('#FFFFFF');
		await expect
			.element(page.getByRole('button', { name: "Use the palette's background" }))
			.toBeInTheDocument();
	});

	it('the hint sits under Include background, before the colour', async () => {
		render(BackgroundSection);
		const hint = page.getByText(
			'Include applies to PNG and SVG; the canvas and video always show the background.'
		);
		await expect.element(hint).toBeInTheDocument();
		const follows = (a: Element, b: Element) =>
			Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
		expect(follows(page.getByLabelText('Include background').element(), hint.element())).toBe(true);
		expect(follows(hint.element(), picker().element())).toBe(true);
	});

	it('the picker works in Tavolozza', async () => {
		colorMode.mode = 'palette';
		render(BackgroundSection);
		await expect.element(picker()).toBeEnabled();
		pick('#123456');
		expect(background.color).toBe('#123456');
		await expect.element(page.getByTestId('background-hex')).toHaveValue('#123456');
	});

	it('Include background writes the store', async () => {
		render(BackgroundSection);
		await userEvent.click(page.getByLabelText('Include background'));
		expect(background.include).toBe(false);
	});

	it('the palette button copies the mono background', async () => {
		setBackgroundColor('#000000');
		render(BackgroundSection);
		await userEvent.click(page.getByRole('button', { name: "Use the palette's background" }));
		expect(background.color).toBe('#abcdef');
	});

	it('the palette button is disabled in Tavolozza with its reason', async () => {
		colorMode.mode = 'palette';
		render(BackgroundSection);
		const button = page.getByRole('button', { name: "Use the palette's background" });
		await expect.element(button).toBeDisabled();
		const reason = page.getByText('Palette mode has no background to propose');
		await expect.element(reason).toBeVisible();
		await expect
			.element(button)
			.toHaveAccessibleDescription('Palette mode has no background to propose');
		colorMode.mode = 'monochrome';
		await expect.element(button).toBeEnabled();
		expect(reason.query()).toBeNull();
	});

	it('a colour drag is one undo step', async () => {
		closeStep();
		render(BackgroundSection);
		pick('#111111');
		pick('#222222');
		pick('#333333');
		closeStep();
		expect(background.color).toBe('#333333');
		expect(history.undo()).toBe(true);
		expect(background.color).toBe('#ffffff');
	});

	it('a pasted colour paints the background; what is not a colour leaves it', async () => {
		render(BackgroundSection);
		const hex = page.getByTestId('background-hex');
		await userEvent.fill(hex, ' 264653 ');
		await userEvent.keyboard('{Enter}');
		expect(background.color).toBe('#264653');
		await userEvent.fill(hex, 'red');
		await userEvent.keyboard('{Enter}');
		expect(background.color).toBe('#264653');
		await expect.element(page.getByText(/“red” is not a color/)).toBeInTheDocument();
	});
});
