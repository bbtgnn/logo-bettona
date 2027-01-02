import { describe, expect, it } from 'vitest';
import { BUILTIN_CURVES, RETIRED_CURVES } from './builtin-curves';
import { DEFAULT_RING_PATH } from './default';
import { linkRings, resolveRing } from './ring-curves';
import { FOUR_RINGS_WITH_MORPH, MORPH_JUST_CREATED, ONE_RING } from './fixtures/saved-projects';
import type { Path, PathLibraryEntry, Ring } from '$lib/types';

const names = {
	shape: (ring: { name?: string }, index: number) => ring.name || `Ring ${index + 1}`,
	arrival: (start: PathLibraryEntry) => `${start.name} · arrival`
};

const link = (
	rings: Record<string, unknown>[],
	curves: readonly PathLibraryEntry[] = BUILTIN_CURVES
) => linkRings(rings, curves, names, 1000);

function looks(rings: Record<string, unknown>[], curves: readonly PathLibraryEntry[]) {
	const { rings: linked, added } = link(rings, curves);
	// Linking leaves heights alone: each ring is drawn at the height it was saved with
	// (turning saved heights into exceptions is the composition's conversion, tested there).
	return linked.map((r) =>
		resolveRing(r, [...curves, ...added], (r as { ringHeight?: number }).ringHeight ?? 0.12)
	);
}

const ringWith = (id: string, templatePath: unknown, secondaryTemplatePath: unknown = null) => ({
	id,
	color: '#000000',
	templatePath,
	secondaryTemplatePath,
	morphT: 0,
	ringHeight: 0.12
});

const SHAPE_A: Path = { cmds: ['M', 'C'], crds: [10, 90, 40, 20, 70, 20, 100, 90] };
const SHAPE_B: Path = { cmds: ['M', 'C'], crds: [10, 80, 40, 10, 70, 10, 100, 80] };
const LINE: Path = { cmds: ['M', 'L'], crds: [0, 0, 50, 50] };

describe('linkRings + resolveRing', () => {
	it.each([
		['one ring', ONE_RING],
		['the June mark', FOUR_RINGS_WITH_MORPH],
		['a morph just created', MORPH_JUST_CREATED]
	])('a saved project resolves to the very same shapes (%s)', (_label, saved) => {
		expect(looks(saved, BUILTIN_CURVES)).toEqual(saved);
	});

	it('links the June mark to base curves 1-8, adding none', () => {
		const { rings, added } = link(FOUR_RINGS_WITH_MORPH);
		expect(rings.map((r) => r.curveId)).toEqual([0, 2, 4, 6].map((i) => `builtin-${i}`));
		expect(rings.map((r) => r.arrivalCurveId)).toEqual([1, 3, 5, 7].map((i) => `builtin-${i}`));
		expect(added).toEqual([]);
	});

	it('links the starting ring to curve 11, no longer a base one', () => {
		const { rings, added } = link(ONE_RING, [...BUILTIN_CURVES, ...RETIRED_CURVES]);
		expect(rings[0].curveId).toBe('builtin-10');
		expect(rings[0].arrivalCurveId).toBeNull();
		expect(added).toEqual([]);
	});

	it('gives an arrival shape equal to the starting one a curve of its own', () => {
		const { rings, added } = link(MORPH_JUST_CREATED);
		expect(added.map((c) => c.name)).toEqual(['Petali', 'Petali · arrival']);
		expect(added.map((c) => c.createdAt)).toEqual([1000, 1000]);
		expect(rings[0].curveId).toBe(added[0].id);
		expect(rings[0].arrivalCurveId).toBe(added[1].id);
		expect(added[0].id).not.toBe(added[1].id);
		expect(added[0].path).toEqual(added[1].path);
	});

	it('gives a morph just created on a curve of the library an arrival curve named after it', () => {
		const { rings, added } = link(
			[ringWith('a', DEFAULT_RING_PATH, DEFAULT_RING_PATH)],
			RETIRED_CURVES
		);
		expect(added).toMatchObject([{ name: 'Curva 11 · arrival', path: DEFAULT_RING_PATH }]);
		expect(rings[0].curveId).toBe('builtin-10');
		expect(rings[0].arrivalCurveId).toBe(added[0].id);
	});

	it('a new curve does not share its points with the saved ring', () => {
		const { added } = link([ringWith('a', SHAPE_A)]);
		expect(added[0].path).toEqual(SHAPE_A);
		expect(added[0].path.cmds).not.toBe(SHAPE_A.cmds);
		expect(added[0].path.crds).not.toBe(SHAPE_A.crds);
	});

	it('links two rings with the same new shape to one curve', () => {
		const { rings, added } = link([ringWith('a', SHAPE_A), ringWith('b', SHAPE_A)]);
		expect(added).toHaveLength(1);
		expect(rings[0].curveId).toBe(added[0].id);
		expect(rings[1].curveId).toBe(added[0].id);
	});

	it('converting again adds nothing', () => {
		const first = link(MORPH_JUST_CREATED);
		const second = link(MORPH_JUST_CREATED, [...BUILTIN_CURVES, ...first.added]);
		expect(second.added).toEqual([]);
		expect(second.rings).toEqual(first.rings);
	});

	it('leaves rings already linked alone', () => {
		const linked = {
			id: 'x',
			color: '#111111',
			curveId: 'builtin-3',
			arrivalCurveId: 7,
			templatePath: SHAPE_A,
			secondaryTemplatePath: SHAPE_B,
			morphT: 0.5,
			ringHeight: 0.2
		};
		const { rings, added } = link([linked, { ...linked, id: 'y', curveId: null }]);
		expect(added).toEqual([]);
		expect(rings[0]).toEqual({
			id: 'x',
			color: '#111111',
			curveId: 'builtin-3',
			arrivalCurveId: null,
			morphT: 0.5,
			ringHeight: 0.2
		});
		expect(rings[0]).not.toHaveProperty('templatePath');
		expect(rings[0]).not.toHaveProperty('secondaryTemplatePath');
		expect(rings[1].curveId).toBeNull();
	});

	it('drops an arrival shape the drawing ignored', () => {
		const { rings, added } = link([ringWith('a', SHAPE_A, LINE)]);
		expect(rings[0].arrivalCurveId).toBeNull();
		expect(added).toHaveLength(1);
	});

	it('drops an arrival shape with the same commands but another number of coordinates', () => {
		const broken = { cmds: SHAPE_A.cmds, crds: [10, 90, 40, 20] };
		const { rings } = link([ringWith('a', SHAPE_A, broken)]);
		expect(rings[0].arrivalCurveId).toBeNull();
	});

	it('an unreadable or empty shape leaves the ring without a curve', () => {
		const bad = [
			ringWith('a', { cmds: ['M', 'Q'], crds: [1, 2] }),
			ringWith('b', { cmds: [], crds: [] }),
			ringWith('c', 'nope'),
			ringWith('d', { cmds: ['X'], crds: [] })
		];
		const { rings, added } = link(bad);
		expect(rings.map((r) => [r.curveId, r.arrivalCurveId])).toEqual(bad.map(() => [null, null]));
		expect(added).toEqual([]);
	});

	it('keeps ids and names unique', () => {
		const taken: PathLibraryEntry[] = [
			{ id: 'ring-curve-a', name: 'Ring 1', createdAt: 0, path: LINE }
		];
		const { added } = link([ringWith('a', SHAPE_A)], taken);
		expect(added[0].id).toBe('ring-curve-a-2');
		expect(added[0].name).toBe('Ring 1 2');
	});

	it('a ring pointing to an unknown curve has no shape', () => {
		const ring: Ring = {
			id: 'x',
			color: '#000000',
			curveId: 'gone',
			arrivalCurveId: 'also-gone',
			morphT: 0,
			ringHeightOverride: 0.1
		};
		const drawable = resolveRing(ring, BUILTIN_CURVES, 0.12);
		expect(drawable.templatePath).toBeNull();
		expect(drawable.secondaryTemplatePath).toBeNull();
		expect(drawable).not.toHaveProperty('curveId');
		expect(drawable).not.toHaveProperty('arrivalCurveId');
	});

	it('a ring with a colour exception is drawn in that colour', () => {
		const ring: Ring = {
			id: 'x',
			color: '#000000',
			colorOverride: '#ff0000',
			curveId: 'builtin-0',
			arrivalCurveId: null,
			morphT: 0
		};
		expect(resolveRing(ring, BUILTIN_CURVES, 0.12).color).toBe('#ff0000');
	});
});
