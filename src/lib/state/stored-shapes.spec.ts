import { describe, expect, it } from 'vitest';
import { normalizeColorMode, normalizePathLibrary, normalizeUiState } from './stored-shapes';

const path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };
const other = { cmds: ['M', 'L'], crds: [0, 0, 20, 20] };
const arrival = (name: string) => `${name} · arrivo`;

describe('stored shapes', () => {
	it('repairs the color mode', () => {
		expect(normalizeColorMode({ mode: 'palette', palette: 2 })).toEqual({
			mode: 'palette',
			palette: 2
		});
		expect(normalizeColorMode({ mode: 'neon', palette: -1 })).toEqual({
			mode: 'monochrome',
			palette: 0
		});
		expect(normalizeColorMode(null)).toEqual({ mode: 'monochrome', palette: 0 });
		// The old Manual mode: its colours became exceptions over the monochrome scheme.
		expect(normalizeColorMode({ mode: 'manual', palette: 1 })).toEqual({
			mode: 'monochrome',
			palette: 1
		});
	});
	it('keeps only boolean expanded flags', () => {
		expect(normalizeUiState({ expandedRings: { a: true, b: 'yes', c: false } })).toEqual({
			expandedRings: { a: true, c: false }
		});
		expect(normalizeUiState(5)).toEqual({ expandedRings: {} });
	});
	it('keeps valid library entries and repairs their optional fields', () => {
		const out = normalizePathLibrary(
			{
				entries: [
					{ id: 'a', name: 'Petali', createdAt: 1, path, secondaryPath: null, builtin: true },
					{ id: 'b', path, secondaryPath: { cmds: ['X'], crds: [] }, gridOptions: { visible: 1 } },
					{ id: '', path },
					{ id: 'c', path: { cmds: ['M'], crds: ['x'] } },
					'junk'
				]
			},
			arrival
		);
		expect(out.entries).toEqual([
			{ id: 'a', name: 'Petali', createdAt: 1, path, builtin: true },
			{ id: 'b', name: '', createdAt: 0, path }
		]);
		expect(normalizePathLibrary(null, arrival)).toEqual({ entries: [] });
	});
	it('keeps the frame of the points editor, and drops only a damaged one', () => {
		const grid = { visible: false, snap: true, density: 5 };
		const loaded = (frame: unknown) =>
			normalizePathLibrary(
				{ entries: [{ id: 'a', name: 'A', createdAt: 1, path, gridOptions: { ...grid, frame } }] },
				arrival
			).entries[0].gridOptions;
		expect(loaded({ x: -5, y: 0, side: 20 })).toEqual({
			...grid,
			frame: { x: -5, y: 0, side: 20 }
		});
		for (const damaged of [
			{ x: 0, y: 0, side: 0 },
			{ x: 0, y: 0, side: -1 },
			{ x: NaN, y: 0, side: 10 },
			{ x: 0, y: '0', side: 10 },
			{ x: 0, y: 0 },
			null,
			'junk'
		]) {
			expect(loaded(damaged)).toStrictEqual(grid);
		}
	});
	it('splits a curve saved with an arrival shape into two curves', () => {
		const lib = normalizePathLibrary(
			{ entries: [{ id: 'a', name: 'Petali', createdAt: 5, path, secondaryPath: other }] },
			arrival
		);
		expect(lib.entries).toEqual([
			{ id: 'a', name: 'Petali', createdAt: 5, path },
			{ id: 'a-arrival', name: 'Petali · arrivo', createdAt: 5, path: other }
		]);
	});
	it('adds no second curve when the arrival shape is missing, broken or the same', () => {
		const lib = normalizePathLibrary(
			{
				entries: [
					{ id: 'a', name: 'A', createdAt: 1, path },
					{ id: 'b', name: 'B', createdAt: 1, path, secondaryPath: { cmds: ['X'], crds: [] } },
					{ id: 'c', name: 'C', createdAt: 1, path, secondaryPath: { ...path } }
				]
			},
			arrival
		);
		expect(lib.entries.map((e) => e.id)).toEqual(['a', 'b', 'c']);
		for (const e of lib.entries) expect('secondaryPath' in e).toBe(false);
	});
	it('never gives two curves the same id', () => {
		const lib = normalizePathLibrary(
			{
				entries: [
					{ id: 'a', name: 'A', createdAt: 1, path, secondaryPath: other },
					{ id: 'a-arrival', name: 'B', createdAt: 1, path },
					{ id: 'a', name: 'Again', createdAt: 1, path }
				]
			},
			arrival
		);
		const ids = lib.entries.map((e) => e.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toHaveLength(3);
	});
});
