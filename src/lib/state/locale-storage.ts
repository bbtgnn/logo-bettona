import { localStorageKey } from '$lib/paraglide/runtime';

/** Name of the paraglide client strategy backed by {@link safeLocaleStorage}. */
export const LOCALE_STRATEGY = 'custom-safeLocalStorage';

/**
 * Same key as paraglide's built-in 'localStorage' strategy, but a blocked or
 * full storage never throws: a failed read is "no saved language", a failed
 * write is dropped.
 */
export const safeLocaleStorage = {
	getLocale(): string | undefined {
		try {
			return localStorage.getItem(localStorageKey) ?? undefined;
		} catch {
			return undefined;
		}
	},
	setLocale(locale: string): void {
		try {
			localStorage.setItem(localStorageKey, locale);
		} catch {
			// storage blocked or full: the language just won't be remembered
		}
	}
};
