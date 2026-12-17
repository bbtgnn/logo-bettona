import { m } from '$lib/paraglide/messages';
import type { Ring } from '$lib/types';

/** What the UI calls a ring: the name the designer gave it, or its position ("Ring 2"). */
export function ringLabel(ring: Pick<Ring, 'name'>, index: number): string {
	return ring.name?.trim() || m.editor_ring_label({ index: index + 1 });
}

/** What the UI calls the rings at `indexes`, as a list without repeats ("Corona, Ring 2"). */
export function ringNames(
	rings: readonly Pick<Ring, 'name'>[],
	indexes: readonly number[]
): string {
	return [...new Set(indexes.map((index) => ringLabel(rings[index], index)))].join(', ');
}
