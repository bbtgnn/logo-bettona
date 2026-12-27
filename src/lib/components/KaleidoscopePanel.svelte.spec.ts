import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import KaleidoscopePanel from './KaleidoscopePanel.svelte';
import { kaleidoscope, setCircularMask } from '$lib/state/kaleidoscope.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const BASE = ['Sectors', 'Repeats', 'Global scale', 'Global rotation'];
const ADVANCED = ['Tile rotation', 'Carpet rotation', 'Distance from centre', 'Tile size'];

describe('KaleidoscopePanel', () => {
	beforeEach(() => switchLocale('en'));

	it('wires a static slider to its setter', async () => {
		render(KaleidoscopePanel);
		await userEvent.fill(page.getByLabelText('Sectors', { exact: true }), '12');
		expect(kaleidoscope.sectors).toBe(12);
	});

	it('shows the four base controls, in order, and keeps the others closed', async () => {
		render(KaleidoscopePanel);
		const sliders = BASE.map((name) => page.getByLabelText(name, { exact: true }).element());
		for (let i = 1; i < sliders.length; i++) {
			expect(
				sliders[i - 1].compareDocumentPosition(sliders[i]) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		}
		// Closed content stays mounted, hidden.
		for (const name of ADVANCED) {
			await expect.element(page.getByLabelText(name, { exact: true })).not.toBeVisible();
		}
		await expect.element(page.getByLabelText('Circular mask')).not.toBeVisible();
	});

	it('the advanced part holds the other controls and the mask', async () => {
		setCircularMask(true);
		render(KaleidoscopePanel);
		await userEvent.click(page.getByTestId('kaleido-advanced-toggle'));
		for (const name of ADVANCED) {
			await expect.element(page.getByLabelText(name, { exact: true })).toBeVisible();
		}
		await userEvent.click(page.getByLabelText('Circular mask'));
		expect(kaleidoscope.circularMask).toBe(false);
	});

	it('shows no enabled checkbox, stopwatches, or audio rows', async () => {
		render(KaleidoscopePanel);
		expect(page.getByLabelText('Kaleidoscope mode').query()).toBeNull();
		expect(page.getByLabelText('Animate Sectors').query()).toBeNull();
		expect(page.getByLabelText('Live tile').query()).toBeNull();
		expect(page.getByTestId('layer-toggle-kaleidoscope').query()).toBeNull();
	});
});
