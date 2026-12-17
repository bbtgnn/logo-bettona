import { afterEach, describe, expect, it, vi } from 'vitest';
import { localStorageKey } from '$lib/paraglide/runtime';
import { safeLocaleStorage } from './locale-storage';

afterEach(() => vi.restoreAllMocks());

describe('safeLocaleStorage', () => {
	it('reads and writes the saved language', () => {
		safeLocaleStorage.setLocale('it');
		expect(localStorage.getItem(localStorageKey)).toBe('it');
		expect(safeLocaleStorage.getLocale()).toBe('it');
	});
	it('reports no saved language when storage cannot be read', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('denied', 'SecurityError');
		});
		expect(safeLocaleStorage.getLocale()).toBeUndefined();
	});
	it('ignores a write that storage refuses', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('full', 'QuotaExceededError');
		});
		expect(() => safeLocaleStorage.setLocale('en')).not.toThrow();
	});
});
