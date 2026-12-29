import { page } from 'vitest/browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TimelineRuler from './TimelineRuler.svelte';
import { animationState } from '$lib/state/animation';
import { kaleidoscope } from '$lib/state/kaleidoscope.svelte';
import { keyframes, KALEIDO_GLOBAL_ROTATION as ROT } from '$lib/state/keyframes.svelte';

describe('TimelineRuler', () => {
	beforeEach(() => {
		animationState.progress = 0;
		animationState.durationSec = 3;
		animationState.fps = 30;
		keyframes.setTrackEnabled(ROT, false);
		for (const k of [...keyframes.tracks[ROT].keyframes]) keyframes.deleteKeyframe(ROT, k.id);
		keyframes.setTrackEnabled(ROT, false);
	});

	it('renders a label at each integer second of the duration', async () => {
		animationState.durationSec = 3;
		render(TimelineRuler);
		await expect.element(page.getByText('0s', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('1s', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('2s', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('3s', { exact: true })).toBeInTheDocument();
	});

	it('has readable labels on a long timeline', async () => {
		animationState.durationSec = 90;
		render(TimelineRuler);
		await expect.element(page.getByText('90s', { exact: true })).toBeInTheDocument();
		await vi.waitFor(() => {
			const labels = page.getByText(/^\d+s$/).all().length;
			expect(labels).toBeGreaterThan(2);
			expect(labels).toBeLessThan(40);
		});
	});

	it('scrubs progress on ruler click', async () => {
		render(TimelineRuler);
		const ruler = page.getByTestId('timeline-ruler').element() as HTMLElement;
		const rect = ruler.getBoundingClientRect();
		ruler.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				clientX: rect.left + rect.width / 2
			})
		);
		expect(animationState.progress).toBeCloseTo(0.5, 1);
	});

	it('snaps the scrub to the nearest frame while Shift is held', async () => {
		animationState.durationSec = 3;
		animationState.fps = 30; // 90 frames over the duration
		render(TimelineRuler);
		const ruler = page.getByTestId('timeline-ruler').element() as HTMLElement;
		const rect = ruler.getBoundingClientRect();
		const raw = 0.32; // not on a frame boundary
		ruler.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				clientX: rect.left + rect.width * raw,
				shiftKey: true
			})
		);
		const frames = 90;
		const expected = Math.round(raw * frames) / frames; // 29/90 = 0.3222…
		expect(animationState.progress).toBeCloseTo(expected, 4);
		expect(animationState.progress).not.toBeCloseTo(raw, 4);
	});

	it('renders frame ticks when frames are spaced far enough apart', async () => {
		animationState.durationSec = 1;
		animationState.fps = 25; // 25 frames across the full ruler width
		render(TimelineRuler);
		await vi.waitFor(() => {
			expect(page.getByTestId('frame-tick').all().length).toBeGreaterThan(0);
		});
	});

	it('hides frame ticks when they would be too dense (visual cap)', async () => {
		animationState.durationSec = 10;
		animationState.fps = 60; // 600 frames → well below the per-frame pixel threshold
		render(TimelineRuler);
		// Density is below threshold both before and after measurement → never rendered.
		expect(page.getByTestId('frame-tick').all().length).toBe(0);
	});

	it('applies the keyframe rotation while scrubbing a paused timeline', async () => {
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		keyframes.setTrackEnabled(ROT, true);
		render(TimelineRuler);
		const ruler = page.getByTestId('timeline-ruler').element() as HTMLElement;
		const rect = ruler.getBoundingClientRect();
		ruler.dispatchEvent(
			new PointerEvent('pointerdown', { bubbles: true, clientX: rect.left + rect.width / 2 })
		);
		expect(kaleidoscope.globalRotation).toBeCloseTo(180, 0);
	});
});
