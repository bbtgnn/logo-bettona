import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { removeRing } from './animation';
import { composition, reorderRings } from './composition';
import { history } from './history.svelte';
import {
	editPoints,
	highlightedRingId,
	hoverRing,
	openRing,
	openRingFromCanvas,
	selectRing,
	selection,
	startAdding,
	target,
	tryCurve
} from './selection.svelte';
import { closeStep, project } from './fixtures/curve-project';
import type { Ring } from '$lib/types';

function ring(id: string): Ring {
	return { id, color: '#000', curveId: 'builtin-0', arrivalCurveId: null, morphT: 0 };
}

describe('ring selection', () => {
	beforeEach(() => {
		composition.rings = [ring('a'), ring('b')];
		selectRing(null);
		hoverRing(null);
	});

	it('highlights the selected ring', () => {
		selectRing('b');
		expect(highlightedRingId()).toBe('b');
	});

	it('prefers the hovered ring over the selected one', () => {
		selectRing('a');
		hoverRing('b');
		expect(highlightedRingId()).toBe('b');
		hoverRing(null);
		expect(highlightedRingId()).toBe('a');
	});

	it('ignores an id that is no longer a ring', () => {
		selectRing('b');
		composition.rings = [composition.rings[0]];
		expect(highlightedRingId()).toBeNull();
	});

	it('opening from the canvas selects the ring and asks for its row', () => {
		const before = selection.openings;
		openRingFromCanvas('b');
		expect(selection.selectedId).toBe('b');
		expect(selection.openings).toBe(before + 1);
	});

	it('opening nothing from the canvas deselects', () => {
		selectRing('a');
		openRingFromCanvas(null);
		expect(selection.selectedId).toBeNull();
	});

	it('the points editor goes to the ring pressed on the canvas, and stays when none is', () => {
		selectRing('a');
		editPoints(true);
		openRingFromCanvas('b');
		expect(selection).toMatchObject({ selectedId: 'b', editing: true });
		openRingFromCanvas(null);
		expect(selection).toMatchObject({ selectedId: 'b', editing: true });
		editPoints(false);
		openRingFromCanvas(null);
		expect(selection).toMatchObject({ selectedId: null, editing: false });
	});

	it('the points editor ends when something else is chosen', () => {
		for (const choose of [() => selectRing('b'), () => selectRing(null), startAdding]) {
			selectRing('a');
			editPoints(true);
			choose();
			expect(selection.editing).toBe(false);
		}
	});

	it('selecting and hovering add no undo step', () => {
		flushSync();
		history.commit();
		const before = history.latestStepId;
		selectRing('a');
		hoverRing('b');
		openRingFromCanvas('b');
		flushSync();
		history.commit();
		expect(history.latestStepId).toBe(before);
	});

	it('a hovered ring that is gone does not hide the selection', () => {
		selectRing('a');
		hoverRing('gone');
		expect(highlightedRingId()).toBe('a');
	});
});

describe('what the designer works on', () => {
	beforeEach(() => {
		project(['a', 'b', 'c'].map(ring));
		selectRing(null);
	});

	it('is the whole mark, until a ring is chosen', () => {
		expect(target()).toBeNull();
		openRing('b');
		expect(target()).toEqual({ kind: 'existing', index: 1 });
		selectRing(null);
		expect(target()).toBeNull();
	});

	it('follows the ring when it moves, and comes back with it after Undo', () => {
		selectRing('a');
		reorderRings(0, 2);
		expect(target()).toEqual({ kind: 'existing', index: 2 });
		closeStep();
		removeRing(2);
		closeStep();
		expect(target()).toBeNull();
		history.undo();
		expect(target()).toEqual({ kind: 'existing', index: 2 });
	});

	it('is a new ring while adding, until something else is chosen', () => {
		selectRing('a');
		startAdding();
		expect(target()).toEqual({ kind: 'new' });
		expect(selection.selectedId).toBeNull();
		selectRing(null);
		expect(target()).toBeNull();
		startAdding();
		selectRing('b');
		expect(target()).toEqual({ kind: 'existing', index: 1 });
	});

	it('is a new ring when there are none', () => {
		composition.rings = [];
		expect(target()).toEqual({ kind: 'new' });
	});

	it('choosing forgets the curve that was being tried', () => {
		for (const choose of [() => selectRing('a'), () => selectRing('a'), startAdding]) {
			tryCurve('builtin-1');
			choose();
			expect(selection.triedCurveId).toBeNull();
		}
	});
});
