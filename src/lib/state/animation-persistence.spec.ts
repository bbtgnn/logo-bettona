import { describe, expect, it } from 'vitest';
import {
	DEFAULT_ANIMATION_STATE as D,
	historyAnimationState,
	normalizeAnimationState,
	serializeAnimationState
} from './animation-persistence';

describe('animation persistence', () => {
	it('round-trips the saved fields', () => {
		const s = {
			...structuredClone(D),
			layers: { ...D.layers, audioBars: true },
			audioBars: { ...D.audioBars, waveCrests: 5 },
			durationSec: 8,
			fps: 25,
			loop: true,
			alternate: true
		};
		expect(normalizeAnimationState(serializeAnimationState(s))).toEqual(s);
	});
	it('never saves playback state', () => {
		const saved = serializeAnimationState({
			...structuredClone(D),
			isPlaying: true,
			isPaused: true,
			progress: 0.5,
			elapsedMs: 900
		});
		for (const k of ['isPlaying', 'isPaused', 'progress', 'elapsedMs'])
			expect(saved).not.toHaveProperty(k);
	});
	it('restores microphone and file sources as demo', () => {
		expect(normalizeAnimationState({ audioSource: 'mic' }).audioSource).toBe('demo');
		expect(normalizeAnimationState({ audioSource: 'file' }).audioSource).toBe('demo');
		expect(normalizeAnimationState({ audioSource: 'off' }).audioSource).toBe('off');
	});
	it('resets playback state even when it was stored', () => {
		const s = normalizeAnimationState({
			isPlaying: true,
			isPaused: true,
			progress: 0.7,
			elapsedMs: 5
		});
		expect([s.isPlaying, s.isPaused, s.progress, s.elapsedMs]).toEqual([false, false, 0, 0]);
	});
	it('repairs invalid timeline values', () => {
		expect(normalizeAnimationState({ durationSec: 0.01, fps: 24, loop: 'yes' })).toMatchObject({
			durationSec: 0.1,
			fps: 30,
			loop: false
		});
		expect(normalizeAnimationState({ durationSec: 'x' }).durationSec).toBe(3);
	});
	it('fills missing audio fields with defaults', () => {
		const s = normalizeAnimationState({
			audioBars: { waveCrests: 4 },
			audioZones: { defaultIntensity: { bass: 0.9 } }
		});
		expect(s.audioBars).toEqual({ ...D.audioBars, waveCrests: 4 });
		expect(s.audioZones.defaultIntensity).toEqual({ bass: 0.9, mid: 0.5, treble: 0.5 });
	});
	it('returns the defaults for non-object data', () => {
		expect(normalizeAnimationState('x')).toEqual(D);
	});
	it('leaves the audio source out of the undo projection', () => {
		const projected = historyAnimationState({ ...structuredClone(D), audioSource: 'off' });
		expect(projected).not.toHaveProperty('audioSource');
		expect(projected.durationSec).toBe(D.durationSec);
	});
});
