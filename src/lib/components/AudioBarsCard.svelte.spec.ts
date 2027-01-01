import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AudioBarsCard from './AudioBarsCard.svelte';
import { animationState, setAudioBarsConfig, setLayerEnabled } from '$lib/state/animation';
import { DEFAULT_ANIMATION_STATE } from '$lib/state/animation-persistence';
import { composition, newRing } from '$lib/state/composition';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const reset = () => {
	setLayerEnabled('audioBars', false);
	setAudioBarsConfig(DEFAULT_ANIMATION_STATE.audioBars);
	for (const id of Object.keys(keyframes.tracks)) keyframes.setTrackEnabled(id, false);
};
// Hidden sliders have no role: these are the ones in sight.
const sliders = () =>
	page
		.getByRole('slider')
		.elements()
		.map((el) => el.getAttribute('aria-label'));
const advanced = () => page.getByTestId('effect-advanced-audioBars');

describe('AudioBarsCard', () => {
	beforeEach(() => {
		switchLocale('en');
		reset();
		composition.rings = [newRing('builtin-0'), newRing('builtin-1')];
	});
	afterEach(reset);

	it('switch toggles the audioBars layer on', async () => {
		render(AudioBarsCard);
		await userEvent.click(page.getByRole('checkbox', { name: 'Audio wave', exact: true }));
		expect(animationState.layers.audioBars).toBe(true);
	});

	it('has two base controls: intensity and crests', async () => {
		render(AudioBarsCard);
		await expect.element(advanced()).toHaveAttribute('data-state', 'closed');
		expect(sliders()).toEqual(['Audio wave · Intensity', 'Audio wave · Crests']);
	});

	it('keeps input, speed, softness and the ring exceptions under Advanced', async () => {
		render(AudioBarsCard);
		await userEvent.click(advanced());
		await expect
			.element(page.getByRole('spinbutton', { name: 'Audio wave · Input', exact: true }))
			.toBeVisible();
		expect(sliders().slice(2)).toEqual([
			'Audio wave · Input',
			'Audio wave · Speed',
			'Audio wave · Softness'
		]);
		await expect.element(page.getByText(/^Raise Input if/)).toBeVisible();
		await expect.element(page.getByText('Exceptions by ring')).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Ring 1', exact: true })).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Ring 2', exact: true })).toBeVisible();
	});

	it.each<[string, () => void]>([
		['a changed speed', () => setAudioBarsConfig({ wavePhaseSpeed: 4 })],
		[
			'a ring exception',
			() => (composition.rings[1].waveConfig = { crests: 5, amplitudeGain: 0.3, phaseSpeed: 2.2 })
		],
		['an animated input', () => keyframes.setTrackEnabled('audioBars.inputGain', true)]
	])('starts with Advanced open because of %s', async (_, change) => {
		change();
		render(AudioBarsCard);
		await expect.element(advanced()).toHaveAttribute('data-state', 'open');
	});

	it('a changed base control leaves Advanced closed', async () => {
		setAudioBarsConfig({ waveCrests: 5 });
		render(AudioBarsCard);
		await expect.element(advanced()).toHaveAttribute('data-state', 'closed');
	});

	it('arming a bars param via its stopwatch enables the keyframe track', async () => {
		render(AudioBarsCard);
		await userEvent.click(page.getByLabelText('Animate Audio wave · Crests'));
		expect(keyframes.tracks['audioBars.waveCrests'].enabled).toBe(true);
	});

	it('the slider of an animated ring exception writes its keyframe', async () => {
		composition.rings[1].waveConfig = { crests: 5, amplitudeGain: 0.3, phaseSpeed: 2.2 };
		const id = `ring.${composition.rings[1].id}.wave.crests`;
		keyframes.addKeyframe(id, { time: 0, value: 5 });
		keyframes.setTrackEnabled(id, true);
		render(AudioBarsCard);
		await userEvent.click(page.getByRole('button', { name: /^Ring 2/ }));
		await expect.element(page.getByText('animated')).toBeVisible();
		await expect
			.element(page.getByRole('slider', { name: 'Ring 2 · Crests', exact: true }))
			.toHaveAccessibleDescription('It is in the timeline: you change it at the playhead.');
		await userEvent.fill(page.getByTestId('ring-crests-1-input'), '7');
		await userEvent.keyboard('{Enter}');
		expect(keyframes.tracks[id].keyframes.map((k) => [k.time, k.value])).toEqual([[0, 7]]);
		expect(composition.rings[1].waveConfig).toMatchObject({ crests: 7, amplitudeGain: 0.3 });
	});
});
