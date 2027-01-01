import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');

describe('the language strategy', () => {
	// Both write the same files: what `check` compiled is what `dev` starts with.
	it('is the same in check and in dev', () => {
		const script: string = JSON.parse(read('package.json')).scripts.paraglide;
		const ofCheck = script.split('--strategy ')[1]?.split(' --')[0].trim().split(/\s+/);

		const list = /strategy: \[([^\]]+)\]/.exec(read('vite.config.ts'))?.[1] ?? '';
		const ofDev = [...list.matchAll(/'([^']+)'/g)].map(([, name]) => name);

		expect(ofDev.length).toBeGreaterThan(0);
		expect(ofCheck).toEqual(ofDev);
	});
});
