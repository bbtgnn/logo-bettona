import { flushSync } from 'svelte';
import type { Path, PathLibraryEntry, Ring } from '$lib/types';
import { withBuiltinCurves } from '../builtin-curves';
import { composition } from '../composition';
import { history, withoutHistory } from '../history.svelte';
import { keyframes } from '../keyframes.svelte';
import { pathLibrary } from '../path-library';

// Three shapes with two points, one with three.
export const PETAL: Path = { cmds: ['M', 'C'], crds: [10, 90, 40, 20, 70, 20, 100, 90] };
export const WIDE: Path = { cmds: ['M', 'C'], crds: [0, 80, 30, 10, 80, 10, 120, 80] };
export const LINE: Path = { cmds: ['M', 'L'], crds: [10, 90, 100, 90] };
export const THREE_POINTS: Path = { cmds: ['M', 'L', 'L'], crds: [0, 0, 50, 50, 100, 0] };

export const curve = (id: string, name: string, path: Path): PathLibraryEntry => ({
	id,
	name,
	createdAt: 1,
	path: { cmds: [...path.cmds], crds: [...path.crds] }
});

export const ring = (
	id: string,
	curveId: string | null,
	arrivalCurveId: string | null = null
): Ring => ({
	id,
	color: '#000000',
	curveId,
	arrivalCurveId,
	morphT: arrivalCurveId ? 0.5 : 0,
	ringHeight: 0.12
});

export const track = (ringId: string) => `ring.${ringId}.morphT`;

function animate(ringId: string) {
	keyframes.addKeyframe(track(ringId), { time: 0, value: 0 });
	keyframes.setTrackEnabled(track(ringId), true);
}

/** Replaces the project without leaving steps behind, so `canUndo` starts false. */
export function project(rings: Ring[], curves: PathLibraryEntry[] = [], animated: string[] = []) {
	flushSync();
	while (history.undo());
	withoutHistory(() => {
		pathLibrary.entries = withBuiltinCurves(curves);
		composition.rings = rings;
		for (const id of Object.keys(keyframes.tracks)) keyframes.deleteTrack(id);
		animated.forEach(animate);
	});
}

/** Closes what has changed so far as a step, as the end of a gesture does. */
export function closeStep() {
	flushSync();
	history.commit();
}
