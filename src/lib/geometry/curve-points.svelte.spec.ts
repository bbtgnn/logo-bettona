import paper from 'paper';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Path } from '$lib/types';
import { curvePoints, isSmooth, movePoint, type PointRef } from './curve-points';
import { fromPaperPath, toPaperPath } from './path-codec';

const scope = new paper.PaperScope();
beforeAll(() => scope.setup(new paper.Size(100, 100)));

// Three points; the middle one is smooth, with handles 30 and 20 long.
const ARCH: Path = {
	cmds: ['M', 'C', 'C'],
	crds: [20, 150, 50, 150, 70, 50, 100, 50, 120, 50, 180, 150, 180, 150]
};
const CLOSED: Path = { cmds: ['M', 'L', 'L', 'Z'], crds: [0, 0, 10, 0, 10, 10] };
const read = (path: paper.Path) =>
	curvePoints(path).map(({ segment, part, x, y }) => [segment, part, x, y]);

describe('curvePoints', () => {
	it('gives each point along the curve, then its handles that are not zero', () => {
		expect(read(toPaperPath(ARCH, scope))).toEqual([
			[0, 'anchor', 20, 150],
			[0, 'out', 50, 150],
			[1, 'anchor', 100, 50],
			[1, 'in', 70, 50],
			[1, 'out', 120, 50],
			[2, 'anchor', 180, 150]
		]);
	});

	it('gives the first point of a closed curve once', () => {
		expect(read(toPaperPath(CLOSED, scope))).toEqual([
			[0, 'anchor', 0, 0],
			[1, 'anchor', 10, 0],
			[2, 'anchor', 10, 10]
		]);
	});
});

describe('movePoint', () => {
	const moved = (path: Path, ref: PointRef, to: { x: number; y: number }) => {
		const drawn = toPaperPath(path, scope);
		movePoint(drawn, ref, to, isSmooth(drawn.segments[ref.segment]));
		return drawn;
	};

	it('a point takes its handles along, and leaves the others', () => {
		expect(read(moved(ARCH, { segment: 1, part: 'anchor' }, { x: 110, y: 40 }))).toEqual([
			[0, 'anchor', 20, 150],
			[0, 'out', 50, 150],
			[1, 'anchor', 110, 40],
			[1, 'in', 80, 40],
			[1, 'out', 130, 40],
			[2, 'anchor', 180, 150]
		]);
	});

	it('on a smooth point the opposite handle turns and keeps its length', () => {
		const points = curvePoints(moved(ARCH, { segment: 1, part: 'out' }, { x: 100, y: 90 }));
		expect(points[2]).toMatchObject({ part: 'anchor', x: 100, y: 50 });
		expect(points[4]).toMatchObject({ part: 'out', x: 100, y: 90 });
		expect(points[3].part).toBe('in');
		expect(points[3].x).toBeCloseTo(100, 9);
		expect(points[3].y).toBeCloseTo(20, 9);

		const other = curvePoints(moved(ARCH, { segment: 1, part: 'in' }, { x: 100, y: 0 }));
		expect(other[4].x).toBeCloseTo(100, 9);
		expect(other[4].y).toBeCloseTo(70, 9);
	});

	it('on a corner the opposite handle stays', () => {
		const corner: Path = { ...ARCH, crds: ARCH.crds.with(9, 80) };
		const points = curvePoints(moved(corner, { segment: 1, part: 'out' }, { x: 100, y: 90 }));
		expect(points[3]).toMatchObject({ part: 'in', x: 70, y: 50 });
	});

	it('a closed curve stays closed', () => {
		const path = fromPaperPath(moved(CLOSED, { segment: 0, part: 'anchor' }, { x: 5, y: 5 }));
		expect(path.crds.slice(0, 2)).toEqual([5, 5]);
		expect(path.cmds.at(-1)).toBe('Z');
	});
});
