import { m } from '$lib/paraglide/messages';
import type { Ring } from '$lib/types';

/** What the UI calls a ring: the name the designer gave it, or its position ("Ring 2"). */
export function ringLabel(ring: Pick<Ring, 'name'>, index: number): string {
	return ring.name?.trim() || m.editor_ring_label({ index: index + 1 });
}
