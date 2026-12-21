import { describe, it, expect, beforeEach } from 'vitest';
import { composition } from '$lib/state/composition-persistence.svelte';
import {
	activePaletteIndex,
	addFullPalette,
	addRingWithCurve,
	colorMode,
	duplicateRing,
	nextRingColor,
	reapplyScheme,
	removeFullPalette,
	removeRingFromComposition,
	reorderRings,
	setActivePalette,
	setColorMode,
	setRingColorOverride,
	updateFullPalette,
	updateMonochromePalette
} from '$lib/state/composition';

const BLACK = '#000000';
const WHITE = '#ffffff';
const FULL = ['#aa0000', '#00bb00', '#0000cc'];

const colors = () => composition.rings.map((r) => r.color);
const byId = () => Object.fromEntries(composition.rings.map((r) => [r.id, r.color]));
const add = (n: number) => {
	for (let i = 0; i < n; i++) addRingWithCurve('builtin-0');
};

beforeEach(() => {
	composition.rings = [];
	composition.monochromePalettes = [{ primary: BLACK, secondary: WHITE, background: WHITE }];
	composition.fullPalettes = [{ colors: [...FULL] }, { colors: ['#111111', '#222222'] }];
	colorMode.mode = 'monochrome';
	colorMode.palette = 0;
});

describe('new rings', () => {
	it('the first ring gets the primary colour', () => {
		add(1);
		expect(colors()).toEqual([BLACK]);
	});

	it('adding a ring in Monochrome does not flip the others', () => {
		add(3);
		const before = colors();
		add(1);
		expect(colors().slice(0, 3)).toEqual(before);
		expect(colors()[3]).toBe(before[2] === BLACK ? WHITE : BLACK);
	});

	it('in Palette the new ring continues the palette', () => {
		colorMode.mode = 'palette';
		add(3);
		expect(colors()).toEqual(FULL);
	});

	it('the next colour follows the outermost ring', () => {
		add(1);
		expect(nextRingColor()).toBe(WHITE);
	});
});

describe('structure changes never recolour', () => {
	it('reordering, removing and duplicating keep every colour', () => {
		colorMode.mode = 'palette';
		add(3);
		const before = byId();
		reorderRings(0, 2);
		expect(byId()).toEqual(before);
		removeRingFromComposition(1);
		const kept = byId();
		expect(Object.entries(kept).every(([id, c]) => before[id] === c)).toBe(true);
		const source = composition.rings[0];
		duplicateRing(0);
		expect(composition.rings[1].color).toBe(source.color);
		expect(composition.rings[0].color).toBe(source.color);
		expect(composition.rings[2].color).toBe(kept[composition.rings[2].id]);
	});
});

describe('colour actions', () => {
	it('reapplyScheme keeps exceptions', () => {
		add(3);
		setRingColorOverride(1, '#ff00ff');
		composition.rings = composition.rings.map((r) => ({ ...r, color: '#123456' }));
		reapplyScheme();
		expect(colors()).toEqual([BLACK, WHITE, BLACK]);
		expect(composition.rings[1].colorOverride).toBe('#ff00ff');
	});

	it('reapplyScheme in Palette uses palette colours', () => {
		colorMode.mode = 'palette';
		add(4);
		composition.rings = composition.rings.map((r) => ({ ...r, color: '#123456' }));
		reapplyScheme();
		expect(colors().every((c) => FULL.includes(c))).toBe(true);
	});

	it('choosing the active palette again changes nothing', () => {
		colorMode.mode = 'palette';
		add(3);
		const before = colors();
		setActivePalette(0);
		expect(colors()).toEqual(before);
	});

	it('choosing another palette recolours with it', () => {
		colorMode.mode = 'palette';
		add(3);
		setActivePalette(1);
		expect(colors().every((c) => ['#111111', '#222222'].includes(c))).toBe(true);
	});

	it('clicking the scheme already chosen changes nothing', () => {
		colorMode.mode = 'palette';
		add(4);
		const before = colors();
		for (let i = 0; i < 5; i++) setColorMode('palette');
		expect(colors()).toEqual(before);
	});

	it('editing the palette text keeps the colours still in it', () => {
		colorMode.mode = 'palette';
		add(3);
		updateFullPalette(0, { colors: ['#123456', ...FULL] });
		expect(colors()).toEqual(FULL);
		updateFullPalette(0, { colors: ['#123456', FULL[0], FULL[2]] });
		expect(colors()).toEqual([FULL[0], FULL[2], FULL[2]]);
	});

	it('choosing the scheme recolours with it', () => {
		colorMode.mode = 'palette';
		add(3);
		setColorMode('monochrome');
		expect(colors()).toEqual([BLACK, WHITE, BLACK]);
	});

	it('editing the active monochrome palette maps the colours', () => {
		add(3);
		composition.rings = composition.rings.map((r, i) => (i === 2 ? { ...r, color: '#123456' } : r));
		updateMonochromePalette(0, { primary: '#ff0000' });
		expect(colors()).toEqual(['#ff0000', WHITE, '#123456']);
	});

	it('removing a palette before the active one keeps it active', () => {
		colorMode.mode = 'palette';
		addFullPalette({ colors: ['#333333', '#444444'] });
		expect(activePaletteIndex()).toBe(2);
		add(3);
		const before = colors();
		removeFullPalette(0);
		expect(activePaletteIndex()).toBe(1);
		expect(composition.fullPalettes[1].colors).toEqual(['#333333', '#444444']);
		expect(colors()).toEqual(before);
	});

	it('removing the active palette recolours with the one taking its place', () => {
		colorMode.mode = 'palette';
		add(2);
		removeFullPalette(0);
		expect(activePaletteIndex()).toBe(0);
		expect(colors().every((c) => ['#111111', '#222222'].includes(c))).toBe(true);
	});

	it('a saved index beyond the palettes falls back to the last', () => {
		colorMode.palette = 5;
		expect(activePaletteIndex()).toBe(0);
		add(1);
		expect(colors()).toEqual([BLACK]);
	});
});

describe('setRingColorOverride', () => {
	it('sets, refuses a non-colour, and takes away', () => {
		add(1);
		setRingColorOverride(0, '#ff0000');
		expect(composition.rings[0].colorOverride).toBe('#ff0000');
		setRingColorOverride(0, 'red');
		expect(composition.rings[0].colorOverride).toBe('#ff0000');
		setRingColorOverride(0, null);
		expect(composition.rings[0].colorOverride).toBeNull();
	});
});
