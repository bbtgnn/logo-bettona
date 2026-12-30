import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	createRingMorph,
	pauseAnimation,
	scrubTo,
	setAnimationDurationSec,
	setAudioSource,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from './animation.svelte';
import { composition, newRing } from './composition';
import { history, withoutHistory } from './history.svelte';
import { kaleidoscope } from './kaleidoscope.svelte';
import { KALEIDO_GLOBAL_ROTATION as ROT, keyframes } from './keyframes.svelte';
import { flushPersistedWrites } from './persisted.svelte';

const keysWritten = (spy: MockInstance) => spy.mock.calls.map(([key]) => key as string);

afterEach(() => {
	stopAnimation();
	keyframes.deleteTrack(ROT);
	flushSync();
	vi.restoreAllMocks();
});

describe('animation settings persistence', () => {
	it('saves timeline settings without playback state', () => {
		setAnimationDurationSec(8);
		flushSync();
		const saved = JSON.parse(localStorage.getItem('bettona-animation') ?? 'null');
		expect(saved.$version).toBe(1);
		expect(saved.data.durationSec).toBe(8);
		expect(saved.data).not.toHaveProperty('isPlaying');
	});

	it('writes nothing while playing and saves once on pause', async () => {
		keyframes.setTrackEnabled(ROT, false);
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		keyframes.setTrackEnabled(ROT, true);
		setAnimationDurationSec(2);
		flushSync();
		const setItem = vi.spyOn(Storage.prototype, 'setItem');

		togglePlay();
		flushSync();
		await new Promise((resolve) => setTimeout(resolve, 300)); // ~18 frames: rotation moves every frame
		flushSync();
		expect(animationState.isPlaying).toBe(true);
		expect(keysWritten(setItem)).toEqual([]);

		togglePlay(); // pause
		flushSync();
		expect(keysWritten(setItem).filter((k) => k === 'bettona-kaleidoscope')).toHaveLength(1);
	});
});

describe('a project left halfway through its animation', () => {
	let opened = 0;
	/** What opening the page does: the playhead is at the start, the rest is as it was saved. */
	const open = () => import(/* @vite-ignore */ `./animation.svelte.ts?opened=${++opened}`);

	it('opens at the first frame, without writing it nor making a step', async () => {
		withoutHistory(() => {
			composition.rings = [newRing('builtin-0'), newRing('builtin-0'), newRing('builtin-0')];
			[0, 1, 2].forEach(createRingMorph);
			keyframes.addKeyframe(ROT, { time: 0, value: 0 });
			keyframes.addKeyframe(ROT, { time: 1, value: 360 });
			keyframes.setTrackEnabled(ROT, true);
			const [, late, still] = composition.rings.map((r) => `ring.${r.id}.morphT`);
			keyframes.setTrackInPoint(late, 0.2);
			scrubTo(0.5);
			keyframes.setTrackEnabled(still, false);
		});
		flushSync();
		const blends = () => composition.rings.map((r) => r.morphT);
		const [, , asItWas] = blends();
		const lateStart = keyframes.sampleParam(`ring.${composition.rings[1].id}.morphT`, 0.2)!;
		expect(blends()[0]).toBeGreaterThan(0.1);
		expect(kaleidoscope.globalRotation).toBeCloseTo(180, 4);
		history.commit();
		const step = history.latestStepId;
		const setItem = vi.spyOn(Storage.prototype, 'setItem');

		await open();
		flushSync();
		flushPersistedWrites();

		expect(blends()[0]).toBe(0);
		expect(blends()[1]).toBeCloseTo(lateStart, 6);
		expect(blends()[2]).toBe(asItWas); // no keyframes drive it: it is the person's
		expect(kaleidoscope.globalRotation).toBe(0);
		expect(keysWritten(setItem)).toEqual([]);
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(step);
	});
});

describe('pauseAnimation', () => {
	it('pauses like Play/Pause does while playing', () => {
		togglePlay();
		pauseAnimation();
		expect([animationState.isPlaying, animationState.isPaused]).toEqual([false, true]);
		togglePlay(); // resumes instead of starting over
		expect([animationState.isPlaying, animationState.isPaused]).toEqual([true, false]);
	});
	it('does nothing when stopped or already paused', () => {
		pauseAnimation();
		expect([animationState.isPlaying, animationState.isPaused]).toEqual([false, false]);
		togglePlay();
		pauseAnimation();
		pauseAnimation();
		expect([animationState.isPlaying, animationState.isPaused]).toEqual([false, true]);
	});
});

describe('animation undo history', () => {
	it('adds no undo step while playing and none on pause', async () => {
		keyframes.setTrackEnabled(ROT, false);
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		keyframes.setTrackEnabled(ROT, true);
		setAnimationDurationSec(2);
		flushSync();
		history.commit();
		const before = history.latestStepId;
		togglePlay();
		flushSync();
		expect(history.canUndo).toBe(false);
		await new Promise((resolve) => setTimeout(resolve, 300));
		togglePlay(); // pause
		flushSync();
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});

	it('adds no undo step for scrubbing the playhead or pressing Stop', () => {
		keyframes.setTrackEnabled(ROT, false);
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		keyframes.setTrackEnabled(ROT, true);
		flushSync();
		history.commit();
		const before = history.latestStepId;
		scrubTo(0.5);
		flushSync();
		stopAnimation();
		flushSync();
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});

	it('adds no undo step for pressing Stop while paused mid-morph', async () => {
		// A new profile has no rings: this one is set up outside the history.
		withoutHistory(() => {
			composition.rings = [newRing('builtin-0')];
		});
		setAnimationDurationSec(2);
		createRingMorph(0);
		togglePlay();
		await new Promise((resolve) => setTimeout(resolve, 300));
		togglePlay(); // pause: ring 0 is part-way through its morph
		flushSync();
		history.commit();
		const before = history.latestStepId;
		expect(composition.rings[0].morphT).toBeGreaterThan(0);
		stopAnimation(); // resets the blend to 0
		flushSync();
		expect(composition.rings[0].morphT).toBe(0);
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});

	it('keeps the audio source out of undo', async () => {
		flushSync();
		history.commit();
		await setAudioSource('file');
		flushSync();
		history.commit();
		history.undo();
		expect(animationState.audioSource).toBe('file');
	});
});
