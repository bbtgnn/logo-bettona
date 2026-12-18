import type { PathLibraryEntry } from '$lib/types';
import { composition } from './composition';
import { onStepPutBack } from './history.svelte';
import { pathLibrary } from './path-library';

/**
 * A ring never stays without the curve it cites. Undo, and the end of playback (whose
 * changes are in no step), can leave a link to a curve that this or another tab has
 * removed: the curve then goes back into the library as it was last seen here. Other
 * tabs' writes are left alone: a deletion arrives as two events, the library first, and
 * between them the rings still cite the deleted curve.
 */

// Every curve seen in this session, as it was last. Bookkeeping: nothing reacts to it.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const lastSeen = new Map<string, PathLibraryEntry>();

if (typeof window !== 'undefined') {
	$effect.root(() => {
		$effect(() => {
			for (const entry of pathLibrary.entries) lastSeen.set(entry.id, entry);
		});
	});
	onStepPutBack(restoreCitedCurves);
}

/** Puts back the curves some ring cites and the library no longer has. */
export function restoreCitedCurves(): void {
	const cited = composition.rings.flatMap((r) => [r.curveId, r.arrivalCurveId]);
	const lost = [...lastSeen.values()].filter(
		({ id }) => cited.includes(id) && !pathLibrary.entries.some((e) => e.id === id)
	);
	if (lost.length > 0) pathLibrary.entries = [...pathLibrary.entries, ...lost];
}
