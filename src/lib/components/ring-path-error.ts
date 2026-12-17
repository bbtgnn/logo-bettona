import { m } from '$lib/paraglide/messages';
import type { RingPathError } from '$lib/state/composition';

/** Explains to the designer why a shape was not applied to a ring. */
export function ringPathErrorText(error: RingPathError): string {
	switch (error) {
		case 'commands-mismatch':
		case 'coordinates-mismatch':
			return m.error_morph_incompatible();
		case 'ring-not-found':
			return m.error_ring_not_found();
		case 'primary-needed-by-morph':
			return m.error_morph_needs_primary();
		case 'arrival-needs-remove':
			return m.error_morph_use_remove();
		case 'primary-missing':
			return m.error_morph_primary_missing();
	}
}
