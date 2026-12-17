import { describe, expect, it } from 'vitest';
import {
	normalizeCanvasFormat,
	normalizeColorMode,
	normalizePathLibrary,
	normalizeUiState
} from './stored-shapes';

const path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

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
	});
	it('repairs the canvas format', () => {
		expect(normalizeCanvasFormat({ printFormat: 'a4', orientation: 'landscape' })).toEqual({
			printFormat: 'a4',
			orientation: 'landscape'
		});
		expect(normalizeCanvasFormat({ printFormat: 'a0', orientation: 'up' })).toEqual({
			printFormat: null,
			orientation: 'portrait'
		});
	});
	it('keeps only boolean expanded flags', () => {
		expect(normalizeUiState({ expandedRings: { 0: true, 1: 'yes', 2: false } })).toEqual({
			expandedRings: { 0: true, 2: false }
		});
		expect(normalizeUiState(5)).toEqual({ expandedRings: {} });
	});
	it('keeps valid library entries and repairs their optional fields', () => {
		const out = normalizePathLibrary({
			entries: [
				{ id: 'a', name: 'Petali', createdAt: 1, path, secondaryPath: null, builtin: true },
				{ id: 'b', path, secondaryPath: { cmds: ['X'], crds: [] }, gridOptions: { visible: 1 } },
				{ id: '', path },
				{ id: 'c', path: { cmds: ['M'], crds: ['x'] } },
				'junk'
			]
		});
		expect(out.entries).toEqual([
			{ id: 'a', name: 'Petali', createdAt: 1, path, secondaryPath: null, builtin: true },
			{ id: 'b', name: '', createdAt: 0, path, secondaryPath: null }
		]);
		expect(normalizePathLibrary(null)).toEqual({ entries: [] });
	});
});
