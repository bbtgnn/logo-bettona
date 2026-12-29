import { describe, it, expect, beforeEach } from 'vitest';
import { pathLibrary, duplicateEntry } from '$lib/state/path-library';
import { BUILTIN_CURVES } from '$lib/state/builtin-curves';

describe('duplicateEntry', () => {
	beforeEach(() => {
		pathLibrary.entries = [];
	});

	it('creates a user copy with a new id and "(copy)" name', () => {
		const src = BUILTIN_CURVES[0];
		const copy = duplicateEntry(src);
		expect(copy.id).not.toBe(src.id);
		expect(copy.builtin).toBeFalsy();
		expect(copy.name).toBe('Curve 1 (copy)');
		expect(copy.path).toEqual(src.path);
		expect(copy.path).not.toBe(src.path);
		expect(pathLibrary.entries).toContainEqual(copy);
	});

	it('gives the copy the same grid and frame, as options of its own', () => {
		const gridOptions = { visible: false, snap: true, density: 5, frame: { x: 1, y: 2, side: 3 } };
		const copy = duplicateEntry({ ...BUILTIN_CURVES[0], builtin: false, gridOptions });
		expect(copy.gridOptions).toEqual(gridOptions);
		expect(copy.gridOptions).not.toBe(gridOptions);
		expect(copy.gridOptions!.frame).not.toBe(gridOptions.frame);
	});
});
