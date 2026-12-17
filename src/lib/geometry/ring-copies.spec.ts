import { describe, it, expect } from 'vitest';
import { resolveRingCopies } from '$lib/geometry/ring-copies';
import type { DrawableRing } from '$lib/types';

function ring(over?: Partial<DrawableRing>): DrawableRing {
	return {
		id: 'r',
		color: '#000',
		templatePath: { cmds: ['M', 'L'], crds: [0, 0, 1, 1] },
		secondaryTemplatePath: null,
		morphT: 0,
		ringHeight: 0.12,
		...over
	};
}

describe('resolveRingCopies', () => {
	it('falls back to the global copies when no override is present', () => {
		expect(resolveRingCopies(ring(), 8)).toBe(8);
		expect(resolveRingCopies(ring({ copiesOverride: null }), 8)).toBe(8);
	});

	it('uses the per-ring override when set', () => {
		expect(resolveRingCopies(ring({ copiesOverride: 12 }), 8)).toBe(12);
	});

	it('does not clamp — it returns the stored values verbatim (the setter/guard own clamping)', () => {
		expect(resolveRingCopies(ring({ copiesOverride: 0 }), 8)).toBe(0);
		expect(resolveRingCopies(ring(), 0)).toBe(0);
	});
});
