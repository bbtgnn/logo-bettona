import { m } from '$lib/paraglide/messages';
import type { RingCurveError } from '$lib/state/curve-links';

/** Explains to the designer why a curve was not applied to a ring. */
export function ringPathErrorText(error: RingCurveError): string {
	switch (error) {
		case 'commands-mismatch':
		case 'coordinates-mismatch':
			return m.error_morph_incompatible();
		case 'ring-not-found':
			return m.error_ring_not_found();
		case 'curve-not-found':
			return m.error_curve_not_found();
		case 'primary-missing':
			return m.error_morph_primary_missing();
	}
}
