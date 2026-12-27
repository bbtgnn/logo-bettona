import { afterEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { applyRingArrival, createRingMorph, removeRing, removeRingMorph } from './animation';
import { addRingWithCurve, composition, duplicateRing, reorderRings } from './composition';
import {
	applyCurveToRing,
	deleteCurveWithUndo,
	editLibraryCurve,
	editRingCurveWithNotice,
	importCurveToRing
} from './curve-actions';
import { detachRingCurve, findCurve } from './curve-links';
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
import { pathLibrary, renameEntry } from './path-library';
import { dismissToast, toasts } from './toasts.svelte';

const SEEDS = 12;
// Together they take about a second.
const OPERATIONS = 20;

/** Repeatable random numbers in [0, 1), so a failing seed fails every time (mulberry32). */
function seededRandom(seed: number): () => number {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The tracks that animate something. An empty one is created by just showing a slider. */
const usedTracks = () =>
	Object.fromEntries(
		Object.entries(keyframes.tracks).filter(([, t]) => t.enabled || t.keyframes.length > 0)
	);

/** What is saved of the project: the rings without what playback adds, curves and tracks. */
const projectNow = () =>
	JSON.parse(
		JSON.stringify([composition, pathLibrary.entries, usedTracks()], (key, value) =>
			key === 'wave' || key === 'zoneDrive' ? undefined : value
		)
	);

/** Rings citing a missing curve, and morph tracks left without an arrival shape. */
function brokenLinks(): string[] {
	const broken: string[] = [];
	const tracks = usedTracks();
	for (const { id, curveId, arrivalCurveId } of composition.rings) {
		for (const cited of [curveId, arrivalCurveId]) {
			if (cited !== null && !findCurve(cited)) broken.push(`${id} cites ${cited}`);
		}
		if (arrivalCurveId === null && tracks[track(id)]) broken.push(`${id} has a track`);
	}
	return broken;
}

/** One random operation of the designer on rings and curves; some have no effect. */
function operation(random: () => number): [name: string, run: () => unknown] {
	const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
	const index = Math.floor(random() * composition.rings.length);
	const slot = pick(['shape', 'arrival'] as const);
	const shape = pick([PETAL, WIDE, LINE, THREE_POINTS]);
	const any = pick(pathLibrary.entries);
	const mine = pick(pathLibrary.entries.filter((e) => !e.builtin)) ?? any;
	const operations: Record<string, () => unknown> = {
		'apply a curve': () => applyCurveToRing(index, slot, any.id),
		'import a curve': () => importCurveToRing(index, slot, { name: 'petalo', path: shape }),
		'edit from a ring': () => editRingCurveWithNotice(index, slot, shape),
		'edit in the library': () => editLibraryCurve(mine.id, shape),
		'delete a curve': () => deleteCurveWithUndo(mine),
		detach: () => detachRingCurve(index, slot),
		'rename a curve': () => renameEntry(mine.id, `Curva di ${Math.floor(random() * 1000)}`),
		'add a ring': () => addRingWithCurve(any.id),
		'duplicate a ring': () => duplicateRing(index),
		'create a morph': () =>
			composition.rings[index].arrivalCurveId === null && createRingMorph(index),
		'choose an arrival shape': () => applyRingArrival(index, any.id),
		'remove a morph': () => removeRingMorph(index),
		// One ring always stays: without rings most operations would have nothing to do.
		'remove a ring': () => composition.rings.length > 1 && removeRing(index),
		'reorder the rings': () => reorderRings(index, 0)
	};
	const name = pick(Object.keys(operations));
	return [name, operations[name]];
}

describe('a random session', () => {
	afterEach(() => {
		for (const { id } of toasts.items) dismissToast(id);
	});

	it('undoes and redoes to every state it went through, with every link in place', () => {
		const effective: string[] = [];
		for (let seed = 1; seed <= SEEDS; seed += 1) {
			const random = seededRandom(seed);
			project(
				[ring('a', 'builtin-0', 'builtin-1'), ring('b', 'u1'), ring('c', 'u1', 'u2')],
				[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)],
				['a', 'c']
			);
			const states = [projectNow()];
			const done: string[] = [];
			const at = (moment: string) => `seed ${seed}, ${moment}: ${done.join(', ')}`;

			for (let i = 0; i < OPERATIONS; i += 1) {
				const step = history.latestStepId;
				const [name, run] = operation(random);
				run();
				closeStep();
				done.push(name);
				expect(brokenLinks(), at('after the last of')).toEqual([]);
				if (history.latestStepId === step) continue;
				states.push(projectNow());
				effective.push(name);
			}
			for (const state of states.slice(0, -1).reverse()) {
				expect(history.undo(), at('undoing')).toBe(true);
				flushSync();
				expect(projectNow(), at('undoing')).toEqual(state);
				expect(brokenLinks(), at('undoing')).toEqual([]);
			}
			expect(history.canUndo, at('all undone')).toBe(false);
			for (const state of states.slice(1)) {
				expect(history.redo(), at('redoing')).toBe(true);
				flushSync();
				expect(projectNow(), at('redoing')).toEqual(state);
				expect(brokenLinks(), at('redoing')).toEqual([]);
			}
			expect(history.canRedo, at('all redone')).toBe(false);
		}
		// Every kind of operation really took part.
		expect(new Set(effective).size).toBe(14);
	});
});
