import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import {
	background,
	createBackgroundStore,
	paletteBackground,
	setBackgroundColor,
	useBackgroundFromPalette
} from './background.svelte';
import { colorMode, composition } from './composition';
import type { MonochromePalette } from '$lib/types';

let counter = 0;
const freshKey = () => `test-background-${++counter}`;
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const mono = (bg: string): MonochromePalette => ({
	primary: '#000000',
	secondary: '#ffffff',
	background: bg
});

describe('background store', () => {
	let palettes: MonochromePalette[];
	let mode: typeof colorMode.mode;
	let index: number;
	let saved: { include: boolean; color: string };

	beforeEach(() => {
		palettes = composition.monochromePalettes;
		mode = colorMode.mode;
		index = colorMode.palette;
		saved = { include: background.include, color: background.color };
		composition.monochromePalettes = [mono('#ffffff'), mono('#123456')];
		colorMode.mode = 'monochrome';
		colorMode.palette = 1;
	});

	afterEach(() => {
		composition.monochromePalettes = palettes;
		colorMode.mode = mode;
		colorMode.palette = index;
		background.include = saved.include;
		background.color = saved.color;
		flushSync();
	});

	it('converts from the active mono palette background', () => {
		const key = freshKey();
		const store = createBackgroundStore(key);
		expect(store.color).toBe('#123456');
		expect(store.include).toBe(true);
		flushSync();
		expect(stored(key)).toEqual({ $version: 1, data: { include: true, color: '#123456' } });
	});

	it('converts in Tavolozza with the same rule', () => {
		colorMode.mode = 'palette';
		expect(createBackgroundStore(freshKey()).color).toBe('#123456');
		colorMode.palette = 5;
		expect(createBackgroundStore(freshKey()).color).toBe('#ffffff');
	});

	it('a saved background wins over the palette', () => {
		const key = freshKey();
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 1, data: { include: false, color: '#abcdef' } })
		);
		const store = createBackgroundStore(key);
		expect({ include: store.include, color: store.color }).toEqual({
			include: false,
			color: '#abcdef'
		});
	});

	it('repairs a bad saved field and keeps the other', () => {
		const key = freshKey();
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 1, data: { include: false, color: 'red' } })
		);
		const store = createBackgroundStore(key);
		expect({ include: store.include, color: store.color }).toEqual({
			include: false,
			color: '#ffffff'
		});
	});

	it('palette changes do not move it', () => {
		const store = createBackgroundStore(freshKey());
		composition.monochromePalettes = [mono('#ffffff'), mono('#00ff00')];
		colorMode.palette = 0;
		flushSync();
		expect(store.color).toBe('#123456');
	});

	it('setBackgroundColor ignores non-hex', () => {
		setBackgroundColor('#112233');
		setBackgroundColor('nope');
		expect(background.color).toBe('#112233');
	});

	it('useBackgroundFromPalette copies the mono background, does nothing in Tavolozza', () => {
		setBackgroundColor('#000000');
		useBackgroundFromPalette();
		expect(background.color).toBe('#123456');

		setBackgroundColor('#000000');
		colorMode.mode = 'palette';
		expect(paletteBackground()).toBeNull();
		useBackgroundFromPalette();
		expect(background.color).toBe('#000000');
	});
});
