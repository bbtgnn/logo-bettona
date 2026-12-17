import { describe, it, expect } from 'vitest';
import { BUILTIN_CURVES, withBuiltinCurves } from '$lib/state/builtin-curves';
import { DEFAULT_RING_PATH } from '$lib/state/default';

describe('BUILTIN_CURVES', () => {
	it('exposes exactly 11 curves', () => {
		expect(BUILTIN_CURVES).toHaveLength(11);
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
		expect(ids.size).toBe(11);
	});

	it('offers the starting ring shape as the 11th base curve', () => {
		expect(BUILTIN_CURVES[10].id).toBe('builtin-10');
		expect(BUILTIN_CURVES[10].path).toEqual(DEFAULT_RING_PATH);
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
		expect(out.filter((e) => e.builtin)).toHaveLength(11);
		expect(out.filter((e) => e.id === 'builtin-3')).toHaveLength(1);
		expect(out[out.length - 1].id).toBe('u1');
		expect(out.slice(0, 11).every((e) => e.builtin)).toBe(true);
	});
});
