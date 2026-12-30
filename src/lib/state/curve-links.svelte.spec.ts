import { beforeEach, describe, expect, it } from 'vitest';
import type { Path } from '$lib/types';
import { createRingMorph, removeRing, removeRingMorph } from './animation';
import { BUILTIN_CURVES } from './builtin-curves';
import { composition } from './composition';
import {
	addRingCurve,
	arrivalChoices,
	arrivalEqualsStart,
	createArrivalCurve,
	curveUses,
	deleteCurve,
	detachRingCurve,
	drawableComposition,
	drawableRing,
	editCurve,
	editRingCurve,
	findCurve,
	arrivalWouldDrop,
	ringsByUse,
	ringsUsingCurve,
	setRingCurve
} from './curve-links';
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
import { switchLocale } from './locale.svelte';
import { pathLibrary } from './path-library';

const start = (index: number) => drawableRing(composition.rings[index]).templatePath;
const arrival = (index: number) => drawableRing(composition.rings[index]).secondaryTemplatePath;
const nameOf = (id: string | null) => findCurve(id)?.name;

beforeEach(() => {
	switchLocale('it');
});

describe('editing curves', () => {
	it('editing a curve changes every ring that uses it', () => {
		project([ring('a', 'u1'), ring('b', 'u1')], [curve('u1', 'Petali', PETAL)]);
		expect(editCurve('u1', WIDE)).toEqual({ ok: true, arrivalRemovedFrom: [], copied: null });
		expect(start(0)).toEqual(WIDE);
		expect(start(1)).toEqual(WIDE);
		expect(drawableComposition().rings.map((r) => r.templatePath)).toEqual([WIDE, WIDE]);
	});

	it('editing a base curve from a ring moves only that ring to a copy', () => {
		project([ring('a', 'builtin-0'), ring('b', 'builtin-0')]);
		const first = editRingCurve(0, 'shape', PETAL);
		if (!first.ok) throw new Error(first.reason);
		expect(first.copied).toMatchObject({ name: 'Curva 1 (copia)', path: PETAL });
		expect(composition.rings.map((r) => r.curveId)).toEqual([first.copied!.id, 'builtin-0']);
		expect(start(0)).toEqual(PETAL);
		expect(findCurve('builtin-0')!.path).toEqual(BUILTIN_CURVES[0].path);

		expect(editRingCurve(0, 'shape', WIDE)).toEqual({
			ok: true,
			arrivalRemovedFrom: [],
			copied: null
		});
		expect(start(0)).toEqual(WIDE);
		expect(pathLibrary.entries.filter((e) => !e.builtin)).toHaveLength(1);
	});

	it('a base curve edited directly stays as it is', () => {
		project([ring('a', 'builtin-0')]);
		expect(editCurve('builtin-0', PETAL)).toEqual({
			ok: true,
			arrivalRemovedFrom: [],
			copied: null
		});
		expect(start(0)).toEqual(BUILTIN_CURVES[0].path);
		expect(editCurve('gone', PETAL)).toEqual({ ok: false, reason: 'curve-not-found' });
	});

	it('a curve shared by a ring with morph keeps the morph when its points move', () => {
		project(
			[ring('a', 'u1', 'u2'), ring('b', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)],
			['a']
		);
		// The editor writes a segment without handles as a line: same points, other command.
		expect(editRingCurve(1, 'shape', LINE)).toMatchObject({ ok: true, arrivalRemovedFrom: [] });
		expect(start(0)).toEqual(LINE);
		expect(start(1)).toEqual(LINE);
		expect(arrival(0)).toEqual(WIDE);
		expect(composition.rings[0].morphT).toBe(0.5);
		expect(keyframes.tracks[track('a')]).toBeDefined();
	});

	it('editing a curve to other points removes the arrival of every ring it no longer fits', () => {
		project(
			[ring('a', 'u1', 'u2'), ring('b', 'u2', 'u1'), ring('c', 'u2', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)],
			['a', 'b', 'c']
		);
		expect(editCurve('u1', THREE_POINTS)).toEqual({
			ok: true,
			arrivalRemovedFrom: ['a', 'b'],
			copied: null
		});
		expect(composition.rings.map((r) => r.arrivalCurveId)).toEqual([null, null, 'u2']);
		expect(composition.rings.map((r) => r.morphT)).toEqual([0, 0, 0.5]);
		expect(Object.keys(keyframes.tracks)).toEqual([track('c')]);
	});

	it('an arrival shape edited to other points is refused and nothing changes', () => {
		project(
			[ring('a', 'u1', 'u2'), ring('b', 'u1', 'builtin-0')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		const refused = { ok: false, reason: 'commands-mismatch' };
		const count = pathLibrary.entries.length;
		expect(editRingCurve(0, 'arrival', THREE_POINTS)).toEqual(refused);
		expect(editRingCurve(1, 'arrival', THREE_POINTS)).toEqual(refused);
		expect(arrival(0)).toEqual(WIDE);
		expect(composition.rings[1].arrivalCurveId).toBe('builtin-0');
		expect(pathLibrary.entries).toHaveLength(count);
	});
});

describe('linking curves', () => {
	it('applying a curve with other points removes only that ring arrival and its track', () => {
		project(
			[ring('a', 'u1', 'u2'), ring('b', 'u1', 'u2')],
			[
				curve('u1', 'Petali', PETAL),
				curve('u2', 'Larga', WIDE),
				curve('u3', 'Tre punti', THREE_POINTS)
			],
			['a', 'b']
		);
		expect(setRingCurve(1, 'shape', 'u3')).toEqual({
			ok: true,
			arrivalRemovedFrom: ['b'],
			copied: null
		});
		expect(composition.rings[1]).toMatchObject({ curveId: 'u3', arrivalCurveId: null, morphT: 0 });
		expect(keyframes.tracks[track('b')]).toBeUndefined();
		expect(findCurve('u2')).not.toBeNull();
		expect(composition.rings[0]).toMatchObject({
			curveId: 'u1',
			arrivalCurveId: 'u2',
			morphT: 0.5
		});
		expect(keyframes.tracks[track('a')]).toBeDefined();
	});

	it('applying a curve with as many points keeps the arrival shape', () => {
		project(
			[ring('a', 'u1', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE), curve('u3', 'Retta', LINE)],
			['a']
		);
		expect(setRingCurve(0, 'shape', 'u3')).toMatchObject({ ok: true, arrivalRemovedFrom: [] });
		expect(composition.rings[0]).toMatchObject({
			curveId: 'u3',
			arrivalCurveId: 'u2',
			morphT: 0.5
		});
		expect(setRingCurve(0, 'arrival', 'u1')).toMatchObject({ ok: true, arrivalRemovedFrom: [] });
		expect(arrival(0)).toEqual(PETAL);
	});

	it('an arrival curve with other points is refused and nothing changes', () => {
		project(
			[ring('a', 'u1', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE), curve('u3', 'Tre', THREE_POINTS)]
		);
		const count = pathLibrary.entries.length;
		const refused = { ok: false, reason: 'commands-mismatch' };
		expect(setRingCurve(0, 'arrival', 'u3')).toEqual(refused);
		expect(addRingCurve(0, 'arrival', { name: 'Altra', path: THREE_POINTS })).toEqual(refused);
		expect(pathLibrary.entries).toHaveLength(count);
		expect(composition.rings[0].arrivalCurveId).toBe('u2');
	});

	it('refuses unknown rings and curves, and an arrival without a starting shape', () => {
		project([ring('a', null)]);
		const count = pathLibrary.entries.length;
		const added = { name: 'Petali', path: PETAL };
		expect(setRingCurve(5, 'shape', 'builtin-0')).toEqual({ ok: false, reason: 'ring-not-found' });
		expect(addRingCurve(5, 'shape', added)).toEqual({ ok: false, reason: 'ring-not-found' });
		expect(editRingCurve(5, 'shape', PETAL)).toEqual({ ok: false, reason: 'ring-not-found' });
		expect(setRingCurve(0, 'shape', 'gone')).toEqual({ ok: false, reason: 'curve-not-found' });
		const missing = { ok: false, reason: 'primary-missing' };
		expect(setRingCurve(0, 'arrival', 'builtin-0')).toEqual(missing);
		expect(addRingCurve(0, 'arrival', added)).toEqual(missing);
		expect(editRingCurve(0, 'arrival', PETAL)).toEqual(missing);
		expect(pathLibrary.entries).toHaveLength(count);
		expect(composition.rings[0]).toMatchObject({ curveId: null, arrivalCurveId: null });
	});

	it('adding a curve to a ring links it under its own name and leaves the old one alone', () => {
		project([ring('a', 'u1'), ring('b', 'u1')], [curve('u1', 'Petali', PETAL)]);
		expect(addRingCurve(0, 'shape', { name: 'Petali', path: WIDE })).toEqual({
			ok: true,
			arrivalRemovedFrom: [],
			copied: null
		});
		expect(nameOf(composition.rings[0].curveId)).toBe('Petali 2');
		expect(start(0)).toEqual(WIDE);
		expect(start(1)).toEqual(PETAL);
	});

	it('a ring whose curve is gone is not drawn, and editing it gives it a new curve', () => {
		project([{ ...ring('a', 'gone'), name: 'Corona' }, ring('b', 'gone', 'gone-too')]);
		expect(findCurve('gone')).toBeNull();
		expect(start(0)).toBeNull();
		expect(editRingCurve(0, 'shape', PETAL)).toEqual({
			ok: true,
			arrivalRemovedFrom: [],
			copied: null
		});
		expect(start(0)).toEqual(PETAL);
		expect(nameOf(composition.rings[0].curveId)).toBe('Corona');

		// Applying a curve repairs a ring too; a lost arrival shape gets a curve of its own.
		expect(setRingCurve(1, 'shape', 'builtin-0')).toMatchObject({ ok: true });
		expect(start(1)).toEqual(BUILTIN_CURVES[0].path);
		expect(editRingCurve(1, 'arrival', BUILTIN_CURVES[1].path)).toMatchObject({ ok: true });
		expect(arrival(1)).toEqual(BUILTIN_CURVES[1].path);
		expect(nameOf(composition.rings[1].arrivalCurveId)).toBe('Curva 1 · arrivo');
	});
});

describe('creating a morph', () => {
	it('creating a morph gives the ring a separate arrival curve', () => {
		project([{ ...ring('a', 'builtin-0'), morphT: 3 }]);
		expect(createArrivalCurve(0)).toBe(true);
		const { curveId, arrivalCurveId, morphT } = composition.rings[0];
		expect(curveId).toBe('builtin-0');
		expect(arrivalCurveId).not.toBe(curveId);
		expect(nameOf(arrivalCurveId)).toBe('Curva 1 · arrivo');
		expect(arrival(0)).toEqual(start(0));
		expect(morphT).toBe(1);

		const moved: Path = { cmds: ['M', 'C', 'C'], crds: start(0)!.crds.map((c) => c + 5) };
		expect(editRingCurve(0, 'arrival', moved)).toMatchObject({ ok: true, copied: null });
		expect(arrival(0)).toEqual(moved);
		expect(start(0)).toEqual(BUILTIN_CURVES[0].path);
	});

	it('the arrival curve opens in the editor as the starting one does', () => {
		const gridOptions = { visible: false, snap: true, density: 5, frame: { x: 1, y: 2, side: 3 } };
		project([ring('a', 'u1')], [{ ...curve('u1', 'Petali', PETAL), gridOptions }]);
		expect(createArrivalCurve(0)).toBe(true);
		const options = (id: string | null) =>
			pathLibrary.entries.find((e) => e.id === id)!.gridOptions!;
		const { curveId, arrivalCurveId } = composition.rings[0];
		expect(options(arrivalCurveId)).toEqual(gridOptions);
		expect(options(arrivalCurveId).frame).not.toBe(options(curveId).frame);
	});

	it('creating a morph on a ring without a shape creates no track', () => {
		project([ring('a', null), ring('b', 'gone')]);
		const count = pathLibrary.entries.length;
		expect(createArrivalCurve(0)).toBe(false);
		createRingMorph(0);
		createRingMorph(1);
		createRingMorph(7);
		expect(keyframes.tracks).toEqual({});
		expect(composition.rings.map((r) => r.arrivalCurveId)).toEqual([null, null]);
		expect(pathLibrary.entries).toHaveLength(count);
	});

	it('undoing a new morph leaves no track behind', () => {
		project([ring('a', 'builtin-0')]);
		createRingMorph(0);
		closeStep();
		expect(Object.keys(keyframes.tracks)).toEqual([track('a')]);
		expect(history.undo()).toBe(true);
		expect(keyframes.tracks).toEqual({});
		expect(composition.rings[0].arrivalCurveId).toBeNull();
	});

	it('removing the morph or the ring leaves the curves in the library', () => {
		project([ring('a', 'builtin-0')]);
		createRingMorph(0);
		const arrivalId = composition.rings[0].arrivalCurveId;
		removeRingMorph(0);
		expect(composition.rings[0]).toMatchObject({ arrivalCurveId: null, morphT: 0 });
		removeRing(0);
		expect(findCurve(arrivalId)).not.toBeNull();
	});
});

describe('uses of a curve', () => {
	it('lists the uses in ring order, the starting shape first', () => {
		project(
			[ring('a', 'u2', 'u1'), ring('b', 'u2'), ring('c', 'u1', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		expect(curveUses('u1')).toEqual([
			{ index: 0, slot: 'arrival' },
			{ index: 2, slot: 'shape' },
			{ index: 2, slot: 'arrival' }
		]);
		expect(curveUses('builtin-0')).toEqual([]);
	});

	it('lists each ring using a curve once, as start or arrival', () => {
		project(
			[ring('a', 'u1', 'u1'), ring('b', 'u2'), ring('c', 'u2', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		expect(ringsUsingCurve('u1')).toEqual([0, 2]);
	});

	it('a curve no ring uses is used by none', () => {
		project([ring('a', 'u1')], [curve('u1', 'Petali', PETAL)]);
		expect(ringsUsingCurve('builtin-0')).toEqual([]);
	});

	it('tells the rings that start from a curve from those that arrive at it', () => {
		project(
			[ring('a', 'u1'), ring('b', 'u2', 'u1'), ring('c', 'u1', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		expect(ringsByUse('u1')).toEqual({ shape: [0, 2], arrival: [1, 2] });
		expect(ringsByUse('u2')).toEqual({ shape: [1], arrival: [] });
		expect(ringsByUse('builtin-0')).toEqual({ shape: [], arrival: [] });
	});

	it('an arrival that does not fit the new curve would drop', () => {
		project(
			[ring('a', 'u1', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE), curve('u3', 'Tre', THREE_POINTS)]
		);
		expect(arrivalWouldDrop(0, 'u3')).toBe(true);
	});

	it('nothing drops without an arrival, with a fitting curve, or with the same curve', () => {
		project(
			[ring('a', 'u1'), ring('b', 'u1', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE), curve('u3', 'Tre', THREE_POINTS)]
		);
		expect(arrivalWouldDrop(0, 'u3')).toBe(false);
		expect(arrivalWouldDrop(1, 'u2')).toBe(false);
		expect(arrivalWouldDrop(1, 'u1')).toBe(false);
	});

	it('detaching separates one ring from the others', () => {
		project(
			[ring('a', 'u1', 'u2'), ring('b', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)],
			['a']
		);
		const copy = detachRingCurve(0, 'shape');
		expect(copy).toMatchObject({ name: 'Petali (copia)', path: PETAL });
		expect(composition.rings.map((r) => r.curveId)).toEqual([copy!.id, 'u1']);

		expect(editRingCurve(0, 'shape', LINE)).toMatchObject({ ok: true, copied: null });
		expect(start(0)).toEqual(LINE);
		expect(start(1)).toEqual(PETAL);
		// The shape was the same: the morph and its track are not touched.
		expect(composition.rings[0]).toMatchObject({ arrivalCurveId: 'u2', morphT: 0.5 });
		expect(keyframes.tracks[track('a')]).toBeDefined();
	});

	it('detaching one shape of a ring leaves its other shape on the same curve', () => {
		project([ring('a', 'builtin-0', 'builtin-0')]);
		const copy = detachRingCurve(0, 'arrival');
		expect(copy?.name).toBe('Curva 1 (copia)');
		expect(composition.rings[0]).toMatchObject({
			curveId: 'builtin-0',
			arrivalCurveId: copy!.id,
			morphT: 0.5
		});
	});

	it('detaching without a curve does nothing', () => {
		project([ring('a', null), ring('b', 'gone')]);
		const count = pathLibrary.entries.length;
		expect(detachRingCurve(0, 'shape')).toBeNull();
		expect(detachRingCurve(1, 'shape')).toBeNull();
		expect(detachRingCurve(1, 'arrival')).toBeNull();
		expect(detachRingCurve(7, 'shape')).toBeNull();
		expect(pathLibrary.entries).toHaveLength(count);
		expect(composition.rings[1].curveId).toBe('gone');
	});

	it('deleting a curve in use gives every ring its own copy', () => {
		project(
			[ring('a', 'u1'), ring('b', 'u2', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)],
			['b']
		);
		const before = $state.snapshot(drawableComposition().rings);
		deleteCurve('u1');
		expect(findCurve('u1')).toBeNull();
		expect(nameOf(composition.rings[0].curveId)).toBe('Petali (copia)');
		expect(nameOf(composition.rings[1].arrivalCurveId)).toBe('Petali (copia) 2');
		expect($state.snapshot(drawableComposition().rings)).toEqual(before);
		expect(pathLibrary.entries.filter((e) => !e.builtin)).toHaveLength(3);
		expect(keyframes.tracks[track('b')]).toBeDefined();
	});

	it('deleting an unused curve adds no copy', () => {
		project([ring('a', 'u2')], [curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]);
		deleteCurve('u1');
		expect(pathLibrary.entries.filter((e) => !e.builtin).map((e) => e.id)).toEqual(['u2']);
		expect(composition.rings[0].curveId).toBe('u2');
	});

	it('a base curve cannot be deleted', () => {
		project([ring('a', 'builtin-0')]);
		const count = pathLibrary.entries.length;
		deleteCurve('builtin-0');
		expect(findCurve('builtin-0')).not.toBeNull();
		expect(composition.rings[0].curveId).toBe('builtin-0');
		expect(pathLibrary.entries).toHaveLength(count);
	});
});

describe('undo', () => {
	it('one operation is one undo step', () => {
		project(
			[ring('a', 'u1', 'u2')],
			[
				curve('u1', 'Petali', PETAL),
				curve('u2', 'Larga', WIDE),
				curve('u3', 'Tre punti', THREE_POINTS)
			],
			['a']
		);
		expect(history.canUndo).toBe(false);
		setRingCurve(0, 'shape', 'u3');
		closeStep();
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(history.undo()).toBe(true);
		expect(composition.rings[0]).toMatchObject({
			curveId: 'u1',
			arrivalCurveId: 'u2',
			morphT: 0.5
		});
		expect(keyframes.tracks[track('a')].keyframes).toHaveLength(1);
		expect(history.canUndo).toBe(false);
	});

	it.each([
		['editing a base curve from a ring', () => editRingCurve(0, 'shape', WIDE)],
		['adding a curve', () => addRingCurve(0, 'shape', { name: 'Nuova', path: PETAL })],
		['detaching a curve', () => detachRingCurve(0, 'shape')],
		['creating a morph', () => createRingMorph(0)]
	])('%s is undone whole', (_label, run) => {
		project([ring('a', 'builtin-0')]);
		run();
		closeStep();
		expect(pathLibrary.entries.some((e) => !e.builtin)).toBe(true);
		expect(history.undo()).toBe(true);
		expect(composition.rings[0]).toMatchObject({ curveId: 'builtin-0', arrivalCurveId: null });
		expect(pathLibrary.entries.some((e) => !e.builtin)).toBe(false);
		expect(keyframes.tracks[track('a')]?.keyframes ?? []).toEqual([]);
		expect(history.canUndo).toBe(false);
	});
});

describe('choosing an arrival shape', () => {
	const ids = (entries: { id: string }[]) => entries.map((e) => e.id);

	it('offers the curves that fit the starting shape, without that shape itself', () => {
		project(
			[ring('a', 'builtin-0')],
			[curve('fits', 'Tre punti', THREE_POINTS), curve('short', 'Due punti', LINE)]
		);
		const { compatible, incompatible } = arrivalChoices(0);
		const otherBase = ids(BUILTIN_CURVES).filter((id) => id !== 'builtin-0');
		expect(ids(compatible).toSorted()).toEqual([...otherBase, 'fits'].toSorted());
		expect(ids(compatible)).toEqual(
			ids(pathLibrary.entries).filter((id) => ids(compatible).includes(id))
		);
		expect(ids(incompatible)).toEqual(['short']);
	});

	it('offers nothing for a shape alone of its kind, a ring without a shape or no ring', () => {
		project([ring('a', 'short'), ring('b', null)], [curve('short', 'Due punti', LINE)]);
		expect(arrivalChoices(0).compatible).toEqual([]);
		expect(ids(arrivalChoices(0).incompatible)).toEqual(ids(BUILTIN_CURVES));
		const none = { compatible: [], incompatible: [] };
		expect(arrivalChoices(1)).toEqual(none);
		expect(arrivalChoices(7)).toEqual(none);
	});

	it('knows an arrival shape that is still equal to the starting one', () => {
		project([ring('a', 'u1')], [curve('u1', 'Petali', PETAL)]);
		expect(arrivalEqualsStart(0)).toBe(false);
		createRingMorph(0);
		expect(arrivalEqualsStart(0)).toBe(true);
		editRingCurve(0, 'arrival', WIDE);
		expect(arrivalEqualsStart(0)).toBe(false);
		expect(arrivalEqualsStart(7)).toBe(false);
	});

	it.each<[string, () => unknown]>([
		['detaching one', () => detachRingCurve(0, 'arrival')],
		['editing it from a ring', () => editRingCurve(0, 'arrival', LINE)],
		['deleting it', () => deleteCurve('u2')]
	])('two rings sharing an arrival curve both keep their morph after %s', (_, run) => {
		project(
			[ring('a', 'u1', 'u2'), ring('b', 'u1', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)],
			['a', 'b']
		);
		run();
		for (const index of [0, 1]) {
			expect(arrival(index)).not.toBeNull();
			expect(keyframes.tracks[track(composition.rings[index].id)].keyframes).toHaveLength(1);
		}
	});
});
