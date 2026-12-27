import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { flushSync } from 'svelte';
import MorphCard from './MorphCard.svelte';
import {
	animationState,
	scrubTo,
	setCombineMorph,
	setLayerEnabled,
	stopAnimation
} from '$lib/state/animation';
import { composition, reorderRings } from '$lib/state/composition';
import { drawableRing } from '$lib/state/curve-links';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import type { Ring } from '$lib/types';

const ring = (id: string, arrival: string | null, name?: string): Ring => ({
	id,
	name,
	color: '#000',
	curveId: 'builtin-0',
	arrivalCurveId: arrival,
	morphT: 0
});

const reset = () => {
	stopAnimation();
	setLayerEnabled('morph', true);
	setLayerEnabled('audioBars', false);
	setCombineMorph(false);
	for (const id of Object.keys(keyframes.tracks)) keyframes.deleteTrack(id);
	flushSync();
};
const row = (i: number) => page.getByTestId(`morph-row-${i}`);
const blend = (name: string) => page.getByRole('slider', { name: `${name} · Blend`, exact: true });

describe('MorphCard', () => {
	beforeEach(() => {
		switchLocale('en');
		reset();
		composition.rings = [ring('a', 'builtin-1', 'Petals'), ring('b', null)];
	});
	afterEach(reset);

	it('counts the rings with an arrival shape and has a row for each ring', async () => {
		render(MorphCard);
		await expect.element(page.getByText('Rings with an arrival shape: 1 of 2')).toBeVisible();
		await expect.element(row(0)).toHaveTextContent('Petals');
		expect(row(0).element().querySelectorAll('[data-testid^="morph-shape-"] svg')).toHaveLength(2);
		await expect.element(blend('Petals')).toBeVisible();
		await expect.element(row(1)).toHaveTextContent('Ring 2');
		await expect.element(row(1).getByRole('button', { name: '+ Arrival shape' })).toBeVisible();
		expect(row(1).getByRole('slider').query()).toBeNull();
	});

	it('keeps the shape of each morphing ring under Advanced', async () => {
		render(MorphCard);
		await expect.element(page.getByTestId('ring-morph-config-0')).not.toBeVisible();
		await userEvent.click(page.getByTestId('effect-advanced-morph'));
		await expect.element(page.getByTestId('ring-morph-config-0')).toBeVisible();
		expect(page.getByTestId('ring-morph-config-1').query()).toBeNull();
	});

	it('without arrival shapes has no Advanced, and without rings says what to do', async () => {
		composition.rings = [ring('b', null)];
		render(MorphCard);
		await expect.element(row(0)).toBeVisible();
		expect(page.getByTestId('effect-advanced-morph').query()).toBeNull();
		composition.rings = [];
		await expect
			.element(page.getByText(/^No rings yet\..*add an arrival shape here\.$/))
			.toBeVisible();
	});

	it('a ring without a shape cannot get an arrival one: it says why', async () => {
		composition.rings = [{ ...ring('b', null), curveId: null }];
		render(MorphCard);
		await expect.element(row(0)).toHaveTextContent('This ring has no shape yet.');
		expect(row(0).getByRole('button').query()).toBeNull();
	});

	it('"+ Arrival shape" makes one and opens its editor at once', async () => {
		render(MorphCard);
		await userEvent.click(page.getByTestId('morph-create-1'));
		const made = drawableRing(composition.rings[1]);
		expect(made.secondaryTemplatePath).toEqual(made.templatePath);
		expect(composition.rings[1].arrivalCurveId).not.toBe('builtin-0');
		await expect
			.element(
				page
					.getByTestId('ring-morph-config-1')
					.getByRole('button', { name: 'Remove arrival shape' })
			)
			.toBeVisible();
		// The other ring's one stays closed.
		expect(page.getByRole('button', { name: 'Remove arrival shape' }).elements()).toHaveLength(1);
	});

	it('Blend writes a keyframe at the playhead while its stopwatch is on', async () => {
		const track = 'ring.a.morphT';
		keyframes.addKeyframe(track, { time: 0, value: 0 });
		keyframes.addKeyframe(track, { time: 1, value: 1 });
		keyframes.setTrackEnabled(track, true);
		scrubTo(0.5);
		render(MorphCard);
		await blend('Petals').fill('0.9');
		expect(keyframes.tracks[track].keyframes).toHaveLength(3);
		scrubTo(0);
		expect(composition.rings[0].morphT).toBe(0);
		scrubTo(0.5);
		expect(composition.rings[0].morphT).toBeCloseTo(0.9, 6);
	});

	it('Blend sets the ring directly while its stopwatch is off', async () => {
		render(MorphCard);
		await blend('Petals').fill('0.4');
		expect(composition.rings[0].morphT).toBe(0.4);
		expect(keyframes.tracks['ring.a.morphT'].keyframes).toHaveLength(0);
	});

	it('after a reorder Blend moves the ring its row is named after', async () => {
		composition.rings = [ring('a', 'builtin-1', 'Petals'), ring('b', 'builtin-1', 'Crown')];
		render(MorphCard);
		reorderRings(0, 1);
		await expect.element(row(0)).toHaveTextContent('Crown');
		await blend('Petals').fill('0.7');
		expect(composition.rings.map((r) => [r.id, r.morphT])).toEqual([
			['b', 0],
			['a', 0.7]
		]);
	});

	it('says when an audio effect holds the morph back, and combines them on request', async () => {
		render(MorphCard);
		const notice = page.getByTestId('morph-suspended');
		await expect.element(blend('Petals')).toBeVisible();
		expect(notice.query()).toBeNull();

		setLayerEnabled('audioBars', true);
		await expect.element(notice).toHaveTextContent('On hold while an audio effect is on.');
		await userEvent.click(page.getByTestId('morph-combine'));
		expect(animationState.combineMorph).toBe(true);
		expect(notice.query()).toBeNull();
		await expect.element(page.getByText('Combined with the audio.')).toBeVisible();

		await userEvent.click(page.getByTestId('morph-hold'));
		expect(animationState.combineMorph).toBe(false);
		await expect.element(notice).toBeVisible();
	});

	it.each<[string, () => void]>([
		['the morph is off', () => setLayerEnabled('morph', false)],
		['no ring has an arrival shape', () => (composition.rings = [ring('b', null)])]
	])('says nothing about the audio when %s', async (_, change) => {
		setLayerEnabled('audioBars', true);
		change();
		render(MorphCard);
		await expect.element(row(0)).toBeVisible();
		expect(page.getByTestId('morph-suspended').query()).toBeNull();
		expect(page.getByTestId('morph-hold').query()).toBeNull();
	});
});
