import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AnimatableSlider from './AnimatableSlider.svelte';
import type { AnimatableParam } from '$lib/state/animatable-params';
import { keyframes } from '$lib/state/keyframes.svelte';
import { animationState, scrubTo } from '$lib/state/animation';
import { kaleidoscope } from '$lib/state/kaleidoscope.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';

const param: AnimatableParam = {
	id: 'kaleidoscope.scale',
	group: 'kaleidoscope',
	label: 'Scala globale',
	min: 0.3,
	max: 3,
	step: 0.05,
	get: () => kaleidoscope.scale,
	set: (v: number) => (kaleidoscope.scale = v)
};

const field = () => page.getByTestId(`param-${param.id}-input`);
const thumb = () => page.getByRole('slider', { name: 'Scala globale', exact: true });
async function type(value: string) {
	await userEvent.fill(field(), value);
	await userEvent.keyboard('{Enter}');
}

describe('AnimatableSlider', () => {
	beforeEach(() => {
		switchLocale('en');
		keyframes.tracks[param.id] = { paramId: param.id, enabled: false, keyframes: [] };
		kaleidoscope.scale = 1;
		scrubTo(0);
	});

	// The keyframes store is a shared singleton across the browser test project; disarm any
	// track this file enabled so it does not pollute other specs (e.g. hasEnabledTracks).
	afterEach(() => {
		for (const id of Object.keys(keyframes.tracks)) keyframes.setTrackEnabled(id, false);
	});

	it('the stopwatch starts the track with a keyframe of the current value, and turns it off', async () => {
		kaleidoscope.scale = 1.4;
		render(AnimatableSlider, { param });
		const stopwatch = page.getByLabelText('Animate Scala globale');
		await stopwatch.click();
		expect(keyframes.tracks[param.id].enabled).toBe(true);
		expect(keyframes.tracks[param.id].keyframes.map((k) => k.value)).toEqual([1.4]);
		await stopwatch.click();
		expect(keyframes.tracks[param.id].enabled).toBe(false);
		expect(keyframes.tracks[param.id].keyframes).toHaveLength(1);
	});

	it('unarmed slider input sets the value directly (no keyframe)', async () => {
		render(AnimatableSlider, { param });
		await type('2');
		expect(kaleidoscope.scale).toBe(2);
		expect(keyframes.tracks[param.id].keyframes).toHaveLength(0);
	});

	it('armed slider input upserts a keyframe instead of setting directly', async () => {
		keyframes.tracks[param.id].enabled = true;
		render(AnimatableSlider, { param });
		await type('2');
		expect(keyframes.tracks[param.id].keyframes.length).toBeGreaterThan(0);
	});

	it('when not animatable: no stopwatch, and the slider sets the value', async () => {
		render(AnimatableSlider, { param, animatable: false });
		expect(page.getByLabelText('Animate Scala globale').query()).toBeNull();
		expect(page.getByText('animated').query()).toBeNull();
		await type('2');
		expect(kaleidoscope.scale).toBe(2);
		expect(keyframes.tracks[param.id].keyframes).toHaveLength(0);
	});

	it('when not animatable, but in the timeline: it says so and writes a keyframe', async () => {
		keyframes.addKeyframe(param.id, { time: 0, value: 1 });
		keyframes.addKeyframe(param.id, { time: 1, value: 1 });
		keyframes.tracks[param.id].enabled = true;
		scrubTo(0.4);
		render(AnimatableSlider, { param, animatable: false });
		expect(page.getByLabelText('Animate Scala globale').query()).toBeNull();
		await expect.element(page.getByText('animated')).toBeInTheDocument();
		// On the page, and read with the slider: a tooltip is never seen with a finger.
		await expect
			.element(thumb())
			.toHaveAccessibleDescription('It is in the timeline: you change it at the playhead.');
		await expect
			.element(field())
			.toHaveAccessibleDescription('It is in the timeline: you change it at the playhead.');
		await expect
			.element(page.getByText('It is in the timeline: you change it at the playhead.'))
			.toBeVisible();
		await type('2');
		expect(keyframes.tracks[param.id].keyframes.map((k) => [k.time, k.value])).toEqual([
			[0, 1],
			[0.4, 2],
			[1, 1]
		]);
		expect(kaleidoscope.scale).toBe(2);
	});

	it('a number past the end becomes a keyframe at the end, and is told', async () => {
		keyframes.tracks[param.id].enabled = true;
		for (const toast of [...toasts.items]) dismissToast(toast.id);
		render(AnimatableSlider, { param });
		await type('50');
		expect(keyframes.tracks[param.id].keyframes.map((k) => k.value)).toEqual([3]);
		await expect.element(field()).toHaveValue(3);
		expect(toasts.items.map((t) => t.message)).toEqual([
			'Scala globale: 50 is not possible, it is now 3'
		]);
	});

	it('follows the playhead, and reports nothing by itself', async () => {
		keyframes.addKeyframe(param.id, { time: 0, value: 1, interp: 'linear' });
		keyframes.addKeyframe(param.id, { time: 1, value: 2, interp: 'linear' });
		keyframes.tracks[param.id].enabled = true;
		render(AnimatableSlider, { param });
		// Off the steps of the slider, which would snap it and say so.
		for (const [time, value] of [
			[0.33, 1.33],
			[0.777, 1.78]
		]) {
			scrubTo(time);
			await expect.element(field()).toHaveValue(value);
			await expect.element(thumb()).toHaveAttribute('aria-valuenow', expect.stringMatching(/^1\./));
		}
		expect(keyframes.tracks[param.id].keyframes.map((k) => [k.time, k.value])).toEqual([
			[0, 1],
			[1, 2]
		]);
	});

	it('a handle in use reports nothing by itself while the time goes on', async () => {
		keyframes.addKeyframe(param.id, { time: 0, value: 1, interp: 'linear' });
		keyframes.addKeyframe(param.id, { time: 1, value: 2, interp: 'linear' });
		keyframes.tracks[param.id].enabled = true;
		render(AnimatableSlider, { param });
		const handle = thumb().element() as HTMLElement;
		handle.focus();
		// Left with Tab, which goes up on another element; pressed with Space, which plays.
		for (const key of ['Tab', ' ']) {
			scrubTo(0);
			handle.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
			for (const [time, value] of [
				[0.33, 1.33],
				[0.777, 1.78]
			]) {
				scrubTo(time);
				await expect.element(field()).toHaveValue(value);
			}
			expect(keyframes.tracks[param.id].keyframes, key).toHaveLength(2);
		}
	});

	it('the handle says the value of the field, also between two steps', async () => {
		kaleidoscope.scale = 1.33;
		render(AnimatableSlider, { param });
		await expect.element(field()).toHaveValue(1.33);
		await expect.element(thumb()).toHaveAttribute('aria-valuetext', '1.33');
	});

	it('while it plays, the notice speaks of the keyframe and not of the value going by', async () => {
		keyframes.addKeyframe(param.id, { time: 0, value: 1, interp: 'linear' });
		keyframes.addKeyframe(param.id, { time: 1, value: 2, interp: 'linear' });
		keyframes.tracks[param.id].enabled = true;
		scrubTo(0.3);
		for (const toast of [...toasts.items]) dismissToast(toast.id);
		render(AnimatableSlider, { param });
		const kept = () => keyframes.tracks[param.id].keyframes.map((k) => k.value);
		animationState.isPlaying = true;
		try {
			await type('2.5');
			expect(kept()).toEqual([1, 2.5, 2]);
			expect(toasts.items.map((t) => t.message)).toEqual([]);
			await type('50');
			expect(kept()).toEqual([1, 3, 2]);
			expect(toasts.items.map((t) => t.message)).toEqual([
				'Scala globale: 50 is not possible, it is now 3'
			]);
		} finally {
			animationState.isPlaying = false;
		}
	});

	it('two turns become one at the end of a rotation, and it is told', async () => {
		keyframes.tracks[param.id].enabled = true;
		for (const toast of [...toasts.items]) dismissToast(toast.id);
		render(AnimatableSlider, { param: { ...param, min: 0, max: 360, step: 1, unit: '°' } });
		await type('720');
		expect(keyframes.tracks[param.id].keyframes.map((k) => k.value)).toEqual([360]);
		expect(toasts.items.map((t) => t.message)).toEqual([
			'Scala globale: 720° is not possible, it is now 360°'
		]);
	});

	it('writes its unit', async () => {
		kaleidoscope.scale = 1;
		render(AnimatableSlider, { param: { ...param, unit: '°' } });
		await expect.element(thumb()).toHaveAttribute('aria-valuetext', '1°');
	});

	it('shows the short name and value, and keeps the full name for screen readers', async () => {
		kaleidoscope.scale = 0.123456;
		render(AnimatableSlider, {
			param: { ...param, label: 'Audio wave · Intensity', paramName: 'Intensity' }
		});
		await expect.element(page.getByText('Intensity', { exact: true })).toBeInTheDocument();
		await expect.element(field()).toHaveValue(0.12);
		await expect.element(field()).toHaveAccessibleName('Audio wave · Intensity');
		await expect
			.element(page.getByRole('slider', { name: 'Audio wave · Intensity', exact: true }))
			.toBeInTheDocument();
	});
});
