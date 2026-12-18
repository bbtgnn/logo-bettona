import type { RingBase } from '$lib/types';

/**
 * Copie effettive di un anello: `copiesOverride ?? globalCopies`. Le copie sono
 * globali di default (coerenza del marchio) ma ogni anello può sovrascriverle,
 * speculare a `computeRingRadii` per l'incremento. Deliberatamente NON clampa:
 * il setter (`setRingCopiesOverride`) e la guardia del render pipeline sono i
 * proprietari del vincolo "copie >= 1".
 */
export function resolveRingCopies(
	ring: Pick<RingBase, 'copiesOverride'>,
	globalCopies: number
): number {
	return ring.copiesOverride ?? globalCopies;
}
