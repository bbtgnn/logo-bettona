import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import {
	createLayoutStore,
	layout,
	layoutPlacement,
	legacyLayout,
	normalizeLayout,
	setLayoutMode,
	setPatternArrangement,
	setPatternMarkRotation,
	setPatternOffsetX,
	setPatternOffsetY,
	setPatternRotation,
	setPatternRowShift,
	setPatternSize,
	setPatternSpacing,
	setPatternSpacingY,
	setSingleOffsetY,
	setSingleSize,
	type LayoutMode,
	type LayoutState
} from './layout.svelte';
import { kaleidoscope } from './kaleidoscope.svelte';
import { setScreenFormat, tela, type TelaState } from './tela.svelte';
import { history } from './history.svelte';
import { closeStep } from './fixtures/curve-project';
import { DEFAULT_PATTERN, type Arrangement } from '$lib/geometry/pattern';

let counter = 0;
const freshKey = () => `test-layout-${++counter}`;
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const plain = (l: LayoutState): LayoutState => ({
	mode: l.mode,
	single: { ...l.single },
	pattern: { ...l.pattern }
});

describe('layout store', () => {
	let saved: LayoutState;
	let savedTela: TelaState;
	let enabled: boolean | undefined;

	beforeEach(() => {
		saved = plain(layout);
		savedTela = { ...tela };
		enabled = kaleidoscope.enabled;
	});

	afterEach(() => {
		layout.mode = saved.mode;
		Object.assign(layout.single, saved.single);
		Object.assign(layout.pattern, saved.pattern);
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
		expect(
			normalizeLayout({
				mode: 'mosaic',
				single: { size: 'x', offsetX: 3 },
				pattern: {
					arrangement: 'zigzag',
					size: 9,
					spacing: 'x',
					spacingY: 'x',
					rowShift: 4,
					markRotation: -15,
					rotation: 400,
					offsetX: 3,
					offsetY: null
				}
			})
		).toEqual({
			mode: 'single',
			single: { size: 1, offsetX: 0.5, offsetY: 0 },
			pattern: {
				arrangement: 'grid',
				size: 2,
				spacing: 0.1,
				spacingY: null,
				rowShift: 1,
				markRotation: 345,
				rotation: 40,
				offsetX: 0.5,
				offsetY: 0
			}
		});
	});

	it('keeps a saved pattern', () => {
		const saved = {
			mode: 'pattern',
			single: { size: 0.5, offsetX: 0, offsetY: 0 },
			pattern: {
				arrangement: 'bricks',
				size: 0.4,
				spacing: 0,
				spacingY: 0.3,
				rowShift: 0.25,
				markRotation: 45,
				rotation: 360,
				offsetX: -0.5,
				offsetY: 0.2
			}
		};
		expect(normalizeLayout(saved)).toEqual(saved);
	});

	it('keeps a C3 save, adds the pattern and backs it up', () => {
		const key = freshKey();
		const single = { size: 0.5, offsetX: 0.1, offsetY: 0 };
		const raw = JSON.stringify({ $version: 1, data: { mode: 'kaleidoscope', single } });
		localStorage.setItem(key, raw);
		const store = createLayoutStore(key);
		flushSync();
		const expected = { mode: 'kaleidoscope', single, pattern: DEFAULT_PATTERN };
		expect(plain(store)).toEqual(expected);
		expect(stored(key)).toEqual({ $version: 3, data: expected });
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBe(raw);
	});

	it('keeps a C4 save, adds the arrangement and backs it up', () => {
		const key = freshKey();
		const single = { size: 0.5, offsetX: 0, offsetY: 0 };
		const raw = JSON.stringify({
			$version: 2,
			data: { mode: 'pattern', single, pattern: { size: 0.4, spacing: 0 } }
		});
		localStorage.setItem(key, raw);
		const store = createLayoutStore(key);
		flushSync();
		const expected = {
			mode: 'pattern',
			single,
			pattern: { ...DEFAULT_PATTERN, size: 0.4, spacing: 0 }
		};
		expect(plain(store)).toEqual(expected);
		expect(stored(key)).toEqual({ $version: 3, data: expected });
		expect(localStorage.getItem(`bettona-backup:${key}:v2`)).toBe(raw);
	});

	it('converts with the legacy size and no offset', () => {
		expect(legacyLayout(true, { width: 1, height: 1 })).toEqual({
			mode: 'kaleidoscope',
			single: { size: 536 / 600, offsetX: 0, offsetY: 0 },
			pattern: DEFAULT_PATTERN
		});
	});

	it('setters clamp and ignore an unknown mode', () => {
		setSingleSize(5);
		expect(layout.single.size).toBe(2);
		setSingleOffsetY(-1);
		expect(layout.single.offsetY).toBe(-0.5);
		setPatternSize(0.05);
		expect(layout.pattern.size).toBe(0.1);
		setPatternSpacing(-1);
		expect(layout.pattern.spacing).toBe(0);
		setPatternSpacing(9);
		expect(layout.pattern.spacing).toBe(2);
		setLayoutMode('single');
		setLayoutMode('foo' as LayoutMode);
		expect(layout.mode).toBe('single');
	});

	it('the pattern setters keep each value within its limits', () => {
		setPatternArrangement('hexagons');
		setPatternArrangement('zigzag' as Arrangement);
		setPatternSpacingY(9);
		setPatternRowShift(1.5);
		setPatternMarkRotation(-15);
		setPatternRotation(400);
		setPatternOffsetX(0.8);
		setPatternOffsetY(-0.8);
		expect(layout.pattern).toMatchObject({
			arrangement: 'hexagons',
			spacingY: 2,
			rowShift: 1,
			markRotation: 345,
			rotation: 40,
			offsetX: 0.5,
			offsetY: -0.5
		});
		setPatternSpacingY(null);
		expect(layout.pattern.spacingY).toBeNull();
	});

	it('an arrangement change is one undo step', () => {
		setPatternArrangement('grid');
		closeStep();
		setPatternArrangement('bricks');
		closeStep();
		history.undo();
		flushSync();
		expect(layout.pattern.arrangement).toBe('grid');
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

	it('the pattern has its own size and no offset', () => {
		Object.assign(layout.single, { size: 0.8, offsetX: 0.2, offsetY: 0.1 });
		layout.pattern.size = 0.3;
		setLayoutMode('pattern');
		expect(layoutPlacement()).toEqual({ size: 0.3, offsetX: 0, offsetY: 0 });
		setLayoutMode('single');
		expect(layoutPlacement()).toEqual({ size: 0.8, offsetX: 0.2, offsetY: 0.1 });
	});

	it('a pattern change is one undo step', () => {
		setPatternSpacing(0.1);
		closeStep();
		setPatternSpacing(0.5);
		closeStep();
		history.undo();
		flushSync();
		expect(layout.pattern.spacing).toBe(0.1);
	});
});
