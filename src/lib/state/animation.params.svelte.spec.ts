import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import type { AnimatableParam } from './animatable-params';
import {
	addKeyframeAt,
	animatableGroups,
	animateParam,
	animationState,
	changeParam,
	getAllAnimatableParams,
	playProblem,
	scrubTo,
	setCombineMorph,
	setLayerEnabled,
	stopAnimation
} from './animation.svelte';
import { composition } from './composition';
import { closeStep, project, ring } from './fixtures/curve-project';
import { history, withoutHistory } from './history.svelte';
import { kaleidoscope, setFollowAudio, setGlobalRotation, setSectors } from './kaleidoscope.svelte';
import { keyframes } from './keyframes.svelte';
import { setLayoutMode } from './layout.svelte';
import { switchLocale } from './locale.svelte';

const ROTATION = 'kaleidoscope.globalRotation';
const SECTORS = 'kaleidoscope.sectors';
const param = (id: string) => getAllAnimatableParams().find((p) => p.id === id)!;
const values = (id: string) => keyframes.tracks[id]?.keyframes.map((k) => [k.time, k.value]);

function reset() {
	stopAnimation();
	switchLocale('en');
	// First: it undoes every step there is.
	project([ring('a', 'builtin-0', 'builtin-1'), ring('b', 'builtin-0')]);
	withoutHistory(() => {
		setLayerEnabled('morph', true);
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setFollowAudio(true);
		setLayoutMode('single');
		setGlobalRotation(0);
		setSectors(8);
	});
}
beforeEach(reset);
afterEach(reset);

describe('animatableGroups', () => {
	const hidden = () => Object.fromEntries(animatableGroups().map((g) => [g.id, g.hidden]));

	it('lists every parameter by group, in the order of the timeline', () => {
		composition.rings[1].waveConfig = { crests: 2, amplitudeGain: 0.4, phaseSpeed: 1 };
		const groups = animatableGroups();
		expect(groups.map((g) => [g.id, g.params.length])).toEqual([
			['morph', 1],
			['kaleidoscope', 8],
			['audioBars', 5],
			['audioZones', 3],
			['ringWave', 3]
		]);
		expect(getAllAnimatableParams()).toHaveLength(20);
		expect(getAllAnimatableParams().map((p) => p.id)).toEqual(
			groups.flatMap((g) => g.params.map((p) => p.id))
		);
	});

	it('has no group for the wave of single rings while no ring has its own', () => {
		expect(animatableGroups().map((g) => g.id)).not.toContain('ringWave');
	});

	it('says that an audio effect holds the morph back, until the two are combined', () => {
		setLayerEnabled('audioBars', true);
		try {
			expect(hidden().morph).toBe('morph-held');
			setCombineMorph(true);
			expect(hidden().morph).toBeNull();
			setCombineMorph(false);
			// A kaleidoscope that does not follow the audio leaves the morph awake.
			setLayoutMode('kaleidoscope');
			setFollowAudio(false);
			expect(hidden().morph).toBeNull();
		} finally {
			setFollowAudio(true);
			setCombineMorph(false);
			setLayerEnabled('audioBars', false);
		}
	});

	it('says why a change would not show', () => {
		expect(hidden()).toEqual({
			morph: null,
			kaleidoscope: 'layout',
			audioBars: 'effect-off',
			audioZones: 'effect-off'
		});
		setLayerEnabled('morph', false);
		expect(hidden().morph).toBe('effect-off');
		composition.rings = [ring('b', 'builtin-0')];
		expect(hidden().morph).toBe('no-arrival');

		composition.rings[0].waveConfig = { crests: 2, amplitudeGain: 0.4, phaseSpeed: 1 };
		expect(hidden().ringWave).toBe('effect-off');
		setLayerEnabled('audioBars', true);
		expect(hidden()).toMatchObject({ audioBars: null, ringWave: null, audioZones: 'effect-off' });
		setLayoutMode('kaleidoscope');
		expect(hidden()).toMatchObject({ kaleidoscope: null, audioBars: null });
		setFollowAudio(false);
		expect(hidden()).toMatchObject({
			kaleidoscope: null,
			audioBars: 'audio-left-out',
			ringWave: 'audio-left-out',
			audioZones: 'effect-off'
		});
	});

	it('names the kaleidoscope as the owner of its parameters', () => {
		expect(param(ROTATION)).toMatchObject({
			label: 'Global rotation',
			ownerName: 'Kaleidoscope',
			paramName: 'Global rotation'
		});
	});
});

describe('animateParam', () => {
	it('makes the track with a keyframe of the current value at the playhead, in one step', () => {
		withoutHistory(() => setGlobalRotation(120));
		scrubTo(0.4);
		closeStep();
		const id = animateParam(param(ROTATION));
		closeStep();
		expect(keyframes.tracks[ROTATION].enabled).toBe(true);
		expect(values(ROTATION)).toEqual([[0.4, 120]]);
		expect(id).toBe(keyframes.tracks[ROTATION].keyframes[0].id);

		history.undo();
		flushSync();
		expect(keyframes.tracks[ROTATION]?.enabled ?? false).toBe(false);
		expect(values(ROTATION) ?? []).toEqual([]);
		expect(history.canUndo).toBe(false);
	});

	it('only turns on a track that has keyframes, and shows its value', () => {
		keyframes.addKeyframe(ROTATION, { time: 0, value: 10 });
		keyframes.addKeyframe(ROTATION, { time: 1, value: 20 });
		expect(animateParam(param(ROTATION))).toBeNull();
		expect(keyframes.tracks[ROTATION].enabled).toBe(true);
		expect(values(ROTATION)).toEqual([
			[0, 10],
			[1, 20]
		]);
		expect(kaleidoscope.globalRotation).toBe(10);
	});
});

describe('addKeyframeAt', () => {
	function rise(p: AnimatableParam, interp: 'linear' | 'hold' = 'linear') {
		const first = keyframes.addKeyframe(p.id, { time: 0, value: p.min, interp });
		keyframes.addKeyframe(p.id, { time: 1, value: p.max });
		keyframes.setTrackEnabled(p.id, true);
		return first;
	}

	it('takes the value the track has there', () => {
		const p = param('ring.a.morphT');
		rise(p);
		addKeyframeAt(p, 0.5);
		expect(values(p.id)).toEqual([
			[0, 0],
			[0.5, 0.5],
			[1, 1]
		]);
	});

	it('goes on as the keyframe before it does', () => {
		const p = param('ring.a.morphT');
		rise(p, 'hold');
		const id = addKeyframeAt(p, 0.5);
		expect(keyframes.tracks[p.id].keyframes.find((k) => k.id === id)).toMatchObject({
			value: 0,
			interp: 'hold'
		});
	});

	it('gives back the keyframe that is already at that instant', () => {
		const p = param('ring.a.morphT');
		const first = rise(p);
		expect(addKeyframeAt(p, 0)).toBe(first);
		expect(values(p.id)).toHaveLength(2);
	});

	it('takes the parameter as it is where the track has no value', () => {
		setGlobalRotation(7);
		addKeyframeAt(param(ROTATION), 0.3);
		expect(values(ROTATION)).toEqual([[0.3, 7]]);
	});

	it('takes a value out of a trimmed part too, and a value the parameter can have', () => {
		const p = param(SECTORS);
		rise(p);
		keyframes.setTrackOutPoint(p.id, 0.4);
		addKeyframeAt(p, 0.5);
		addKeyframeAt(p, 0.27);
		expect(values(p.id)).toEqual([
			[0, 4],
			[0.27, 8],
			[0.5, 14],
			[1, 24]
		]);
	});
});

it('a keyframe of the crests, of every ring or of one, is a whole number', () => {
	composition.rings[1].waveConfig = { crests: 2, amplitudeGain: 0.4, phaseSpeed: 1 };
	for (const id of ['audioBars.waveCrests', 'ring.b.wave.crests']) {
		keyframes.addKeyframe(id, { time: 0, value: 2 });
		keyframes.addKeyframe(id, { time: 1, value: 5 });
		keyframes.setTrackEnabled(id, true);
		addKeyframeAt(param(id), 0.5);
		expect(values(id)![1]).toEqual([0.5, 4]);
	}
});

describe('changeParam', () => {
	it('writes the keyframe at the playhead when the parameter is animated', () => {
		animateParam(param(ROTATION));
		scrubTo(0.4);
		changeParam(param(ROTATION), 90);
		expect(values(ROTATION)).toEqual([
			[0, 0],
			[0.4, 90]
		]);
		expect(kaleidoscope.globalRotation).toBe(90);
		expect(animationState.progress).toBe(0.4);
	});

	it('changes the parameter too, where the track is cut and does not drive it', () => {
		keyframes.addKeyframe(ROTATION, { time: 0, value: 10 });
		keyframes.addKeyframe(ROTATION, { time: 1, value: 20 });
		keyframes.setTrackEnabled(ROTATION, true);
		keyframes.setTrackInPoint(ROTATION, 0.5);
		scrubTo(0.2);
		changeParam(param(ROTATION), 90);
		expect(kaleidoscope.globalRotation).toBe(90);
	});

	it('changes the parameter itself when it is not', () => {
		changeParam(param(ROTATION), 90);
		expect(kaleidoscope.globalRotation).toBe(90);
		expect(values(ROTATION) ?? []).toEqual([]);
	});
});

describe('playProblem', () => {
	function animated(id: string, count: number) {
		for (let i = 0; i < count; i++) keyframes.addKeyframe(id, { time: i, value: i });
		keyframes.setTrackEnabled(id, true);
	}

	it('is that nothing moves, when no parameter and no audio effect does', () => {
		expect(playProblem()).toBe('nothing');
	});

	it('is that one keyframe does not move, until there is another', () => {
		animated('ring.a.morphT', 1);
		expect(playProblem()).toBe('one-keyframe');
		keyframes.addKeyframe('ring.a.morphT', { time: 1, value: 1 });
		expect(playProblem()).toBeNull();
	});

	it('does not count a track that is off, or that would not show', () => {
		animated('ring.a.morphT', 2);
		animated(ROTATION, 2);
		setLayerEnabled('morph', false);
		expect(playProblem()).toBe('nothing');
		setLayoutMode('kaleidoscope');
		expect(playProblem()).toBeNull();
		keyframes.setTrackEnabled(ROTATION, false);
		expect(playProblem()).toBe('nothing');
	});

	it('is none while an audio effect shows', () => {
		setLayerEnabled('audioBars', true);
		expect(playProblem()).toBeNull();
		setLayoutMode('kaleidoscope');
		setFollowAudio(false);
		expect(playProblem()).toBe('nothing');
	});
});
