import { m } from '$lib/paraglide/messages';
import type { Ring } from '$lib/types';

/** What the UI calls a ring: the name the designer gave it, or its position ("Ring 2"). */
export function ringLabel(ring: Pick<Ring, 'name'>, index: number): string {
	return ring.name?.trim() || m.editor_ring_label({ index: index + 1 });
}

/**
 * The name of the ring's curve, to put beside a ring that has only its position: that number
 * changes when a ring is moved or deleted, the curve does not. Null when there is nothing to
 * add: the ring has a name, or no curve, or a curve called as the ring.
 */
export function curveBeside(
	ring: Pick<Ring, 'name'>,
	index: number,
	curve: string | null
): string | null {
	return ring.name?.trim() || curve === ringLabel(ring, index) ? null : curve;
}

/** `ringLabel` with the curve beside it, where it helps: "Ring 2 · Curve 4". */
export function ringLabelWithCurve(
	ring: Pick<Ring, 'name'>,
	index: number,
	curve: string | null
): string {
	const beside = curveBeside(ring, index, curve);
	return beside === null ? ringLabel(ring, index) : `${ringLabel(ring, index)} · ${beside}`;
}

/** What the UI calls the rings at `indexes`, as a list without repeats ("Corona, Ring 2"). */
export function ringNames(
	rings: readonly Pick<Ring, 'name'>[],
	indexes: readonly number[]
): string {
	return [...new Set(indexes.map((index) => ringLabel(rings[index], index)))].join(', ');
}
