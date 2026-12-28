import {
	sampleTrack,
	sortKeyframes,
	clamp01,
	normalizeTracks,
	EASY_EASE_OUT,
	EASY_EASE_IN,
	type Track,
	type Keyframe,
	type Interp,
	type Handle
} from '$lib/animation/keyframes';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';
import { withoutHistory } from './history.svelte';

export const KALEIDO_GLOBAL_ROTATION = 'kaleidoscope.globalRotation';

// Renamed from the legacy 'kaleidoscope-keyframes' key: tracks now key off stable
// ring ids (ring.<id>.*), so the old index-keyed (ring.N.*) data is abandoned by
// design rather than migrated.
const PERSIST_KEY = 'bettona-keyframes';
const SAME_TIME_EPS = 1e-4;

type TracksState = { tracks: Record<string, Track> };

function newId(): string {
	const c = (globalThis as { crypto?: Crypto }).crypto;
	if (c && 'randomUUID' in c) return c.randomUUID();
	return `kf-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Saved through the versioned store; loaded tracks are validated (see normalizeTracks).
const state = createPersisted<TracksState>({
	key: PERSIST_KEY,
	version: 1,
	initial: { tracks: {} },
	normalize: (data) => ({
		tracks: normalizeTracks(isRecord(data) ? data.tracks : undefined, newId)
	})
});

function track(paramId: string): Track {
	if (!state.tracks[paramId]) {
		state.tracks[paramId] = { paramId, enabled: false, keyframes: [] };
	}
	return state.tracks[paramId];
}

function resort(paramId: string) {
	state.tracks[paramId].keyframes = sortKeyframes(state.tracks[paramId].keyframes);
}

function keyframeAt(paramId: string, time: number): Keyframe | undefined {
	const t = clamp01(time);
	return state.tracks[paramId]?.keyframes.find((k) => Math.abs(k.time - t) <= SAME_TIME_EPS);
}

export const keyframes = {
	get tracks() {
		return state.tracks;
	},
	ensureTrack(paramId: string) {
		// Not an undo step. Only the specs need an empty track: made while a step is open, it
		// would take the place of the one the step deletes.
		if (!state.tracks[paramId]) withoutHistory(() => track(paramId));
	},
	setTrackEnabled(paramId: string, on: boolean) {
		track(paramId).enabled = on;
	},
	setTrackInPoint(paramId: string, v: number) {
		const t = track(paramId);
		let next = clamp01(v);
		if (t.outPoint != null) next = Math.min(next, t.outPoint);
		t.inPoint = next;
	},
	setTrackOutPoint(paramId: string, v: number) {
		const t = track(paramId);
		let next = clamp01(v);
		if (t.inPoint != null) next = Math.max(next, t.inPoint);
		t.outPoint = next;
	},
	deleteTrack(paramId: string) {
		delete state.tracks[paramId];
	},
	deleteTracksForRing(ringId: string) {
		const prefix = `ring.${ringId}.`;
		for (const key of Object.keys(state.tracks)) {
			if (key.startsWith(prefix)) delete state.tracks[key];
		}
	},
	addKeyframe(paramId: string, init: { time: number; value: number; interp?: Interp }): string {
		const t = track(paramId);
		const kf: Keyframe = {
			id: newId(),
			time: clamp01(init.time),
			value: init.value,
			interp: init.interp ?? 'linear',
			handleOut: { ...EASY_EASE_OUT },
			handleIn: { ...EASY_EASE_IN }
		};
		t.keyframes.push(kf);
		resort(paramId);
		return kf.id;
	},
	upsertKeyframeAtTime(paramId: string, time: number, value: number) {
		const existing = keyframeAt(paramId, time);
		if (existing) {
			existing.value = value;
			return;
		}
		this.addKeyframe(paramId, { time, value });
	},
	/**
	 * A keyframe on the curve at `time`: the value the track has there, trimmed or not, and
	 * the interpolation of the keyframe before. `fallback` is the value of an empty track. An
	 * instant that already has a keyframe gives that one back.
	 */
	addKeyframeOnCurve(paramId: string, time: number, fallback: number): string {
		const existing = keyframeAt(paramId, time);
		if (existing) return existing.id;
		const t = track(paramId);
		const curve = { ...t, inPoint: undefined, outPoint: undefined };
		const before = t.keyframes.findLast((k) => k.time < time);
		return this.addKeyframe(paramId, {
			time,
			value: sampleTrack(curve, clamp01(time)) ?? fallback,
			interp: before?.interp
		});
	},
	moveKeyframe(paramId: string, id: string, next: { time?: number; value?: number }) {
		const kf = track(paramId).keyframes.find((k) => k.id === id);
		if (!kf) return;
		if (next.time !== undefined) kf.time = clamp01(next.time);
		if (next.value !== undefined) kf.value = next.value;
		resort(paramId);
	},
	deleteKeyframe(paramId: string, id: string) {
		const t = track(paramId);
		t.keyframes = t.keyframes.filter((k) => k.id !== id);
	},
	setKeyframeInterp(paramId: string, id: string, interp: Interp) {
		const kf = track(paramId).keyframes.find((k) => k.id === id);
		if (kf) kf.interp = interp;
	},
	setKeyframeHandle(paramId: string, id: string, which: 'in' | 'out', handle: Handle) {
		const kf = track(paramId).keyframes.find((k) => k.id === id);
		if (!kf) return;
		if (which === 'out') kf.handleOut = handle;
		else kf.handleIn = handle;
	},
	sampleParam(paramId: string, t: number): number | null {
		const tr = state.tracks[paramId];
		if (!tr || !tr.enabled) return null;
		return sampleTrack(tr, t);
	},
	hasEnabledTracks(): boolean {
		return Object.values(state.tracks).some((t) => t.enabled && t.keyframes.length > 0);
	}
};
