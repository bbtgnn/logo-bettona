import { describe, it, expect } from 'vitest';
import { BUILTIN_CURVES, RETIRED_CURVES, withBuiltinCurves } from '$lib/state/builtin-curves';
import { DEFAULT_RING_PATH } from '$lib/state/default';

describe('BUILTIN_CURVES', () => {
	it('exposes exactly 8 curves, those of the Bettona mark', () => {
		expect(BUILTIN_CURVES).toHaveLength(8);
	});

	it('all are builtin, single curves, with stable sequential ids', () => {
		BUILTIN_CURVES.forEach((c, i) => {
			expect(c.builtin).toBe(true);
			expect('secondaryPath' in c).toBe(false);
			expect(c.id).toBe(`builtin-${i}`);
			expect(c.createdAt).toBe(0);
			expect(c.path.cmds.length).toBeGreaterThan(0);
			expect(c.path.crds.length % 2).toBe(0);
			expect(c.name.trim().length).toBeGreaterThan(0);
		});
	});

	it('has unique ids', () => {
		const ids = new Set(BUILTIN_CURVES.map((c) => c.id));
		expect(ids.size).toBe(8);
	});
});

describe('RETIRED_CURVES', () => {
	it('keeps the three curves that are no longer base ones, for the works that use them', () => {
		expect(RETIRED_CURVES.map((c) => c.id)).toEqual(['builtin-8', 'builtin-9', 'builtin-10']);
		expect(RETIRED_CURVES.some((c) => c.builtin)).toBe(false);
		expect(RETIRED_CURVES[2].path).toEqual(DEFAULT_RING_PATH);
	});
});

describe('withBuiltinCurves', () => {
	it('puts back only the missing base curves, before the others', () => {
		const user = {
			id: 'u1',
			name: 'Mia',
			createdAt: 1,
			path: { cmds: ['M' as const], crds: [0, 0] }
		};
		const out = withBuiltinCurves([{ ...BUILTIN_CURVES[3] }, user]);
		expect(out.filter((e) => e.builtin)).toHaveLength(8);
		expect(out.filter((e) => e.id === 'builtin-3')).toHaveLength(1);
		expect(out[out.length - 1].id).toBe('u1');
		expect(out.slice(0, 8).every((e) => e.builtin)).toBe(true);
	});

	it('drops a retired base curve, and keeps it once it is a custom one', () => {
		const [nine, ten] = RETIRED_CURVES;
		const out = withBuiltinCurves([{ ...nine, builtin: true }, ten]);
		expect(out.map((c) => c.id)).toEqual([...BUILTIN_CURVES.map((c) => c.id), 'builtin-9']);
	});
});
