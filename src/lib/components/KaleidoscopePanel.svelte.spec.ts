import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import KaleidoscopePanel from './KaleidoscopePanel.svelte';
import {
	DEFAULT_KALEIDOSCOPE,
	kaleidoscope,
	setCircularMask,
	setTileRotation
} from '$lib/state/kaleidoscope.svelte';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const BASE = ['Sectors', 'Repeats', 'Global scale', 'Global rotation'];
const ADVANCED = ['Tile rotation', 'Carpet rotation', 'Distance from center', 'Tile size'];

/** Hidden ones too. */
const field = (name: string) =>
	page.getByRole('spinbutton', { name, exact: true, includeHidden: true });

describe('KaleidoscopePanel', () => {
	beforeEach(() => {
		switchLocale('en');
		Object.assign(kaleidoscope, DEFAULT_KALEIDOSCOPE);
		for (const id of Object.keys(keyframes.tracks)) keyframes.deleteTrack(id);
	});

	const advanced = () => page.getByTestId('kaleido-advanced-toggle');

	it.each([
		['a value is not at its start', () => setTileRotation(30)],
		['a value is animated', () => keyframes.setTrackEnabled('kaleidoscope.tileSize', true)],
		['the circular mask is off', () => setCircularMask(false)]
	])('Advanced is open when %s', async (_, change) => {
		change();
		render(KaleidoscopePanel);
		await expect.element(advanced()).toHaveAttribute('aria-expanded', 'true');
	});

	it('Advanced stays closed when only what is always shown changed', async () => {
		setTileRotation(DEFAULT_KALEIDOSCOPE.tileRotation);
		kaleidoscope.sectors = 12;
		render(KaleidoscopePanel);
		await expect.element(advanced()).toHaveAttribute('aria-expanded', 'false');
	});

	it('wires a static slider to its setter', async () => {
		render(KaleidoscopePanel);
		await userEvent.fill(page.getByTestId('param-kaleidoscope.sectors-input'), '12');
		await userEvent.keyboard('{Enter}');
		expect(kaleidoscope.sectors).toBe(12);
	});

	it('shows the four base controls, in order, and keeps the others closed', async () => {
		render(KaleidoscopePanel);
		const sliders = BASE.map((name) => page.getByRole('slider', { name, exact: true }).element());
		for (let i = 1; i < sliders.length; i++) {
			expect(
				sliders[i - 1].compareDocumentPosition(sliders[i]) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		}
		// Closed content stays mounted, hidden.
		for (const name of ADVANCED) {
			await expect.element(field(name)).not.toBeVisible();
		}
		await expect.element(page.getByLabelText('Circular mask')).not.toBeVisible();
	});

	it('the advanced part holds the other controls and the mask', async () => {
		render(KaleidoscopePanel);
		await userEvent.click(advanced());
		for (const name of ADVANCED) {
			await expect.element(field(name)).toBeVisible();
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
