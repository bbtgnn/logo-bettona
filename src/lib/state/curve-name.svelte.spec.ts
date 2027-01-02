import { afterEach, describe, expect, it } from 'vitest';
import { BUILTIN_CURVES } from './builtin-curves';
import { curveName, curveNameFromFile } from './curve-name';
import { switchLocale } from './locale.svelte';

describe('curveName', () => {
	afterEach(() => switchLocale('en'));

	it('translates the name of a base curve', () => {
		switchLocale('en');
		expect(curveName(BUILTIN_CURVES[0])).toBe('Curve 1');
		expect(curveName(BUILTIN_CURVES[10])).toBe('Curve 11');
		switchLocale('it');
		expect(curveName(BUILTIN_CURVES[0])).toBe('Curva 1');
	});

	it('leaves a curve of the user as it is', () => {
		switchLocale('it');
		const mine = {
			id: 'u1',
			name: 'Petali',
			createdAt: 1,
			path: { cmds: ['M' as const], crds: [0, 0] }
		};
		expect(curveName(mine)).toBe('Petali');
	});

	it('goes by the name of its own once it is no longer a base curve', () => {
		switchLocale('it');
		expect(curveName({ ...BUILTIN_CURVES[1], name: 'Onda', builtin: undefined })).toBe('Onda');
	});
});

describe('curveNameFromFile', () => {
	it.each([
		['petalo.svg', 'petalo'],
		['petalo.v2.svg', 'petalo.v2'],
		['petalo', 'petalo'],
		['.svg', '.svg']
	])('%s → %s', (file, name) => {
		expect(curveNameFromFile(file)).toBe(name);
	});
});
