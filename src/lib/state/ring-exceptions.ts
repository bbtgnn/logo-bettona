import type { RingBase } from '$lib/types';

/** A value of the mark, set in Marchio, that a ring can replace with its own. */
export type MarkValue = 'copies' | 'spacing' | 'height';

const OVERRIDES = {
	copies: 'copiesOverride',
	spacing: 'incrementOverride',
	height: 'ringHeightOverride'
} as const satisfies Record<MarkValue, keyof RingBase>;

/**
 * Whether the ring has a value of its own. The innermost ring sits at the base radius, so
 * its spacing has no effect and its card does not show it.
 */
function makesException(ring: RingBase, index: number, value: MarkValue): boolean {
	if (value === 'spacing' && index === 0) return false;
	return ring[OVERRIDES[value]] != null;
}

/** The rings that do not follow the mark for this value, inside out. */
export function ringsWithException(rings: readonly RingBase[], value: MarkValue): number[] {
	return rings.flatMap((ring, index) => (makesException(ring, index, value) ? [index] : []));
}

/** How many of the mark's values the ring overrides, its colour included. */
export function ringExceptionCount(ring: RingBase, index: number): number {
	const values: MarkValue[] = ['copies', 'spacing', 'height'];
	const own = values.filter((value) => makesException(ring, index, value)).length;
	return own + (ring.colorOverride != null ? 1 : 0);
}
