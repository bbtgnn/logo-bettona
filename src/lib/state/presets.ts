import { m } from '$lib/paraglide/messages';
import type { Ring } from '$lib/types';
import { refreshPreview } from './animation';
import {
	composition,
	setBaseRadius,
	setCopies,
	setRingHeight,
	setRingIncrement
} from './composition';
import { keyframes } from './keyframes.svelte';
import { newRingId } from './ring-id';
import { withUndoNotice } from './undo-toast';

/**
 * The Bettona mark of June, from the inside out, with alternating colours and a thicker
 * innermost ring. June showed each ring at the end of its morph: those shapes (base
 * curves 2, 4, 6, 8) are the ones at rest here, and Play morphs them to curves 1, 3, 5, 7.
 */
const BETTONA = [
	{ curveId: 'builtin-1', arrivalCurveId: 'builtin-0', ringHeightOverride: 0.2, color: '#ffffff' },
	{ curveId: 'builtin-3', arrivalCurveId: 'builtin-2', ringHeightOverride: null, color: '#000000' },
	{ curveId: 'builtin-5', arrivalCurveId: 'builtin-4', ringHeightOverride: null, color: '#ffffff' },
	{ curveId: 'builtin-7', arrivalCurveId: 'builtin-6', ringHeightOverride: null, color: '#000000' }
] as const;

const BETTONA_SETTINGS = { copies: 8, baseRadius: 5, ringIncrement: 2, ringHeight: 0.12 };

/** The rings of the Bettona mark, with new ids at each call. */
export function bettonaRings(): Ring[] {
	return BETTONA.map((ring) => ({ ...ring, id: newRingId(), morphT: 0 }));
}

/** Takes the rings away with their tracks: what removing each ring does. */
function removeAllRings(): void {
	for (const ring of composition.rings) keyframes.deleteTracksForRing(ring.id);
	composition.rings = [];
}

/**
 * Each ring's morph plays from start to arrival, as `createRingMorph` sets it. The tracks
 * are made by their keyframes, inside the step (`ensureTrack` would make them outside the
 * history, and Undo would leave them behind, empty).
 */
function animateMorphs(rings: Ring[]): void {
	for (const ring of rings) {
		const id = `ring.${ring.id}.morphT`;
		keyframes.addKeyframe(id, { time: 0, value: 0, interp: 'bezier' });
		keyframes.addKeyframe(id, { time: 1, value: 1, interp: 'bezier' });
		keyframes.setTrackEnabled(id, true);
	}
}

/** Replaces the mark with the Bettona mark: one undo step, with a notice. */
export function startFromBettona(): void {
	withUndoNotice(() => {
		removeAllRings();
		const rings = bettonaRings();
		composition.rings = rings;
		setCopies(BETTONA_SETTINGS.copies);
		setBaseRadius(BETTONA_SETTINGS.baseRadius);
		setRingIncrement(BETTONA_SETTINGS.ringIncrement);
		setRingHeight(BETTONA_SETTINGS.ringHeight);
		animateMorphs(rings);
		refreshPreview();
		return m.toast_bettona_loaded();
	});
}

/** Takes every ring away, with its animation; the library stays. One undo step. */
export function clearMark(): void {
	if (composition.rings.length === 0) return;
	withUndoNotice(() => {
		removeAllRings();
		refreshPreview();
		return m.toast_mark_cleared();
	});
}
