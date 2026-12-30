import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { removeRing } from './animation';
import { composition, isRingExpanded, reorderRings, setRingExpanded, uiState } from './composition';
import { history } from './history.svelte';
import {
	highlightedRingId,
	hoverRing,
	openRingFromCanvas,
	openRings,
	selectRing,
	selection
} from './selection.svelte';
import { closeStep, project } from './fixtures/curve-project';
import { encodeEnvelope } from './persisted-codec';
import type { Ring } from '$lib/types';

function ring(id: string): Ring {
	return { id, color: '#000', curveId: 'builtin-0', arrivalCurveId: null, morphT: 0 };
}

describe('ring selection', () => {
	beforeEach(() => {
		composition.rings = [ring('a'), ring('b')];
		selectRing(null);
		hoverRing(null);
		uiState.expandedRings = {};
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
		expect(isRingExpanded('b')).toBe(true);
		expect(isRingExpanded('a')).toBe(false);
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

describe('open cards', () => {
	const open = () => composition.rings.filter((r) => isRingExpanded(r.id)).map((r) => r.id);

	beforeEach(() => {
		project(['a', 'b', 'c', 'd'].map(ring));
		uiState.expandedRings = {};
		selectRing(null);
	});

	it('follow their ring when the order changes, and when that is undone', () => {
		setRingExpanded('b', true);
		reorderRings(1, 3);
		closeStep();
		expect(composition.rings.map((r) => r.id)).toEqual(['a', 'c', 'd', 'b']);
		expect(open()).toEqual(['b']);
		history.undo();
		expect(composition.rings.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
		expect(open()).toEqual(['b']);
	});

	it('stay with their rings when another is deleted, which comes back as it was', () => {
		setRingExpanded('a', true);
		setRingExpanded('c', true);
		removeRing(0);
		closeStep();
		expect(open()).toEqual(['c']);
		history.undo();
		expect(open()).toEqual(['a', 'c']);
	});

	it('of rings that are gone are forgotten at the next change', () => {
		setRingExpanded('a', true);
		removeRing(0);
		setRingExpanded('b', true);
		setRingExpanded('c', true);
		setRingExpanded('c', false);
		expect(uiState.expandedRings).toEqual({ b: true });
	});

	it('several can be opened together: the first ring is selected', () => {
		openRings(['c', 'b']);
		expect(open()).toEqual(['b', 'c']);
		expect(selection.selectedId).toBe('c');
	});

	it('saved by position in an earlier version start closed', async () => {
		const saved = localStorage.getItem('composition-ui');
		localStorage.setItem(
			'composition-ui',
			encodeEnvelope(1, JSON.stringify({ expandedRings: { 0: true, 2: true } }))
		);
		try {
			const fresh = `./composition.ts?fresh=cards`;
			const earlier: typeof import('./composition') = await import(/* @vite-ignore */ fresh);
			expect(earlier.uiState.expandedRings).toEqual({});
			expect(composition.rings.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
		} finally {
			if (saved === null) localStorage.removeItem('composition-ui');
			else localStorage.setItem('composition-ui', saved);
		}
	});
});
