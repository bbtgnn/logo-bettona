import { describe, it, expect } from 'vitest';
import en from '../../messages/en.json';
import itLocale from '../../messages/it.json';

function keys(obj: Record<string, unknown>): string[] {
	return Object.keys(obj)
		.filter((k) => k !== '$schema')
		.sort();
}

/** The app's own code: no tests, nothing generated. */
const sources = import.meta.glob<string>(
	['/src/**/*.{ts,svelte}', '!/src/lib/paraglide/**', '!/src/**/*.spec.ts', '!/src/**/*.e2e.ts'],
	{ query: '?raw', import: 'default', eager: true }
);

describe('message catalogs', () => {
	it('en and it define exactly the same keys', () => {
		expect(keys(en as Record<string, unknown>)).toEqual(keys(itLocale as Record<string, unknown>));
	});

	it('every text is used', () => {
		const used = new Set(
			Object.values(sources).flatMap((code) =>
				[...code.matchAll(/\bm\.([A-Za-z0-9_]+)/g)].map((match) => match[1])
			)
		);
		expect(used.size).toBeGreaterThan(100); // the code was really read
		expect(keys(itLocale as Record<string, unknown>).filter((key) => !used.has(key))).toEqual([]);
	});
});
