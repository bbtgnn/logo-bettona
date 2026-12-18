import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	audioSource,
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
import { KALEIDO_GLOBAL_ROTATION as ROT, keyframes } from './keyframes.svelte';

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
		setLayerEnabled('kaleidoscope', true);
		keyframes.ensureTrack(ROT);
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
		setLayerEnabled('kaleidoscope', true);
		keyframes.ensureTrack(ROT);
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
		setLayerEnabled('kaleidoscope', true);
		keyframes.ensureTrack(ROT);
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
		await setAudioSource('off');
		flushSync();
		history.commit();
		history.undo();
		expect(animationState.audioSource).toBe('off');
	});

	it('stops the audio source when undo turns off the last audio layer', () => {
		flushSync();
		history.commit();
		setLayerEnabled('audioBars', true);
		flushSync();
		history.commit();
		const stop = vi.spyOn(audioSource, 'stop');
		history.undo();
		flushSync();
		expect(animationState.layers.audioBars).toBe(false);
		expect(stop).toHaveBeenCalled();
	});
});
