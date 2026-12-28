import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { Composition, PathLibrary } from '$lib/types';
import {
	animationState,
	pauseAnimation,
	setAnimationDurationSec,
	setAnimationLoop,
	stopAnimation,
	togglePlay
} from './animation';
import { composition } from './composition';
import { applyCurveToRing, editRingCurveWithNotice } from './curve-actions';
import { addRingCurve, drawableComposition, findCurve } from './curve-links';
import { LINE, PETAL, WIDE, closeStep, curve, project, ring } from './fixtures/curve-project';
import { history, withoutHistory } from './history.svelte';
import { addCurve, pathLibrary } from './path-library';
import { dismissToast, toasts } from './toasts.svelte';

const savedLibrary = (): PathLibrary => JSON.parse(localStorage.getItem('path-library')!).data;
const savedComposition = (): Composition => JSON.parse(localStorage.getItem('composition')!).data;

/** What another tab does: its value is in storage, and the event tells this tab. */
function otherTabWrites(key: 'path-library' | 'composition', data: object) {
	const newValue = JSON.stringify({ $version: 2, data });
	localStorage.setItem(key, newValue);
	window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
	flushSync();
}
function otherTabRemoves(id: string) {
	const { entries } = $state.snapshot(pathLibrary);
	otherTabWrites('path-library', { entries: entries.filter((e) => e.id !== id) });
}

function play() {
	togglePlay();
	flushSync();
}
const missingCurves = (c: Composition, library: PathLibrary) =>
	c.rings
		.flatMap((r) => [r.curveId, r.arrivalCurveId])
		.filter((id) => id !== null && !library.entries.some((e) => e.id === id));
/** Every link leads to a curve, here and in what is saved. */
function expectNothingMissing() {
	flushSync();
	expect(missingCurves(composition, pathLibrary)).toEqual([]);
	expect(missingCurves(savedComposition(), savedLibrary())).toEqual([]);
}

const library = () => [curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)];

afterEach(() => {
	stopAnimation();
	flushSync();
	for (const { id } of toasts.items) dismissToast(id);
});

describe('after undo', () => {
	/** A curve created as a step, then chosen as arrival shape while playing: not a step. */
	function arrivalChosenWhilePlaying(): string {
		project([ring('a', 'u1', 'u2')], library());
		const { id } = addCurve({ name: 'Nuova', path: LINE });
		closeStep();
		play();
		expect(applyCurveToRing(0, 'arrival', id)).toBeNull();
		flushSync();
		pauseAnimation();
		flushSync();
		return id;
	}

	it('a curve chosen while playing stays when the step that made it is undone', () => {
		const id = arrivalChosenWhilePlaying();
		expect(history.undo()).toBe(true);
		expectNothingMissing();
		expect(composition.rings[0].arrivalCurveId).toBe(id);
		expect(findCurve(id)).toMatchObject({ name: 'Nuova', path: LINE });
		expect(drawableComposition().rings[0].secondaryTemplatePath).toEqual(LINE);
		// Putting the curve back is not a step, and what was undone can still be redone.
		expect(history.commit()).toBeNull();
		expect(history.canUndo).toBe(false);
		expect(history.canRedo).toBe(true);
	});

	it('redo still ends in the redone state', () => {
		const id = arrivalChosenWhilePlaying();
		const before = JSON.stringify([composition, pathLibrary]);
		history.undo();
		flushSync();
		expect(history.redo()).toBe(true);
		flushSync();
		expect(JSON.stringify([composition, pathLibrary])).toBe(before);
		expect(findCurve(id)).not.toBeNull();
		expect(history.canRedo).toBe(false);
		expect(history.undo()).toBe(true);
		expectNothingMissing();
	});

	it('a copy another tab gave to a second ring stays', () => {
		project([ring('a', 'builtin-0'), ring('b', 'builtin-2')]);
		editRingCurveWithNotice(0, 'shape', PETAL);
		closeStep();
		const copy = composition.rings[0].curveId!;
		const remote = $state.snapshot(composition) as Composition;
		remote.rings[1].curveId = copy;
		otherTabWrites('composition', remote);

		expect(history.undo()).toBe(true);
		expectNothingMissing();
		expect(composition.rings.map((r) => r.curveId)).toEqual(['builtin-0', copy]);
		expect(drawableComposition().rings[1].templatePath).toEqual(PETAL);
		expect(history.redo()).toBe(true);
		expectNothingMissing();
		expect(composition.rings.map((r) => r.curveId)).toEqual([copy, copy]);
	});

	it('a curve another tab deleted once unused comes back with the ring that used it', () => {
		project([ring('a', 'u1')], library());
		applyCurveToRing(0, 'shape', 'u2');
		closeStep();
		otherTabRemoves('u1');
		expect(findCurve('u1')).toBeNull();

		expect(history.undo()).toBe(true);
		expectNothingMissing();
		expect(composition.rings[0].curveId).toBe('u1');
		expect(findCurve('u1')).toMatchObject({ name: 'Petali', path: PETAL });
		expect(history.redo()).toBe(true);
		expect(composition.rings[0].curveId).toBe('u2');
	});

	it('redo brings back a curve another tab deleted in the meantime', () => {
		project([ring('a', 'u1')], library());
		applyCurveToRing(0, 'shape', 'u2');
		closeStep();
		history.undo();
		otherTabRemoves('u2');
		expect(history.redo()).toBe(true);
		expectNothingMissing();
		expect(composition.rings[0].curveId).toBe('u2');
	});
});

describe('when playback ends', () => {
	/** An arrival shape imported while playing, lost when another tab writes its library. */
	function importedArrivalOverwritten(): string {
		project([ring('a', 'u1', 'u2')], library());
		closeStep();
		const others = $state.snapshot(pathLibrary);
		play();
		expect(addRingCurve(0, 'arrival', { name: 'petalo', path: LINE }).ok).toBe(true);
		flushSync();
		const id = composition.rings[0].arrivalCurveId!;
		others.entries = others.entries.map((e) => (e.id === 'u1' ? { ...e, name: 'Foglie' } : e));
		otherTabWrites('path-library', others);
		expect(findCurve(id)).toBeNull();
		return id;
	}

	it.each([
		['pause', () => pauseAnimation()],
		['stop', () => stopAnimation()],
		// The page flushes its held changes while the animation is still playing.
		['the page closing', () => void window.dispatchEvent(new PageTransitionEvent('pagehide'))]
	])('an imported curve overwritten by another tab comes back (%s)', (_label, end) => {
		const id = importedArrivalOverwritten();
		end();
		expectNothingMissing();
		expect(findCurve(id)).toMatchObject({ name: 'petalo', path: LINE });
		expect(findCurve('u1')!.name).toBe('Foglie');
		expect(history.commit()).toBeNull();
		expect(history.canUndo).toBe(false);
	});

	it('an imported curve comes back when the timeline reaches its end', async () => {
		const { durationSec } = animationState;
		// Not steps: `project` undoes everything first.
		withoutHistory(() => {
			setAnimationDurationSec(0.2);
			setAnimationLoop(false);
		});
		try {
			const id = importedArrivalOverwritten();
			await vi.waitFor(() => expect(animationState.isPlaying).toBe(false), 3000);
			expectNothingMissing();
			expect(findCurve(id)).not.toBeNull();
		} finally {
			setAnimationDurationSec(durationSec);
			setAnimationLoop(true);
		}
	});

	it('the steps that can be redone stay', () => {
		project([ring('a', 'u1', 'u2')], library());
		addCurve({ name: 'Nuova', path: LINE });
		closeStep();
		history.undo();
		flushSync();
		play();
		addRingCurve(0, 'arrival', { name: 'petalo', path: LINE });
		flushSync();
		otherTabRemoves(composition.rings[0].arrivalCurveId!);
		pauseAnimation();
		expectNothingMissing();
		expect(history.canRedo).toBe(true);
	});

	it('a curve deleted in another tab, its rings moved to copies, stays deleted', () => {
		project([ring('a', 'u1'), ring('b', 'u1')], library());
		closeStep();
		play();
		const entries = $state.snapshot(pathLibrary.entries).filter((e) => e.id !== 'u1');
		const copies = [curve('c1', 'Petali (copia)', PETAL), curve('c2', 'Petali (copia) 2', PETAL)];
		const remote = $state.snapshot(composition) as Composition;
		remote.rings = [ring('a', 'c1'), ring('b', 'c2')];
		otherTabWrites('path-library', { entries: [...entries, ...copies] });
		// Between the two events the rings cite a curve that is gone: nothing is put back.
		expect(findCurve('u1')).toBeNull();
		otherTabWrites('composition', remote);
		pauseAnimation();
		expectNothingMissing();
		expect(findCurve('u1')).toBeNull();
		expect(savedLibrary().entries.some((e) => e.id === 'u1')).toBe(false);
	});
});
