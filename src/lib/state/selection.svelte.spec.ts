import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { composition, isRingExpanded, setRingExpanded } from './composition';
import { history } from './history.svelte';
import {
	highlightedRingId,
	hoverRing,
	openRingFromCanvas,
	selectRing,
	selection
} from './selection.svelte';
import type { Ring } from '$lib/types';

function ring(id: string): Ring {
	return { id, color: '#000', curveId: 'builtin-0', arrivalCurveId: null, morphT: 0 };
}

describe('ring selection', () => {
	beforeEach(() => {
		composition.rings = [ring('a'), ring('b')];
		selectRing(null);
		hoverRing(null);
		setRingExpanded(0, false);
		setRingExpanded(1, false);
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

	it('opening from the canvas selects the ring and opens its card', () => {
		openRingFromCanvas('b');
		expect(selection.selectedId).toBe('b');
		expect(isRingExpanded(1)).toBe(true);
		expect(isRingExpanded(0)).toBe(false);
	});

	it('opening nothing from the canvas deselects', () => {
		selectRing('a');
		openRingFromCanvas(null);
		expect(selection.selectedId).toBeNull();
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
