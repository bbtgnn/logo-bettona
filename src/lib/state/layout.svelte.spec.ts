import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import {
	createLayoutStore,
	layout,
	legacyLayout,
	normalizeLayout,
	setLayoutMode,
	setSingleOffsetY,
	setSingleSize,
	type LayoutMode,
	type LayoutState
} from './layout.svelte';
import { kaleidoscope } from './kaleidoscope.svelte';
import { setScreenFormat, tela, type TelaState } from './tela.svelte';
import { history } from './history.svelte';
import { closeStep } from './fixtures/curve-project';

let counter = 0;
const freshKey = () => `test-layout-${++counter}`;
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const plain = (l: LayoutState): LayoutState => ({ mode: l.mode, single: { ...l.single } });

describe('layout store', () => {
	let saved: LayoutState;
	let savedTela: TelaState;
	let enabled: boolean;

	beforeEach(() => {
		saved = plain(layout);
		savedTela = { ...tela };
		enabled = kaleidoscope.enabled;
	});

	afterEach(() => {
		layout.mode = saved.mode;
		Object.assign(layout.single, saved.single);
		Object.assign(tela, savedTela);
		kaleidoscope.enabled = enabled;
		flushSync();
	});

	it('starts in Caleidoscopio when the old save had the kaleidoscope on, and saves it at once', () => {
		kaleidoscope.enabled = true;
		const key = freshKey();
		const store = createLayoutStore(key);
		expect(store.mode).toBe('kaleidoscope');
		flushSync();
		expect(stored(key)?.data?.mode).toBe('kaleidoscope');
	});

	it('starts in Singolo at the size the mark has today in the tela', () => {
		kaleidoscope.enabled = false;
		setScreenFormat('post-portrait');
		const store = createLayoutStore(freshKey());
		expect(store.mode).toBe('single');
		expect(store.single.size).toBeCloseTo(416 / 480, 10);
		expect(store.single.offsetX).toBe(0);
		expect(store.single.offsetY).toBe(0);
	});

	it('keeps a saved layout whatever the old kaleidoscope flag says', () => {
		kaleidoscope.enabled = true;
		const key = freshKey();
		localStorage.setItem(
			key,
			JSON.stringify({
				$version: 1,
				data: { mode: 'single', single: { size: 0.5, offsetX: 0, offsetY: 0 } }
			})
		);
		const store = createLayoutStore(key);
		expect(store.mode).toBe('single');
		expect(store.single.size).toBe(0.5);
	});

	it('normalizes each field on its own', () => {
		expect(normalizeLayout({ mode: 'pattern', single: { size: 'x', offsetX: 3 } })).toEqual({
			mode: 'single',
			single: { size: 1, offsetX: 0.5, offsetY: 0 }
		});
	});

	it('converts with the legacy size and no offset', () => {
		expect(legacyLayout(true, { width: 1, height: 1 })).toEqual({
			mode: 'kaleidoscope',
			single: { size: 536 / 600, offsetX: 0, offsetY: 0 }
		});
	});

	it('setters clamp and ignore an unknown mode', () => {
		setSingleSize(5);
		expect(layout.single.size).toBe(2);
		setSingleOffsetY(-1);
		expect(layout.single.offsetY).toBe(-0.5);
		setLayoutMode('single');
		setLayoutMode('foo' as LayoutMode);
		expect(layout.mode).toBe('single');
	});

	it('a mode change is one undo step', () => {
		setLayoutMode('single');
		closeStep();
		setLayoutMode('kaleidoscope');
		closeStep();
		history.undo();
		flushSync();
		expect(layout.mode).toBe('single');
	});
});
