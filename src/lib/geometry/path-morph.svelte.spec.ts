// Intentional TDD red-state test: expected to fail until Task 2 implements path-morph.ts.
import { describe, it, expect } from 'vitest';
import type { Path } from '$lib/types';
import { interpolatePath, validatePathCompatibility, PathMorphError } from './path-morph';

const primaryPath: Path = {
	cmds: ['M', 'L', 'L', 'Z'],
	crds: [0, 0, 10, 0, 10, 10]
};

const secondaryPath: Path = {
	cmds: ['M', 'L', 'L', 'Z'],
	crds: [10, 10, 20, 10, 20, 20]
};

describe('validatePathCompatibility', () => {
	it('ok on matching path shape', () => {
		expect(validatePathCompatibility(primaryPath, secondaryPath)).toEqual({
			ok: true
		});
	});

	it('mismatch on command sequence difference', () => {
		const mismatchPath: Path = {
			cmds: ['M', 'L', 'L', 'L', 'Z'],
			crds: [10, 10, 20, 10, 20, 20, 30, 30]
		};

		expect(validatePathCompatibility(primaryPath, mismatchPath)).toEqual({
			ok: false,
			reason: 'commands-mismatch'
		});
	});
});

const arc: Path = { cmds: ['M', 'Q', 'Q'], crds: [0, 0, 5, 10, 10, 10, 15, 10, 20, 0] };
const cubic: Path = {
	cmds: ['M', 'C', 'C'],
	crds: [0, 0, 3, 6, 7, 10, 10, 10, 13, 10, 17, 6, 20, 0]
};
const straight: Path = { cmds: ['M', 'L', 'L'], crds: [0, 0, 10, 10, 20, 0] };

describe('segments of different kinds', () => {
	it('accepts segments of different kinds when the points are as many', () => {
		expect(validatePathCompatibility(arc, cubic)).toEqual({ ok: true });
		expect(validatePathCompatibility(straight, cubic)).toEqual({ ok: true });
	});
	it('rejects a different number of points, and a closed path against an open one', () => {
		expect(validatePathCompatibility(straight, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] })).toEqual({
			ok: false,
			reason: 'commands-mismatch'
		});
		expect(
			validatePathCompatibility({ cmds: ['M', 'L', 'Z'], crds: [0, 0, 1, 1] }, straight)
		).toEqual({ ok: false, reason: 'commands-mismatch' });
	});
	it('reports coordinates that do not fit the commands', () => {
		expect(validatePathCompatibility(straight, { ...cubic, crds: [0, 0, 1, 1] })).toEqual({
			ok: false,
			reason: 'coordinates-mismatch'
		});
	});
	it('keeps the shape of each end when segments are of different kinds', () => {
		// A straight segment as a cubic has its controls on its ends; Q uses the 2/3 rule.
		expect(interpolatePath(straight, cubic, 0)).toEqual({
			cmds: ['M', 'C', 'C'],
			crds: [0, 0, 0, 0, 10, 10, 10, 10, 10, 10, 20, 0, 20, 0]
		});
		expect(interpolatePath(straight, cubic, 1)).toEqual(cubic);
		const atArc = interpolatePath(arc, cubic, 0);
		[0, 0, 10 / 3, 20 / 3, 20 / 3, 10, 10, 10, 40 / 3, 10, 50 / 3, 20 / 3, 20, 0].forEach((v, i) =>
			expect(atArc.crds[i]).toBeCloseTo(v, 10)
		);
	});
	it('leaves pairs with the same commands exactly as they are', () => {
		expect(
			interpolatePath(straight, { cmds: ['M', 'L', 'L'], crds: [0, 0, 20, 20, 40, 0] }, 0.5)
		).toEqual({ cmds: ['M', 'L', 'L'], crds: [0, 0, 15, 15, 30, 0] });
	});
});

describe('interpolatePath', () => {
	it('returns primary at t=0, secondary at t=1', () => {
		expect(interpolatePath(primaryPath, secondaryPath, 0)).toEqual(primaryPath);
		expect(interpolatePath(primaryPath, secondaryPath, 1)).toEqual(secondaryPath);
	});

	it('midpoint at t=0.5', () => {
		expect(interpolatePath(primaryPath, secondaryPath, 0.5)).toEqual({
			cmds: ['M', 'L', 'L', 'Z'],
			crds: [5, 5, 15, 5, 15, 15]
		});
	});

	it('clamps t outside [0,1]', () => {
		expect(interpolatePath(primaryPath, secondaryPath, -1)).toEqual(primaryPath);
		expect(interpolatePath(primaryPath, secondaryPath, 2)).toEqual(secondaryPath);
	});

	it('throws PathMorphError on incompatible paths', () => {
		const incompatiblePath: Path = {
			cmds: ['M', 'L', 'Z'],
			crds: [10, 10, 20, 20]
		};

		expect(() => interpolatePath(primaryPath, incompatiblePath, 0.5)).toThrow(PathMorphError);
	});
});
