import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	createRingMorph,
	morphStatus,
	scrubTo,
	setCombineMorph,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from './animation.svelte';
import { composition, newRing, setRingMorphT } from './composition';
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
