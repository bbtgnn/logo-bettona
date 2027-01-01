import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import type { Path } from '$lib/types';
import { animationState, applyRingArrival, stopAnimation, togglePlay } from './animation';
import { BUILTIN_CURVES } from './builtin-curves';
import { composition, renameRing, reorderRings } from './composition';
import {
	applyCurveToRing,
	deleteCurveWithUndo,
	editLibraryCurve,
	editRingCurveWithNotice,
	useCurveInNewRing
} from './curve-actions';
import { drawableRing, findCurve } from './curve-links';
import {
	LINE,
	PETAL,
	THREE_POINTS,
	WIDE,
	closeStep,
	curve,
	project,
	ring,
	track
} from './fixtures/curve-project';
import { history } from './history.svelte';
import { keyframes } from './keyframes.svelte';
import { switchLocale } from './locale.svelte';
import { pathLibrary } from './path-library';
import { dismissToast, toasts } from './toasts.svelte';

const messages = () => toasts.items.map((t) => t.message);
const userCurves = () => pathLibrary.entries.filter((e) => !e.builtin).map((e) => e.name);
const library = () => [
	curve('u1', 'Petali', PETAL),
	curve('u2', 'Larga', WIDE),
	curve('u3', 'Tre punti', THREE_POINTS)
];

beforeEach(() => {
	switchLocale('it');
});
afterEach(() => {
	stopAnimation();
	for (const { id } of toasts.items) dismissToast(id);
});

describe('applying a curve', () => {
	it('applying a curve that breaks the morph says so and can be undone', () => {
		project([ring('a', 'u1', 'u2'), ring('b', 'u1', 'u2')], library(), ['a', 'b']);
		renameRing(1, 'Corona');
		expect(applyCurveToRing(1, 'u3')).toBeNull();
		expect(composition.rings[1].arrivalCurveId).toBeNull();
		expect(keyframes.tracks[track('b')]).toBeUndefined();
		expect(messages()).toEqual([
			'Corona ora usa «Tre punti». Forma di arrivo tolta: aveva un altro numero di punti (Corona)'
		]);

		toasts.items[0].action!.run();
		expect(composition.rings[1]).toMatchObject({
			name: 'Corona',
			curveId: 'u1',
			arrivalCurveId: 'u2',
			morphT: 0.5
		});
		expect(keyframes.tracks[track('b')].keyframes).toHaveLength(1);
	});

	it('applying a curve to a ring says so, and Undo takes it back', () => {
		project([ring('a', 'u1', 'u2')], library(), ['a']);
		expect(applyCurveToRing(0, 'u2')).toBeNull();
		expect(composition.rings[0]).toMatchObject({ curveId: 'u2', arrivalCurveId: 'u2' });
		expect(messages()).toEqual(['Anello 1 ora usa «Larga»']);
		expect(toasts.items[0].secondaryAction).toBeUndefined();
		toasts.items[0].action!.run();
		expect(composition.rings[0]).toMatchObject({ curveId: 'u1', arrivalCurveId: 'u2' });
	});

	it('from Tracciati the notice also goes to the ring, wherever it is by then', () => {
		project([ring('a', 'u1'), ring('b', 'u1')], library());
		const opened: number[] = [];
		applyCurveToRing(1, 'u2', (index) => opened.push(index));
		expect(toasts.items[0].secondaryAction!.label).toBe('Vai ad Anelli');
		reorderRings(1, 0);
		toasts.items[0].secondaryAction!.run();
		expect(opened).toEqual([0]);
	});

	it('the same curve again says nothing and is not a step', () => {
		project([ring('a', 'u1', 'u2')], library(), ['a']);
		expect(applyCurveToRing(0, 'u1')).toBeNull();
		expect(toasts.items).toEqual([]);
		expect(history.canUndo).toBe(false);
	});

	it('choosing an arrival shape shows no notice', () => {
		project([ring('a', 'u1', 'u2')], library(), ['a']);
		expect(applyRingArrival(0, 'u1')).toBeNull();
		expect(composition.rings[0]).toMatchObject({ curveId: 'u1', arrivalCurveId: 'u1' });
		expect(toasts.items).toEqual([]);
	});

	it('choosing an arrival shape leaves the animation playing', () => {
		project([ring('a', 'u1', 'u2')], library(), ['a']);
		togglePlay();
		flushSync();
		expect(applyRingArrival(0, 'u1')).toBeNull();
		expect(composition.rings[0].arrivalCurveId).toBe('u1');
		expect(applyRingArrival(0, 'u3')).toBe('commands-mismatch');
		expect(animationState.isPlaying).toBe(true);
		expect(toasts.items).toEqual([]);
	});

	it('a shape that breaks the morph pauses the animation, so the notice can undo it', () => {
		project([ring('a', 'u1', 'u2')], library(), ['a']);
		togglePlay();
		flushSync();
		expect(applyCurveToRing(0, 'u3')).toBeNull();
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(animationState.isPlaying).toBe(false);
		expect(animationState.isPaused).toBe(true);
		toasts.items[0].action!.run();
		expect(composition.rings[0]).toMatchObject({ curveId: 'u1', arrivalCurveId: 'u2' });
		expect(keyframes.tracks[track('a')].keyframes).toHaveLength(1);
	});

	it('a refused curve gives the reason, without a notice or a step', () => {
		project([ring('a', 'u1', 'u2')], library());
		expect(applyRingArrival(0, 'u3')).toBe('commands-mismatch');
		expect(applyCurveToRing(4, 'u3')).toBe('ring-not-found');
		expect(toasts.items).toEqual([]);
		expect(history.canUndo).toBe(false);
	});
});

describe('editing a curve', () => {
	const moved = (i: number): Path => ({ ...PETAL, crds: PETAL.crds.map((c) => c + i) });

	it('a long drag on a base curve makes one copy, one notice and one undo step', () => {
		project([ring('a', 'builtin-0'), ring('b', 'builtin-0')]);
		for (let i = 1; i <= 20; i += 1) {
			expect(editRingCurveWithNotice(0, 'shape', moved(i))).toBeNull();
		}
		expect(userCurves()).toEqual(['Curva 1 (copia)']);
		expect(drawableRing(composition.rings[0]).templatePath).toEqual(moved(20));
		expect(messages()).toEqual([
			'«Curva 1» è una curva di base: Anello 1 ora usa «Curva 1 (copia)»'
		]);
		expect(toasts.items[0].action).toBeUndefined();

		closeStep();
		expect(history.undo()).toBe(true);
		expect(composition.rings.map((r) => r.curveId)).toEqual(['builtin-0', 'builtin-0']);
		expect(findCurve('builtin-0')!.path).toEqual(BUILTIN_CURVES[0].path);
		expect(userCurves()).toEqual([]);
		expect(history.canUndo).toBe(false);
	});

	it('an edit without consequences shows no notice', () => {
		project([ring('a', 'u1', 'u2')], library());
		editLibraryCurve('u1', LINE);
		expect(editRingCurveWithNotice(0, 'arrival', PETAL)).toBeNull();
		expect(findCurve('u1')!.path).toEqual(LINE);
		expect(findCurve('u2')!.path).toEqual(PETAL);
		expect(toasts.items).toEqual([]);
	});

	it('a refused edit gives the reason', () => {
		project([ring('a', 'u1', 'u2')], library());
		expect(editRingCurveWithNotice(0, 'arrival', THREE_POINTS)).toBe('commands-mismatch');
		expect(findCurve('u2')!.path).toEqual(WIDE);
		expect(toasts.items).toEqual([]);
	});

	it.each([
		['in the library', () => editLibraryCurve('u1', THREE_POINTS)],
		['from a ring', () => void editRingCurveWithNotice(2, 'shape', THREE_POINTS)]
	])('an edit %s that breaks morphs names every ring once, without an action', (_label, edit) => {
		project([ring('a', 'u1', 'u2'), ring('b', 'u2', 'u1'), ring('c', 'u1')], library(), ['a', 'b']);
		edit();
		edit();
		expect(messages()).toEqual([
			'Forma di arrivo tolta: aveva un altro numero di punti (Anello 1, Anello 2)'
		]);
		expect(toasts.items[0].action).toBeUndefined();
		closeStep();
		expect(history.undo()).toBe(true);
		expect(composition.rings.map((r) => r.arrivalCurveId)).toEqual(['u2', 'u1', null]);
		expect(Object.keys(keyframes.tracks)).toEqual([track('a'), track('b')]);
		expect(findCurve('u1')!.path).toEqual(PETAL);
	});
});

describe('deleting a curve', () => {
	it('undoing the deletion brings back the curve and the links, without copies', () => {
		project([ring('a', 'u1'), { ...ring('b', 'u2', 'u1'), name: 'Corona' }], library(), ['b']);
		deleteCurveWithUndo(findCurve('u1')!);
		expect(userCurves()).toEqual(['Larga', 'Tre punti', 'Petali (copia)', 'Petali (copia) 2']);
		expect(messages()).toEqual(['Curva «Petali» eliminata. Copia propria per: Anello 1, Corona']);

		toasts.items[0].action!.run();
		expect(userCurves()).toEqual(['Petali', 'Larga', 'Tre punti']);
		expect(composition.rings[0].curveId).toBe('u1');
		expect(composition.rings[1]).toMatchObject({
			curveId: 'u2',
			arrivalCurveId: 'u1',
			morphT: 0.5
		});
		expect(keyframes.tracks[track('b')].keyframes).toHaveLength(1);
	});

	it('names a ring once when the curve was both of its shapes', () => {
		project([ring('a', 'u1', 'u1')], library());
		deleteCurveWithUndo(findCurve('u1')!);
		expect(messages()).toEqual(['Curva «Petali» eliminata. Copia propria per: Anello 1']);
	});

	it('deleting an unused curve only says it is gone', () => {
		project([ring('a', 'u1')], library());
		deleteCurveWithUndo(findCurve('u3')!);
		expect(userCurves()).toEqual(['Petali', 'Larga']);
		expect(messages()).toEqual(['Curva «Tre punti» eliminata']);
		toasts.items[0].action!.run();
		expect(findCurve('u3')).not.toBeNull();
	});

	it('deleting a base curve does nothing: no notice, and playback goes on', () => {
		project([ring('a', 'builtin-0')]);
		togglePlay();
		deleteCurveWithUndo(findCurve('builtin-0')!);
		expect(findCurve('builtin-0')).not.toBeNull();
		expect(toasts.items).toEqual([]);
		expect(animationState.isPlaying).toBe(true);
	});
});

describe('using a curve in a new ring', () => {
	it('a curve used in a new ring is one undo step with a notice', () => {
		project([], library());
		const curves = pathLibrary.entries.length;
		useCurveInNewRing('builtin-0', () => {});
		expect(composition.rings.map((r) => r.curveId)).toEqual(['builtin-0']);
		expect(messages()).toEqual(['Anello 1 creato']);

		toasts.items[0].action!.run();
		expect(composition.rings).toEqual([]);
		expect(pathLibrary.entries).toHaveLength(curves);
		expect(history.undo()).toBe(false);
	});

	it('the second action opens the ring it created', () => {
		project([ring('a', 'u1'), ring('b', 'u2')], library());
		const opened: number[] = [];
		useCurveInNewRing('u3', (index) => opened.push(index));
		expect(messages()).toEqual(['Anello 3 creato']);
		expect(toasts.items[0].secondaryAction!.label).toBe('Vai ad Anelli');
		toasts.items[0].secondaryAction!.run();
		expect(opened).toEqual([2]);
	});

	it('pauses playback before creating, so Undo works', () => {
		project([ring('a', 'u1')], library());
		togglePlay();
		flushSync();
		useCurveInNewRing('u2', () => {});
		expect(animationState.isPlaying).toBe(false);
		expect(toasts.items[0].action!.available!()).toBe(true);
		toasts.items[0].action!.run();
		expect(composition.rings.map((r) => r.id)).toEqual(['a']);
	});

	it('Go to Rings follows the ring it made when the rings move', () => {
		project([ring('a', 'u1'), ring('b', 'u2')], library());
		const opened: number[] = [];
		useCurveInNewRing('u3', (index) => opened.push(index));
		const made = composition.rings[2];
		composition.rings = [made, composition.rings[0], composition.rings[1]];
		toasts.items[0].secondaryAction!.run();
		expect(opened).toEqual([0]);
	});

	it('Go to Rings is offered only while the ring it made exists', () => {
		project([ring('a', 'u1')], library());
		useCurveInNewRing('u2', () => {});
		const go = toasts.items[0].secondaryAction!;
		expect(go.available!()).toBe(true);
		expect(history.undo()).toBe(true);
		expect(go.available!()).toBe(false);
	});
});
