import type { RingBase } from '$lib/types';

/**
 * How many of the mark's values the ring overrides: copies, height, colour and, past the
 * innermost ring, spacing. The innermost ring sits at the base radius, so its spacing has
 * no effect and its card does not show it.
 */
export function ringExceptionCount(ring: RingBase, index: number): number {
	const overrides = [ring.copiesOverride, ring.ringHeightOverride, ring.colorOverride];
	if (index > 0) overrides.push(ring.incrementOverride);
	return overrides.filter((value) => value !== null && value !== undefined).length;
}
