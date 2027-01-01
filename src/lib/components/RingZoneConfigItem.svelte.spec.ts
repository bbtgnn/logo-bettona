import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import RingZoneConfigItem from './RingZoneConfigItem.svelte';
import { composition } from '$lib/state/composition';
import { switchLocale } from '$lib/state/locale.svelte';
import type { Ring } from '$lib/types';

const DEFAULT = { bass: 0.5, mid: 0.5, treble: 0.5 };

function ring(withOverride: boolean): Ring {
	return {
		id: 'test-ring',
		color: '#000',
		curveId: 'builtin-0',
		arrivalCurveId: null,
		morphT: 0,
		ringHeightOverride: 0.25,
		zoneConfig: withOverride ? { ...DEFAULT } : null
	};
}

describe('RingZoneConfigItem', () => {
	beforeEach(() => {
		switchLocale('en');
		composition.rings = [ring(false)];
	});

	it('enabling the override writes a zoneConfig from the default', async () => {
		render(RingZoneConfigItem, { ring: composition.rings[0], index: 0, globalDefault: DEFAULT });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		await userEvent.click(page.getByLabelText('Exception: intensities for this ring only'));
		expect(composition.rings[0].zoneConfig).not.toBeNull();
	});

	it('calls the ring by its name', async () => {
		composition.rings = [{ ...ring(false), name: 'Petali' }];
		render(RingZoneConfigItem, { ring: composition.rings[0], index: 0, globalDefault: DEFAULT });
		await expect.element(page.getByRole('button', { name: 'Petali' })).toBeInTheDocument();
	});

	it('with an override, dragging the Bass slider updates zoneConfig.bass', async () => {
		composition.rings = [ring(true)];
		render(RingZoneConfigItem, { ring: composition.rings[0], index: 0, globalDefault: DEFAULT });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		await userEvent.fill(page.getByTestId('ring-bass-0-input'), '0.8');
		await userEvent.keyboard('{Enter}');
		expect(composition.rings[0].zoneConfig!.bass).toBeCloseTo(0.8);
	});
});
