import type { RingBase } from '$lib/types';

/** What a ring's height can be: below 0.01 it vanishes, above 1 it crosses the centre. */
export const RING_HEIGHT_RANGE = { min: 0.01, max: 1 };

/** A ring's height: its exception, or else the mark's (as `resolveRingCopies` for copies). */
export function resolveRingHeight(
	ring: Pick<RingBase, 'ringHeightOverride'>,
	globalHeight: number
): number {
	return ring.ringHeightOverride ?? globalHeight;
}
