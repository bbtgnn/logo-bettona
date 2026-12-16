import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	setAnimationDurationSec,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from './animation.svelte';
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
