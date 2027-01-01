import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { flushSync } from 'svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { exportStatus } from '$lib/state/export-status.svelte';
import { history } from '$lib/state/history.svelte';
import { closeStep } from '$lib/state/fixtures/curve-project';
import { tela, setFreeRatio, type TelaState } from '$lib/state/tela.svelte';
import CanvasSection from './CanvasSection.svelte';

const DEFAULT: TelaState = {
	destination: 'screen',
	screenFormat: 'post-square',
	freeRatio: '1:1',
	printFormat: 'a4',
	orientation: 'portrait',
	dpi: 300
};

const format = () => page.getByLabelText('Format');
const selectedText = (el: Element) => {
	const select = el as HTMLSelectElement;
	return select.options[select.selectedIndex]?.textContent?.trim();
};

describe('CanvasSection', () => {
	let saved: TelaState;

	beforeEach(async () => {
		saved = { ...tela };
		Object.assign(tela, DEFAULT);
		flushSync();
		switchLocale('en');
		await page.viewport(1280, 800);
	});

	afterEach(() => {
		exportStatus.rendering = false;
		Object.assign(tela, saved);
		flushSync();
	});

	it('starts on the screen with the square post', async () => {
		render(CanvasSection);
		await expect
			.element(page.getByTestId('tela-destination-screen'))
			.toHaveAttribute('aria-pressed', 'true');
		expect(selectedText(format().element())).toBe('1080×1080 · Square post');
		expect(page.getByLabelText('Orientation').query()).toBeNull();
		expect(page.getByLabelText('Resolution').query()).toBeNull();
	});

	it('picks a screen format', async () => {
		render(CanvasSection);
		await userEvent.selectOptions(format(), 'post-portrait');
		expect(tela.screenFormat).toBe('post-portrait');
		await expect.element(page.getByText('→ PNG 1080 × 1350 px')).toBeInTheDocument();
	});

	it('picks other proportions from the list with that name', async () => {
		render(CanvasSection);
		await userEvent.click(page.getByTestId('tela-free-toggle'));
		await userEvent.selectOptions(page.getByLabelText('Proportions'), '3:4');
		expect(tela.screenFormat).toBe('free');
		expect(tela.freeRatio).toBe('3:4');
		await expect.poll(() => selectedText(format().element())).toBe('Other proportions · 3:4');
		// The list it was picked from has the same name.
		await expect
			.element(page.getByTestId('tela-free-toggle'))
			.toHaveAccessibleName('Other proportions');
		await expect.element(page.getByText('→ PNG 1440 × 1920 px')).toBeInTheDocument();
	});

	it('opens the advanced part when the tela is in free proportions', async () => {
		setFreeRatio('5:4');
		render(CanvasSection);
		await expect.element(page.getByLabelText('Proportions')).toBeVisible();
	});

	it('shows the print controls with pixels and mm', async () => {
		render(CanvasSection);
		await userEvent.click(page.getByTestId('tela-destination-print'));
		expect(tela.destination).toBe('print');
		expect(selectedText(format().element())).toBe('A4');
		await expect
			.element(page.getByTestId('tela-orientation-portrait'))
			.toHaveAttribute('aria-pressed', 'true');
		expect(selectedText(page.getByLabelText('Resolution').element())).toBe('300 DPI');
		await expect.element(page.getByText('→ 2480 × 3508 px')).toBeInTheDocument();
		await expect.element(page.getByText('SVG in mm: 210 × 297 (print-ready)')).toBeInTheDocument();

		await userEvent.click(page.getByTestId('tela-orientation-landscape'));
		await expect.element(page.getByText('→ 3508 × 2480 px')).toBeInTheDocument();
		await expect.element(page.getByText('SVG in mm: 297 × 210 (print-ready)')).toBeInTheDocument();
	});

	it('writes Letter in mm with its decimals', async () => {
		render(CanvasSection);
		await userEvent.click(page.getByTestId('tela-destination-print'));
		await userEvent.selectOptions(format(), 'letter');
		await expect
			.element(page.getByText('SVG in mm: 215.9 × 279.4 (print-ready)'))
			.toBeInTheDocument();
	});

	it('locks every control while a video renders', async () => {
		exportStatus.rendering = true;
		render(CanvasSection);
		await expect.element(page.getByTestId('tela-destination-print')).toBeDisabled();
		await expect.element(page.getByTestId('tela-destination-screen')).toBeDisabled();
		await expect.element(format()).toBeDisabled();
		await expect.element(page.getByTestId('tela-free-toggle')).toBeDisabled();
	});

	it('locks the print controls while a video renders', async () => {
		tela.destination = 'print';
		exportStatus.rendering = true;
		render(CanvasSection);
		await expect.element(format()).toBeDisabled();
		await expect.element(page.getByLabelText('Resolution')).toBeDisabled();
		await expect.element(page.getByTestId('tela-orientation-landscape')).toBeDisabled();
	});

	it('one change is one undo step', async () => {
		closeStep();
		tela.destination = 'print';
		closeStep();
		render(CanvasSection);
		await userEvent.selectOptions(page.getByLabelText('Resolution'), '600');
		closeStep();
		expect(tela.dpi).toBe(600);
		expect(history.undo()).toBe(true);
		expect(tela.dpi).toBe(300);
	});
});
