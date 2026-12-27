import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AudioZonesCard from './AudioZonesCard.svelte';
import { animationState, setLayerEnabled } from '$lib/state/animation';
import { composition, newRing } from '$lib/state/composition';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const advanced = () => page.getByTestId('effect-advanced-audioZones');

describe('AudioZonesCard', () => {
	beforeEach(() => {
		switchLocale('en');
		setLayerEnabled('audioZones', false);
		composition.rings = [newRing('builtin-0')];
	});

	afterEach(() => {
		setLayerEnabled('audioZones', false);
		for (const id of Object.keys(keyframes.tracks)) keyframes.setTrackEnabled(id, false);
	});

	it('switch toggles the audioZones layer on', async () => {
		render(AudioZonesCard);
		await userEvent.click(page.getByRole('checkbox', { name: 'Audio zones', exact: true }));
		expect(animationState.layers.audioZones).toBe(true);
	});

	it('has the three bands in sight, and the ring exceptions under Advanced', async () => {
		render(AudioZonesCard);
		await expect.element(advanced()).toHaveAttribute('data-state', 'closed');
		const names = page
			.getByRole('slider')
			.elements()
			.map((el) => el.getAttribute('aria-label'));
		expect(names).toEqual([
			'Audio zones · Bass · tip',
			'Audio zones · Mid · sides',
			'Audio zones · Treble · base'
		]);
		await expect.element(page.getByTestId('ring-zone-config-0')).not.toBeVisible();
		await userEvent.click(advanced());
		await expect.element(page.getByTestId('ring-zone-config-0')).toBeVisible();
		await expect.element(page.getByText('Exceptions by ring')).toBeVisible();
	});

	it('starts with Advanced open when a ring has its own intensities', async () => {
		composition.rings[0].zoneConfig = { bass: 1, mid: 0, treble: 0 };
		render(AudioZonesCard);
		await expect.element(advanced()).toHaveAttribute('data-state', 'open');
	});

	it('arming a zones param via its stopwatch enables the keyframe track', async () => {
		render(AudioZonesCard);
		await userEvent.click(page.getByLabelText('Animate Audio zones · Bass · tip'));
		expect(keyframes.tracks['audioZones.bass'].enabled).toBe(true);
	});

	it('shows its copy in Italian', async () => {
		switchLocale('it');
		render(AudioZonesCard);
		await expect.element(page.getByText('Zone audio', { exact: true })).toBeInTheDocument();
		await userEvent.click(advanced());
		await expect.element(page.getByText('Eccezioni per anello')).toBeVisible();
		switchLocale('en');
	});
});
