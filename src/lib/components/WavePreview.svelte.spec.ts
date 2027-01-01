import { page, userEvent } from 'vitest/browser';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { composition } from '$lib/state/composition';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';

// Every drawing of the preview bends its ring: count them.
const drawings = vi.hoisted(() => ({ count: 0 }));
vi.mock('$lib/geometry/bend', async (original) => {
	const bend = await original<typeof import('$lib/geometry/bend')>();
	return {
		...bend,
		buildRingPath: (...args: Parameters<typeof bend.buildRingPath>) => {
			drawings.count++;
			return bend.buildRingPath(...args);
		}
	};
});

import RingWaveConfigItem from './RingWaveConfigItem.svelte';

/** How many times it draws in a while. */
async function drawn() {
	const before = drawings.count;
	await new Promise((done) => setTimeout(done, 200));
	return drawings.count - before;
}

beforeEach(() => {
	switchLocale('en');
	project([ring('a', 'builtin-0')]);
});

it('the preview of the wave moves only while it is in sight', async () => {
	render(RingWaveConfigItem, {
		ring: composition.rings[0],
		index: 0,
		globalDefault: { crests: 3, amplitudeGain: 0.3, phaseSpeed: 1 }
	});
	const title = page.getByRole('button', { name: 'Ring 1' });
	await expect.element(title).toBeVisible();
	await expect.poll(drawn).toBe(0);

	await userEvent.click(title);
	await expect.poll(drawn).toBeGreaterThan(2);

	await userEvent.click(title);
	await expect.poll(drawn).toBe(0);
});
