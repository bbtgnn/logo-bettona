import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { animationState, stopAnimation, togglePlay } from './animation';
import { composition, setBaseRadius, setCopies, setRingIncrement } from './composition';
import { drawableRing } from './curve-links';
import { FOUR_RINGS_WITH_MORPH } from './fixtures/saved-projects';
import { PETAL, WIDE, curve, project, ring, track } from './fixtures/curve-project';
import { history } from './history.svelte';
import { keyframes } from './keyframes.svelte';
import { switchLocale } from './locale.svelte';
import { pathLibrary } from './path-library';
import { bettonaRings, clearMark, startFromBettona } from './presets';
import { dismissToast, toasts } from './toasts.svelte';

const library = () => [curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)];
const trackIds = () => Object.keys(keyframes.tracks).sort();
const ringTracks = () => composition.rings.map((r) => track(r.id)).sort();
const messages = () => toasts.items.map((t) => t.message);

beforeEach(() => {
	switchLocale('it');
});
afterEach(() => {
	stopAnimation();
	for (const { id } of toasts.items) dismissToast(id);
});

describe('the Bettona mark', () => {
	it('at rest the Bettona mark looks like June, and Play morphs it to June starting shapes', () => {
		project([]);
		const rings = bettonaRings();
		// June showed its rings at morphT 1: the arrival shapes. Here they are the shapes at rest.
		expect(rings.map((r) => drawableRing(r).templatePath)).toEqual(
			FOUR_RINGS_WITH_MORPH.map((r) => r.secondaryTemplatePath)
		);
		expect(rings.map((r) => drawableRing(r).secondaryTemplatePath)).toEqual(
			FOUR_RINGS_WITH_MORPH.map((r) => r.templatePath)
		);
		expect(rings.map((r) => r.ringHeightOverride)).toEqual([0.2, null, null, null]);
		expect(rings.map((r) => r.color)).toEqual(['#ffffff', '#000000', '#ffffff', '#000000']);
		expect(rings.map((r) => r.morphT)).toEqual([0, 0, 0, 0]);
		expect(new Set(rings.map((r) => r.id)).size).toBe(4);
		expect(bettonaRings()[0].id).not.toBe(rings[0].id);
	});

	it('after loading, the still mark is at rest', () => {
		project([]);
		startFromBettona();
		expect(composition.rings.map((r) => r.morphT)).toEqual([0, 0, 0, 0]);
	});

	it('starting from Bettona sets the four rings, their morphs and the mark settings', () => {
		project([]);
		startFromBettona();
		expect(composition.rings.map((r) => r.curveId)).toEqual([
			'builtin-1',
			'builtin-3',
			'builtin-5',
			'builtin-7'
		]);
		expect(composition.rings.map((r) => r.arrivalCurveId)).toEqual([
			'builtin-0',
			'builtin-2',
			'builtin-4',
			'builtin-6'
		]);
		for (const r of composition.rings) {
			const morph = keyframes.tracks[track(r.id)];
			expect(morph.enabled).toBe(true);
			expect(morph.keyframes.map((k) => [k.time, k.value])).toEqual([
				[0, 0],
				[1, 1]
			]);
		}
		expect(composition).toMatchObject({ copies: 8, baseRadius: 5, ringIncrement: 2 });
	});

	it('loading Bettona over a mark is one undo step with a notice', () => {
		project([ring('a', 'u1', 'u2'), ring('b', 'u2')], library(), ['a']);
		setCopies(12);
		setBaseRadius(7);
		setRingIncrement(3);
		flushSync();
		history.commit();
		const before = $state.snapshot(composition.rings);
		startFromBettona();
		expect(composition.rings).toHaveLength(4);
		expect(messages()).toEqual(['Marchio Bettona caricato']);
		expect(trackIds()).toEqual(ringTracks());

		toasts.items[0].action!.run();
		expect($state.snapshot(composition.rings)).toEqual(before);
		expect(composition).toMatchObject({ copies: 12, baseRadius: 7, ringIncrement: 3 });
		expect(trackIds()).toEqual([track('a')]);
	});

	it('loading Bettona twice leaves the tracks of the four rings only', () => {
		project([]);
		startFromBettona();
		const first = composition.rings.map((r) => r.id);
		startFromBettona();
		expect(composition.rings).toHaveLength(4);
		expect(composition.rings.some((r) => first.includes(r.id))).toBe(false);
		expect(trackIds()).toEqual(ringTracks());
	});
});

describe('clearing the mark', () => {
	it('clearing the mark removes rings and tracks, and Undo brings them back', () => {
		project([ring('a', 'u1', 'u2'), ring('b', 'u2')], library(), ['a']);
		const curves = $state.snapshot(pathLibrary.entries);
		clearMark();
		expect(composition.rings).toEqual([]);
		expect(trackIds()).toEqual([]);
		expect($state.snapshot(pathLibrary.entries)).toEqual(curves);
		expect(messages()).toEqual(['Marchio svuotato']);

		toasts.items[0].action!.run();
		expect(composition.rings.map((r) => r.id)).toEqual(['a', 'b']);
		expect(trackIds()).toEqual([track('a')]);
	});

	it('clearing an empty mark does nothing', () => {
		project([]);
		clearMark();
		expect(toasts.items).toEqual([]);
		expect(history.undo()).toBe(false);
	});

	it('clearing during playback pauses first, so Undo works', () => {
		project([ring('a', 'u1', 'u2')], library(), ['a']);
		togglePlay();
		flushSync();
		clearMark();
		expect(animationState.isPlaying).toBe(false);
		expect(toasts.items[0].action!.available!()).toBe(true);
		toasts.items[0].action!.run();
		expect(composition.rings.map((r) => r.id)).toEqual(['a']);
	});
});
