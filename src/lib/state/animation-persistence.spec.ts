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
			layers: { ...D.layers, audioBars: true, morph: false },
			combineMorph: true,
			audioBars: { ...D.audioBars, waveCrests: 5 },
			durationSec: 8,
			fps: 25,
			loop: true,
			alternate: true,
			audioFileName: 'brano.mp3',
			videoFormat: 'webm' as const
		};
		expect(normalizeAnimationState(serializeAnimationState(s))).toEqual(s);
	});
	it('exports MP4 until another format is chosen', () => {
		for (const data of [undefined, {}, { videoFormat: 'gif' }]) {
			expect(normalizeAnimationState(data).videoFormat).toBe('mp4');
		}
		expect(historyAnimationState({ ...structuredClone(D), videoFormat: 'webm' })).toHaveProperty(
			'videoFormat',
			'webm'
		);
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
	it.each(['mic', 'file'])('brings %s back as chosen, but not ready', (audioSource) => {
		expect(normalizeAnimationState({ audioSource })).toMatchObject({
			audioSource,
			audioReady: false
		});
	});
	it.each(['off', 'x', undefined])('brings %s back as Demo, ready', (audioSource) => {
		expect(normalizeAnimationState({ audioSource })).toMatchObject({
			audioSource: 'demo',
			audioReady: true
		});
	});
	it('saves the name of the song, and not whether the source is ready', () => {
		const saved = serializeAnimationState({
			...structuredClone(D),
			audioSource: 'file',
			audioFileName: 'brano.mp3'
		});
		expect(saved.audioFileName).toBe('brano.mp3');
		expect(saved).not.toHaveProperty('audioReady');
		expect(normalizeAnimationState(saved).audioFileName).toBe('brano.mp3');
		expect(normalizeAnimationState({ audioFileName: 3 }).audioFileName).toBeNull();
		expect(normalizeAnimationState({}).audioFileName).toBeNull();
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
	it('opens a project longer than what can be typed now as it was saved', () => {
		expect(normalizeAnimationState({ durationSec: 1200 }).durationSec).toBe(1200);
	});
	it('starts new projects with Loop on, and leaves it off where it was never saved', () => {
		expect(D.loop).toBe(true);
		expect(normalizeAnimationState({ durationSec: 8 }).loop).toBe(false);
	});
	it('drops the old switch of the kaleidoscope keyframes', () => {
		const { layers } = normalizeAnimationState({ layers: { kaleidoscope: false, morph: false } });
		expect(layers).toEqual({ ...D.layers, morph: false });
		expect(layers).not.toHaveProperty('kaleidoscope');
	});
	it('fills missing audio fields with defaults', () => {
		const s = normalizeAnimationState({
			audioBars: { waveCrests: 4 },
			audioZones: { defaultIntensity: { bass: 0.9 } }
		});
		expect(s.audioBars).toEqual({ ...D.audioBars, waveCrests: 4 });
		expect(s.audioZones.defaultIntensity).toEqual({ bass: 0.9, mid: 0.5, treble: 0.5 });
	});
	it('a save from before the morph switch has the morph on, held back by the audio', () => {
		const s = normalizeAnimationState({ layers: { audioBars: true } });
		expect(s.layers).toMatchObject({ audioBars: true, morph: true });
		expect(s.combineMorph).toBe(false);
	});
	it('undo covers "combine"', () => {
		const s = { ...structuredClone(D), combineMorph: true };
		expect(historyAnimationState(s).combineMorph).toBe(true);
	});
	it('returns the defaults for non-object data', () => {
		expect(normalizeAnimationState('x')).toEqual(D);
	});
	it('leaves the audio source out of the undo projection', () => {
		const projected = historyAnimationState({ ...structuredClone(D), audioSource: 'file' });
		for (const k of ['audioSource', 'audioFileName', 'audioReady'])
			expect(projected).not.toHaveProperty(k);
		expect(projected.durationSec).toBe(D.durationSec);
	});
});
