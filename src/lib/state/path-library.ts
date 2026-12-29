import './locale.svelte';
import type { GridOptions, Path, PathLibrary, PathLibraryEntry } from '$lib/types';
import { m } from '$lib/paraglide/messages';
import { BUILTIN_CURVES, withBuiltinCurves } from './builtin-curves';
import { curveName } from './curve-name';
import { freeName } from './free-name';
import { createPersisted } from './persisted.svelte';
import { normalizePathLibrary } from './stored-shapes';

export const pathLibrary = createPersisted<PathLibrary>({
	key: 'path-library',
	version: 2,
	initial: { entries: BUILTIN_CURVES },
	normalize: (data) => ({
		entries: withBuiltinCurves(
			normalizePathLibrary(data, (name) => m.library_arrival_name({ name })).entries
		)
	})
});

function clonePath(p: Path): Path {
	return { cmds: [...p.cmds], crds: [...p.crds] };
}

function cloneGridOptions({ frame, ...grid }: GridOptions): GridOptions {
	return frame ? { ...grid, frame: { ...frame } } : grid;
}

/** Adds a deep copy of the curve at the end of the library, under a name no other curve has. */
export function addCurve(curve: {
	name: string;
	path: Path;
	gridOptions?: GridOptions;
}): PathLibraryEntry {
	const taken = pathLibrary.entries.map((e) => e.name);
	const name = taken.includes(curve.name)
		? freeName((n) => `${curve.name} ${n}`, taken, 2)
		: curve.name;
	const entry: PathLibraryEntry = {
		id: crypto.randomUUID(),
		name,
		createdAt: Date.now(),
		path: clonePath(curve.path)
	};
	if (curve.gridOptions) entry.gridOptions = cloneGridOptions(curve.gridOptions);
	pathLibrary.entries = [...pathLibrary.entries, entry];
	return entry;
}

/** Removes a user entry by id. Built-in default curves are protected (no-op). */
export function removeEntry(id: string): void {
	pathLibrary.entries = pathLibrary.entries.filter((e) => e.id !== id || e.builtin === true);
}

/** Renames a user entry. Empty/whitespace names and built-in curves are ignored. */
export function renameEntry(id: string, name: string): void {
	const trimmed = name.trim();
	if (!trimmed) return;
	pathLibrary.entries = pathLibrary.entries.map((e) =>
		e.id === id && !e.builtin ? { ...e, name: trimmed } : e
	);
}

export type ApplyTarget = { kind: 'existing'; index: number } | { kind: 'new' };

/**
 * Duplicates a curve (builtin or user) into a fresh, editable user entry.
 * The source — notably a protected builtin — is never mutated. The copy keeps its grid and
 * frame, so it opens in the points editor as the source does. Used by "Edita".
 */
export function duplicateEntry(source: PathLibraryEntry): PathLibraryEntry {
	const { path, gridOptions } = source;
	return addCurve({ name: m.library_copy_name({ name: curveName(source) }), path, gridOptions });
}

/** Replaces the path of a user entry (deep-copied). Builtins and unknown ids: no-op. */
export function updateEntryPath(id: string, path: Path): void {
	pathLibrary.entries = pathLibrary.entries.map((e) =>
		e.id === id && !e.builtin ? { ...e, path: clonePath(path) } : e
	);
}

/** Replaces the grid options of a user entry. Builtins and unknown ids: no-op. */
export function updateEntryGridOptions(id: string, opts: GridOptions): void {
	pathLibrary.entries = pathLibrary.entries.map((e) =>
		e.id === id && !e.builtin ? { ...e, gridOptions: cloneGridOptions(opts) } : e
	);
}

// Seed shape for a brand-new custom curve: a simple arch in the same coordinate
// space (~0..180) as the builtin curves. The original single quadratic
// (M 20,100  Q 100,40  180,100) is split at its midpoint into two quadratics so
// the editable path exposes THREE anchor points — start, apex, end — instead of
// two. Splitting at t=0.5 preserves the exact silhouette: the apex lands at
// (100,70) and each half's control point is the midpoint of the original leg.
// Q is fine for display; once edited the CurveEditor emits L/C segments.
const SEED_ARC: Path = {
	cmds: ['M', 'Q', 'Q'],
	crds: [20, 100, 60, 70, 100, 70, 140, 70, 180, 100]
};

/** Creates and saves a new custom curve seeded from a simple arc. */
export function createCurveFromArc(): PathLibraryEntry {
	const name = freeName(
		(index) => m.library_new_curve_name({ index }),
		pathLibrary.entries.map((e) => e.name)
	);
	return addCurve({ name, path: SEED_ARC });
}
