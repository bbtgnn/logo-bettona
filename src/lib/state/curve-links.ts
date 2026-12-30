import { validatePathCompatibility, type PathMismatch } from '$lib/geometry/path-morph';
import { m } from '$lib/paraglide/messages';
import type { DrawableComposition, DrawableRing, Path, PathLibraryEntry, Ring } from '$lib/types';
import { composition, removeRingMorphTarget, setRingMorphT, updateRing } from './composition';
import { curveName } from './curve-name';
import { keyframes } from './keyframes.svelte';
import {
	addCurve,
	duplicateEntry,
	pathLibrary,
	removeEntry,
	updateEntryPath
} from './path-library';
import { sameData } from './persisted-codec';
import { resolveRing } from './ring-curves';
import { ringLabel } from './ring-label';

/** The two shapes of a ring: the one it starts from and the one its morph arrives at. */
export type CurveSlot = 'shape' | 'arrival';

/** One place a curve is used: a ring, by position, and which of its shapes. */
export type CurveUse = { index: number; slot: CurveSlot };

/** Why a curve was not applied to a ring. A code, not a sentence: the UI translates it. */
export type RingCurveError =
	| PathMismatch
	| 'ring-not-found'
	| 'curve-not-found'
	| 'primary-missing';

export type RingCurveResult =
	/** `arrivalRemovedFrom`: ids of the rings that lost their arrival shape. `copied`: the copy made of a base curve. */
	| { ok: true; arrivalRemovedFrom: string[]; copied: PathLibraryEntry | null }
	| { ok: false; reason: RingCurveError };

export function findCurve(id: string | null): PathLibraryEntry | null {
	return pathLibrary.entries.find((e) => e.id === id) ?? null;
}

/** The ring with the shapes its curves have now. */
export function drawableRing(ring: Ring): DrawableRing {
	return resolveRing(ring, pathLibrary.entries, composition.ringHeight);
}

/** The composition as the canvas, the kaleidoscope tile and the exports draw it. */
export function drawableComposition(): DrawableComposition {
	return { ...composition, rings: composition.rings.map(drawableRing) };
}

/** Where a curve is used: in ring order, the starting shape before the arrival one. */
export function curveUses(id: string): CurveUse[] {
	return composition.rings.flatMap((ring, index) => {
		const uses: CurveUse[] = [];
		if (ring.curveId === id) uses.push({ index, slot: 'shape' });
		if (ring.arrivalCurveId === id) uses.push({ index, slot: 'arrival' });
		return uses;
	});
}

/** The rings that start from a curve and those that arrive at it, in ring order: a ring can be in both. */
export function ringsByUse(id: string): { shape: number[]; arrival: number[] } {
	const inSlot = (slot: CurveSlot) =>
		curveUses(id).flatMap((use) => (use.slot === slot ? [use.index] : []));
	return { shape: inSlot('shape'), arrival: inSlot('arrival') };
}

/** The rings that use a curve, as starting or arrival shape: in ring order, each once. */
export function ringsUsingCurve(id: string): number[] {
	return [...new Set(curveUses(id).map((use) => use.index))];
}

/**
 * Whether making `curveId` the starting shape of the ring would take its arrival shape away:
 * the two would no longer have as many points (the rule of `dropMismatchedArrivals`).
 */
export function arrivalWouldDrop(index: number, curveId: string): boolean {
	const ring = composition.rings[index];
	if (!ring || ring.curveId === curveId) return false;
	const curve = findCurve(curveId);
	const arrival = findCurve(ring.arrivalCurveId);
	if (!curve || !arrival) return false;
	return !validatePathCompatibility(curve.path, arrival.path).ok;
}

/**
 * The curves the ring's morph could arrive at and those it could not, in library order. The
 * starting curve is in neither: the morph would stand still, and an edit would change both ends.
 */
export function arrivalChoices(index: number): {
	compatible: PathLibraryEntry[];
	incompatible: PathLibraryEntry[];
} {
	const start = findCurve(composition.rings[index]?.curveId ?? null);
	if (!start) return { compatible: [], incompatible: [] };
	const others = pathLibrary.entries.filter((e) => e.id !== start.id);
	const fits = (e: PathLibraryEntry) => validatePathCompatibility(start.path, e.path).ok;
	return { compatible: others.filter(fits), incompatible: others.filter((e) => !fits(e)) };
}

/** Whether the ring's morph stands still because its two shapes are the same, as when just created. */
export function arrivalEqualsStart(index: number): boolean {
	const ring = composition.rings[index];
	const start = findCurve(ring?.curveId ?? null);
	const arrival = findCurve(ring?.arrivalCurveId ?? null);
	return start !== null && arrival !== null && sameData(start.path, arrival.path);
}

function done(
	arrivalRemovedFrom: string[] = [],
	copied: PathLibraryEntry | null = null
): RingCurveResult {
	return { ok: true, arrivalRemovedFrom, copied };
}

/** Why `path` cannot take that slot of the ring, or null when it can. */
function refusal(index: number, slot: CurveSlot, path: Path): RingCurveError | null {
	const ring = composition.rings[index];
	if (!ring) return 'ring-not-found';
	if (slot === 'shape') return null;
	const start = findCurve(ring.curveId);
	if (!start) return 'primary-missing';
	const compatibility = validatePathCompatibility(start.path, path);
	return compatibility.ok ? null : compatibility.reason;
}

/**
 * Removes the arrival shape, with its track, from the rings using `curveId` where it no
 * longer has as many points as the starting one. A curve that is not in the library is
 * left alone: there is nothing to compare.
 */
function dropMismatchedArrivals(curveId: string): string[] {
	const removed: string[] = [];
	composition.rings.forEach((ring, index) => {
		if (ring.curveId !== curveId && ring.arrivalCurveId !== curveId) return;
		const { templatePath, secondaryTemplatePath } = drawableRing(ring);
		if (!templatePath || !secondaryTemplatePath) return;
		if (validatePathCompatibility(templatePath, secondaryTemplatePath).ok) return;
		removeRingMorphTarget(index);
		keyframes.deleteTrack(`ring.${ring.id}.morphT`);
		removed.push(ring.id);
	});
	return removed;
}

/** Links a curve already checked with `refusal`; returns the rings that lost their arrival shape. */
function link(index: number, slot: CurveSlot, curveId: string): string[] {
	if (slot === 'arrival') {
		updateRing(index, { arrivalCurveId: curveId });
		return [];
	}
	updateRing(index, { curveId });
	return dropMismatchedArrivals(curveId);
}

/** Makes a ring use a library curve. A new starting shape may cost it its arrival shape. */
export function setRingCurve(index: number, slot: CurveSlot, curveId: string): RingCurveResult {
	if (!composition.rings[index]) return { ok: false, reason: 'ring-not-found' };
	const curve = findCurve(curveId);
	if (!curve) return { ok: false, reason: 'curve-not-found' };
	const reason = refusal(index, slot, curve.path);
	if (reason) return { ok: false, reason };
	return done(link(index, slot, curveId));
}

/** Adds a curve to the library and makes the ring use it; a refused one is not added. */
export function addRingCurve(
	index: number,
	slot: CurveSlot,
	curve: { name: string; path: Path }
): RingCurveResult {
	const reason = refusal(index, slot, curve.path);
	if (reason) return { ok: false, reason };
	return done(link(index, slot, addCurve(curve).id));
}

/** Reshapes a user curve, and with it every ring that uses it. Base curves stay as they are. */
export function editCurve(id: string, path: Path): RingCurveResult {
	const curve = findCurve(id);
	if (!curve) return { ok: false, reason: 'curve-not-found' };
	if (curve.builtin) return done();
	updateEntryPath(id, path);
	return done(dropMismatchedArrivals(id));
}

/**
 * Reshapes the curve a ring uses. A base curve is copied first and only this use moves to
 * the copy; a ring without a curve gets a new one.
 */
export function editRingCurve(index: number, slot: CurveSlot, path: Path): RingCurveResult {
	const reason = refusal(index, slot, path);
	if (reason) return { ok: false, reason };
	const ring = composition.rings[index];
	const curve = findCurve(slot === 'shape' ? ring.curveId : ring.arrivalCurveId);
	if (!curve) return addRingCurve(index, slot, { name: newCurveName(index, slot), path });
	if (!curve.builtin) return editCurve(curve.id, path);
	const { id } = duplicateEntry(curve);
	updateEntryPath(id, path);
	return done(link(index, slot, id), findCurve(id));
}

/** Moves one use of `curve` to a copy of it. The shape stays the same, so the morph does too. */
function moveToCopy(curve: PathLibraryEntry, { index, slot }: CurveUse): PathLibraryEntry {
	const copy = duplicateEntry(curve);
	updateRing(index, slot === 'shape' ? { curveId: copy.id } : { arrivalCurveId: copy.id });
	return copy;
}

/** Gives one shape of a ring a copy only it uses; null when that shape has no curve. */
export function detachRingCurve(index: number, slot: CurveSlot): PathLibraryEntry | null {
	const ring = composition.rings[index];
	const curve = ring ? findCurve(slot === 'shape' ? ring.curveId : ring.arrivalCurveId) : null;
	return curve && moveToCopy(curve, { index, slot });
}

/** Removes a user curve; every use of it moves to a copy of its own. Base curves stay. */
export function deleteCurve(id: string): void {
	const curve = findCurve(id);
	if (!curve || curve.builtin) return;
	for (const use of curveUses(id)) moveToCopy(curve, use);
	removeEntry(id);
}

function newCurveName(index: number, slot: CurveSlot): string {
	const ring = composition.rings[index];
	const start = findCurve(ring.curveId);
	return slot === 'arrival' && start
		? m.library_arrival_name({ name: curveName(start) })
		: ringLabel(ring, index);
}

/**
 * Gives the ring an arrival shape: a new curve equal to the starting one, so editing it
 * leaves the starting one alone. False when the ring has no starting shape.
 */
export function createArrivalCurve(index: number): boolean {
	const ring = composition.rings[index];
	const start = findCurve(ring?.curveId ?? null);
	if (!start) return false;
	const { path, gridOptions } = start;
	const arrival = addCurve({ name: newCurveName(index, 'arrival'), path, gridOptions });
	link(index, 'arrival', arrival.id);
	setRingMorphT(index, ring.morphT ?? 0);
	return true;
}
