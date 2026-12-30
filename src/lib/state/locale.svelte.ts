import {
	defineCustomClientStrategy,
	getLocale,
	setLocale,
	type Locale
} from '$lib/paraglide/runtime';
import { LOCALE_STRATEGY, safeLocaleStorage } from './locale-storage';

// Must run before the first getLocale(): the strategy list names it.
defineCustomClientStrategy(LOCALE_STRATEGY, safeLocaleStorage);

let current = $state<Locale>(getLocale());

export function currentLocale(): Locale {
	return current;
}

/** Seconds as the current language writes them, with one or two decimals: 1,25 in Italian. */
export function formatSeconds(seconds: number): string {
	return new Intl.NumberFormat(current, {
		minimumFractionDigits: 1,
		maximumFractionDigits: 2
	}).format(seconds);
}

// reload:false keeps app state alive; we drive re-render via {#key currentLocale()}.
// Also update <html lang> since no server set it for the static export.
export function switchLocale(next: Locale): void {
	setLocale(next, { reload: false });
	current = next;
	if (typeof document !== 'undefined') {
		document.documentElement.lang = next;
	}
}
