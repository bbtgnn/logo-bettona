import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	applyRingArrival,
	createRingMorph,
	morphStatus,
	scrubTo,
	setAnimationDurationSec,
	setAnimationLoop,
	setCombineMorph,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from './animation.svelte';
import { composition, newRing, setRingMorphT } from './composition';
import { LINE, closeStep, curve, project, ring, track } from './fixtures/curve-project';
import { history, withoutHistory } from './history.svelte';
import { setFollowAudio } from './kaleidoscope.svelte';
import { keyframes } from './keyframes.svelte';
import { setLayoutMode, type LayoutMode } from './layout.svelte';

const reset = () => {
	stopAnimation();
	setLayerEnabled('morph', true);
	setLayerEnabled('audioBars', false);
	setLayerEnabled('audioZones', false);
	setCombineMorph(false);
	setFollowAudio(true);
	setLayoutMode('single');
	flushSync();
};
beforeEach(reset);
afterEach(reset);

type Case = {
	morph?: boolean;
	bars?: boolean;
	zones?: boolean;
	combine?: boolean;
	layout?: LayoutMode;
	follow?: boolean;
};

describe('morphStatus', () => {
	it.each<[string, Case]>([
		['on', {}],
		['on', { combine: true }],
		['suspended', { bars: true }],
		['suspended', { zones: true }],
		['suspended', { bars: true, layout: 'pattern' }],
		['on', { bars: true, combine: true }],
		['on', { zones: true, combine: true }],
		// The kaleidoscope is the one layout that can leave the audio out.
		['suspended', { bars: true, layout: 'kaleidoscope' }],
		['on', { bars: true, layout: 'kaleidoscope', follow: false }],
		['suspended', { bars: true, layout: 'single', follow: false }],
		['off', { morph: false }],
		['off', { morph: false, bars: true }],
		['off', { morph: false, bars: true, combine: true }]
	])('is %s with %o', (status, c) => {
		setLayerEnabled('morph', c.morph ?? true);
		setLayerEnabled('audioBars', c.bars ?? false);
		setLayerEnabled('audioZones', c.zones ?? false);
		setCombineMorph(c.combine ?? false);
		setLayoutMode(c.layout ?? 'single');
		setFollowAudio(c.follow ?? true);
		expect(morphStatus()).toBe(status);
	});
});

describe('Stop', () => {
	it('takes the blend back to its first keyframe, and leaves a blend without keyframes', () => {
		composition.rings = [newRing('builtin-0'), newRing('builtin-0')];
		createRingMorph(0);
		createRingMorph(1);
		const [animated, fixed] = composition.rings.map((r) => `ring.${r.id}.morphT`);
		keyframes.upsertKeyframeAtTime(animated, 0, 0.3);
		keyframes.setTrackEnabled(fixed, false);
		setRingMorphT(1, 0.6);
		togglePlay();
		scrubTo(0.5);
		expect(composition.rings[0].morphT).toBeGreaterThan(0.3);
		stopAnimation();
		expect(composition.rings.map((r) => r.morphT)).toEqual([0.3, 0.6]);
	});

	it('takes a trimmed blend back to where its track begins', () => {
		composition.rings = [newRing('builtin-0')];
		createRingMorph(0);
		const track = `ring.${composition.rings[0].id}.morphT`;
		keyframes.setTrackInPoint(track, 0.2);
		const atIn = keyframes.sampleParam(track, 0.2)!;
		togglePlay();
		scrubTo(0.7);
		expect(composition.rings[0].morphT).toBeGreaterThan(atIn + 0.1);
		stopAnimation();
		expect(composition.rings[0].morphT).toBeCloseTo(atIn, 6);
	});

	it('takes back a blend moved by scrubbing, and one made while playing', () => {
		composition.rings = [newRing('builtin-0'), newRing('builtin-0')];
		createRingMorph(0);
		scrubTo(0.5);
		stopAnimation();
		expect(composition.rings[0].morphT).toBe(0);

		togglePlay();
		createRingMorph(1);
		scrubTo(0.5);
		expect(composition.rings[1].morphT).toBeGreaterThan(0);
		stopAnimation();
		expect(composition.rings.map((r) => r.morphT)).toEqual([0, 0]);
	});
});

describe('the end of the timeline', () => {
	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
	beforeEach(() => {
		setAnimationLoop(false);
		setAnimationDurationSec(0.4);
	});
	afterEach(() => setAnimationDurationSec(3));

	it('starts over, then comes, when the last audio effect goes off past it', async () => {
		setLayerEnabled('audioBars', true);
		togglePlay();
		await wait(600);
		expect(animationState.progress).toBe(1);
		setLayerEnabled('audioBars', false);
		await wait(100);
		expect(animationState.isPlaying).toBe(true);
		expect(animationState.progress).toBeLessThan(0.7);
		await wait(500);
		expect(animationState.isPlaying).toBe(false);
	});

	it('starts over also when the effect went off in pause', async () => {
		setLayerEnabled('audioBars', true);
		togglePlay();
		await wait(600);
		togglePlay();
		setLayerEnabled('audioBars', false);
		togglePlay();
		await wait(100);
		expect(animationState.isPlaying).toBe(true);
		expect(animationState.progress).toBeLessThan(0.7);
	});

	it('comes as usual while the kaleidoscope leaves the audio out', async () => {
		setLayerEnabled('audioBars', true);
		setLayoutMode('kaleidoscope');
		setFollowAudio(false);
		togglePlay();
		await wait(600);
		expect(animationState.isPlaying).toBe(false);
	});
});

describe('undo', () => {
	it('takes back "combine"', () => {
		history.commit();
		setCombineMorph(true);
		flushSync();
		history.commit();
		history.undo();
		expect(animationState.combineMorph).toBe(false);
	});

	it('an arrival shape made with the morph off turns it on, in one step', () => {
		withoutHistory(() => {
			composition.rings = [newRing('builtin-0')];
			setLayerEnabled('morph', false);
		});
		flushSync();
		history.commit();
		const track = `ring.${composition.rings[0].id}.morphT`;

		createRingMorph(0);
		flushSync();
		history.commit();
		expect(animationState.layers.morph).toBe(true);
		expect(keyframes.tracks[track].enabled).toBe(true);

		history.undo();
		expect(animationState.layers.morph).toBe(false);
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(keyframes.tracks[track]).toBeUndefined();
	});
});

describe('applyRingArrival', () => {
	const values = (id: string) =>
		keyframes.tracks[track(id)]?.keyframes.map((k) => [k.time, k.value]);

	it('starts the morph of a ring without one, in one undo step', () => {
		project([ring('a', 'builtin-0')]);
		withoutHistory(() => setLayerEnabled('morph', false));
		expect(applyRingArrival(0, 'builtin-1')).toBeNull();
		closeStep();
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-1');
		expect(animationState.layers.morph).toBe(true);
		expect(values('a')).toEqual([
			[0, 0],
			[1, 1]
		]);
		expect(keyframes.tracks[track('a')].enabled).toBe(true);

		history.undo();
		flushSync();
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(animationState.layers.morph).toBe(false);
		expect(keyframes.tracks[track('a')]).toBeUndefined();
		expect(history.canUndo).toBe(false);
	});

	it('changes the arrival shape and keeps the keyframes the ring has', () => {
		project([ring('a', 'builtin-0', 'builtin-1')], [], ['a']);
		withoutHistory(() => keyframes.addKeyframe(track('a'), { time: 0.4, value: 0.9 }));
		withoutHistory(() => keyframes.addKeyframe(track('a'), { time: 0.7, value: 0.2 }));
		const before = values('a');
		expect(applyRingArrival(0, 'builtin-5')).toBeNull();
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-5');
		expect(before).toHaveLength(3);
		expect(values('a')).toEqual(before);
	});

	it('so does an arrival shape made from the starting one, also with the track switched off', () => {
		project([ring('a', 'builtin-0', 'builtin-1')], [], ['a']);
		withoutHistory(() => {
			keyframes.addKeyframe(track('a'), { time: 0.4, value: 0.9 });
			keyframes.addKeyframe(track('a'), { time: 0.7, value: 0.2 });
			keyframes.setTrackEnabled(track('a'), false);
			setLayerEnabled('morph', false);
		});
		const before = values('a');
		createRingMorph(0);
		closeStep();
		expect(composition.rings[0].arrivalCurveId).not.toBe('builtin-1');
		expect(before).toHaveLength(3);
		expect(values('a')).toEqual(before);
		expect(keyframes.tracks[track('a')].enabled).toBe(false);
		expect(animationState.layers.morph).toBe(true);

		history.undo();
		flushSync();
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-1');
		expect(values('a')).toEqual(before);
		expect(history.canUndo).toBe(false);
	});

	it('a curve that does not fit changes nothing', () => {
		project([ring('a', 'builtin-0')], [curve('short', 'Due punti', LINE)]);
		withoutHistory(() => setLayerEnabled('morph', false));
		expect(applyRingArrival(0, 'short')).toBe('commands-mismatch');
		closeStep();
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(animationState.layers.morph).toBe(false);
		expect(keyframes.tracks[track('a')]).toBeUndefined();
		expect(history.canUndo).toBe(false);
	});
});
