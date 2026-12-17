import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { keyframes, KALEIDO_GLOBAL_ROTATION as ROT } from './keyframes.svelte';
import { history } from './history.svelte';

const PERSIST_KEY = 'bettona-keyframes';

describe('keyframes store', () => {
	beforeEach(() => {
		// Reset the track between tests.
		keyframes.ensureTrack(ROT);
		for (const k of [...keyframes.tracks[ROT].keyframes]) keyframes.deleteKeyframe(ROT, k.id);
		keyframes.setTrackEnabled(ROT, false);
	});

	it('ensures a track exists, disabled, empty', () => {
		expect(keyframes.tracks[ROT]).toBeDefined();
		expect(keyframes.tracks[ROT].enabled).toBe(false);
		expect(keyframes.tracks[ROT].keyframes).toHaveLength(0);
	});

	it('adds a keyframe and returns its id', () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 90 });
		const kf = keyframes.tracks[ROT].keyframes.find((k) => k.id === id);
		expect(kf).toBeDefined();
		expect(kf!.value).toBe(90);
		expect(kf!.interp).toBe('linear');
	});

	it('keeps keyframes sorted by time after add', () => {
		keyframes.addKeyframe(ROT, { time: 0.8, value: 10 });
		keyframes.addKeyframe(ROT, { time: 0.2, value: 20 });
		expect(keyframes.tracks[ROT].keyframes.map((k) => k.time)).toEqual([0.2, 0.8]);
	});

	it('moveKeyframe clamps time to 0..1 and re-sorts', () => {
		const a = keyframes.addKeyframe(ROT, { time: 0.2, value: 0 });
		keyframes.addKeyframe(ROT, { time: 0.6, value: 0 });
		keyframes.moveKeyframe(ROT, a, { time: 9 });
		expect(keyframes.tracks[ROT].keyframes.map((k) => k.time)).toEqual([0.6, 1]);
	});

	it('deleteKeyframe removes it', () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 1 });
		keyframes.deleteKeyframe(ROT, id);
		expect(keyframes.tracks[ROT].keyframes).toHaveLength(0);
	});

	it('setKeyframeInterp updates the type', () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 1 });
		keyframes.setKeyframeInterp(ROT, id, 'hold');
		expect(keyframes.tracks[ROT].keyframes[0].interp).toBe('hold');
	});

	it('upsertKeyframeAtTime updates an existing near-time keyframe instead of adding', () => {
		keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
		keyframes.upsertKeyframeAtTime(ROT, 0.5, 99);
		expect(keyframes.tracks[ROT].keyframes).toHaveLength(1);
		expect(keyframes.tracks[ROT].keyframes[0].value).toBe(99);
	});

	it('sampleParam returns null when the track is disabled', () => {
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 100 });
		expect(keyframes.sampleParam(ROT, 0.5)).toBeNull();
		keyframes.setTrackEnabled(ROT, true);
		expect(keyframes.sampleParam(ROT, 0.5)).toBeCloseTo(50, 6);
	});

	it('hasEnabledTracks reflects enabled state', () => {
		expect(keyframes.hasEnabledTracks()).toBe(false);
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.setTrackEnabled(ROT, true);
		expect(keyframes.hasEnabledTracks()).toBe(true);
	});

	it('persists keyframe edits as a versioned envelope (round-trip)', () => {
		keyframes.addKeyframe(ROT, { time: 0.5, value: 77 });
		flushSync();
		const saved = JSON.parse(localStorage.getItem(PERSIST_KEY) ?? 'null');
		expect(saved.$version).toBe(1);
		expect(saved.data.tracks[ROT].keyframes.some((k: { value: number }) => k.value === 77)).toBe(
			true
		);
	});

	it('setTrackInPoint clamps to 0..1', () => {
		keyframes.setTrackInPoint('t.in.clamp', 1.5);
		expect(keyframes.tracks['t.in.clamp'].inPoint).toBe(1);
		keyframes.setTrackInPoint('t.in.clamp', -0.5);
		expect(keyframes.tracks['t.in.clamp'].inPoint).toBe(0);
	});

	it('setTrackInPoint cannot exceed an existing outPoint', () => {
		keyframes.setTrackOutPoint('t.recip.a', 0.4);
		keyframes.setTrackInPoint('t.recip.a', 0.9);
		expect(keyframes.tracks['t.recip.a'].inPoint).toBe(0.4);
	});

	it('setTrackOutPoint cannot drop below an existing inPoint', () => {
		keyframes.setTrackInPoint('t.recip.b', 0.6);
		keyframes.setTrackOutPoint('t.recip.b', 0.2);
		expect(keyframes.tracks['t.recip.b'].outPoint).toBe(0.6);
	});

	it('deleteTrack removes the track entry', () => {
		keyframes.ensureTrack('t.del');
		expect(keyframes.tracks['t.del']).toBeDefined();
		keyframes.deleteTrack('t.del');
		expect(keyframes.tracks['t.del']).toBeUndefined();
	});

	it('deleteTracksForRing removes every track for that ring id only', () => {
		keyframes.ensureTrack('ring.aaa.morphT');
		keyframes.ensureTrack('ring.aaa.wave.crests');
		keyframes.ensureTrack('ring.bbb.morphT');
		keyframes.ensureTrack('kaleidoscope.globalRotation');

		keyframes.deleteTracksForRing('aaa');

		expect(keyframes.tracks['ring.aaa.morphT']).toBeUndefined();
		expect(keyframes.tracks['ring.aaa.wave.crests']).toBeUndefined();
		expect(keyframes.tracks['ring.bbb.morphT']).toBeDefined();
		expect(keyframes.tracks['kaleidoscope.globalRotation']).toBeDefined();
	});

	it('creating an empty track lazily is not an undo step', () => {
		flushSync();
		history.commit();
		keyframes.ensureTrack('test.lazy.track');
		flushSync();
		expect(history.commit()).toBeNull();
		expect(keyframes.tracks['test.lazy.track']).toBeDefined();
	});
});
