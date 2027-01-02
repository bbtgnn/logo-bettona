import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { Composition, Path, Ring } from '$lib/types';
import { RETIRED_CURVES, withBuiltinCurves } from './builtin-curves';
import {
	COMPOSITION_STORAGE_VERSION,
	createPersistedComposition,
	manualColorsAsExceptions,
	normalizeComposition,
	takeRingsLinked
} from './composition-persistence.svelte';
import { DEFAULT_COMPOSITION, DEFAULT_RING_PATH } from './default';
import { FOUR_RINGS_WITH_MORPH, MORPH_JUST_CREATED } from './fixtures/saved-projects';
import { history } from './history.svelte';
import { switchLocale } from './locale.svelte';
import { addCurve, pathLibrary, removeEntry, renameEntry } from './path-library';
import { flushPersistedWrites } from './persisted.svelte';
import { resolveRing } from './ring-curves';

function makeComposition(): Composition {
	return {
		baseRadius: 100,
		ringIncrement: 60,
		copies: 4,
		ringHeight: 0.12,
		rings: [
			{
				id: 'test-ring',
				color: '#000000',
				curveId: 'builtin-0',
				arrivalCurveId: null,
				morphT: 0,
				ringHeightOverride: 0.4
			}
		],
		monochromePalettes: [{ primary: '#000', secondary: '#fff', background: '#fff' }],
		fullPalettes: [{ colors: ['#000', '#fff'] }]
	};
}

const LINE: Path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

type SavedComposition = Record<string, unknown> & { rings: Record<string, unknown>[] };

/** A composition as saved while each ring carried its own shapes. */
function savedWithShapes(rings?: Record<string, unknown>[]): SavedComposition {
	const ring = {
		id: 'test-ring',
		color: '#000000',
		templatePath: LINE,
		secondaryTemplatePath: null,
		morphT: 0,
		ringHeight: 0.4
	};
	return { ...makeComposition(), rings: rings ?? [ring] };
}

/** The rings as they are drawn, as plain data. */
/** The rings as they are drawn, as plain data (without the exception field: only the height counts). */
const looks = (rings: Ring[], height = 0.12) =>
	rings.map((ring) => {
		const drawn: Record<string, unknown> = resolveRing(
			$state.snapshot(ring),
			$state.snapshot(pathLibrary.entries),
			height
		);
		delete drawn.ringHeightOverride;
		return drawn;
	});
const userCurves = () => pathLibrary.entries.filter((e) => !e.builtin);

const storedData = (k: string) => JSON.parse(localStorage.getItem(k) ?? 'null')?.data;

let key = '';
let counter = 0;

beforeEach(() => {
	counter += 1;
	key = `test-composition-${counter}`;
	localStorage.clear();
	switchLocale('it');
	pathLibrary.entries = withBuiltinCurves([]);
	flushSync();
	history.commit();
});

describe('createPersistedComposition', () => {
	it('persists non-wave changes to localStorage under the given key', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.baseRadius = 200;
		});

		const stored = storedData(key);
		expect(stored.baseRadius).toBe(200);
	});

	it('does not write to localStorage when only ring.wave changes', () => {
		const state = createPersistedComposition(key, makeComposition());

		// Establish a known stored baseline via a non-wave change.
		flushSync(() => {
			state.baseRadius = 150;
		});
		const before = localStorage.getItem(key);

		// Mutating only wave must not change what is stored.
		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				wave: { amplitude: 0.4, crests: 3, phase: 1.2 }
			}));
		});

		expect(localStorage.getItem(key)).toBe(before);
	});

	it('never includes a wave key in the stored blob', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				wave: { amplitude: 0.4, crests: 3, phase: 1.2 }
			}));
			state.baseRadius = 175; // force a write
		});

		const stored = storedData(key);
		expect(stored.rings[0].wave).toBeUndefined();
		expect(stored.baseRadius).toBe(175);
	});

	it('loads a previously stored wave-less composition unchanged', () => {
		const saved = makeComposition();
		saved.baseRadius = 321;
		localStorage.setItem(key, JSON.stringify(saved));

		const state = createPersistedComposition(key, makeComposition());
		expect(state.baseRadius).toBe(321);
	});

	it('persists ring.waveConfig to localStorage', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				waveConfig: { crests: 5, amplitudeGain: 0.8, phaseSpeed: 1.0 }
			}));
		});

		const stored = storedData(key);
		expect(stored.rings[0].waveConfig).toEqual({ crests: 5, amplitudeGain: 0.8, phaseSpeed: 1.0 });
	});

	it('strips ring.wave but preserves ring.waveConfig in the same write', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				wave: { amplitude: 0.4, crests: 3, phase: 1.2 },
				waveConfig: { crests: 4, amplitudeGain: 0.5, phaseSpeed: 2.0 }
			}));
			state.baseRadius = 175; // force a write (wave-only change wouldn't trigger)
		});

		const stored = storedData(key);
		expect(stored.rings[0].wave).toBeUndefined();
		expect(stored.rings[0].waveConfig).toEqual({ crests: 4, amplitudeGain: 0.5, phaseSpeed: 2.0 });
	});

	it('does not write to localStorage when only ring.zoneDrive changes', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.baseRadius = 150;
		});
		const before = localStorage.getItem(key);

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				zoneDrive: { bassPush: 10, midPush: 5, trebleRetract: 3, trebleVibrate: 2 }
			}));
		});

		expect(localStorage.getItem(key)).toBe(before);
	});

	it('never includes a zoneDrive key in the stored blob', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				zoneDrive: { bassPush: 10, midPush: 5, trebleRetract: 3, trebleVibrate: 2 }
			}));
			state.baseRadius = 175; // force a write
		});

		const stored = storedData(key);
		expect(stored.rings[0].zoneDrive).toBeUndefined();
		expect(stored.baseRadius).toBe(175);
	});

	it('persists ring.zoneConfig to localStorage', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				zoneConfig: { bass: 0.8, mid: 0.4, treble: 0.6 }
			}));
		});

		const stored = storedData(key);
		expect(stored.rings[0].zoneConfig).toEqual({ bass: 0.8, mid: 0.4, treble: 0.6 });
	});

	it('strips zoneDrive but preserves zoneConfig in the same write', () => {
		const state = createPersistedComposition(key, makeComposition());

		flushSync(() => {
			state.rings = state.rings.map((ring) => ({
				...ring,
				zoneDrive: { bassPush: 10, midPush: 5, trebleRetract: 3, trebleVibrate: 2 },
				zoneConfig: { bass: 0.9, mid: 0.5, treble: 0.1 }
			}));
			state.baseRadius = 175;
		});

		const stored = storedData(key);
		expect(stored.rings[0].zoneDrive).toBeUndefined();
		expect(stored.rings[0].zoneConfig).toEqual({ bass: 0.9, mid: 0.5, treble: 0.1 });
	});

	it('converts a composition saved before versioning, keeping a backup of the original', () => {
		const raw = JSON.stringify({ ...savedWithShapes(), baseRadius: 321 });
		localStorage.setItem(key, raw);
		const state = createPersistedComposition(key, makeComposition());
		expect(state.baseRadius).toBe(321);
		expect(state.rings[0].id).toBe('test-ring');
		expect(localStorage.getItem(`bettona-backup:${key}:v0`)).toBe(raw);
		expect(JSON.parse(localStorage.getItem(key) ?? 'null').$version).toBe(4);
	});

	it('keeps legacy per-ring copies when loading an old save', () => {
		const legacy = savedWithShapes();
		delete legacy.copies;
		legacy.rings[0].copies = 12;
		localStorage.setItem(key, JSON.stringify(legacy));
		const state = createPersistedComposition(key, makeComposition());
		expect(state.copies).toBe(12);
	});

	it('saves the ids minted for legacy rings on first load', () => {
		const legacy = savedWithShapes();
		delete legacy.rings[0].id;
		localStorage.setItem(key, JSON.stringify(legacy));
		const state = createPersistedComposition(key, makeComposition());
		expect(state.rings[0].id.length).toBeGreaterThan(0);
		expect(storedData(key).rings[0].id).toBe(state.rings[0].id);
	});

	it('fills fields missing from the saved data with the initial values', () => {
		const partial = makeComposition() as unknown as Record<string, unknown>;
		delete partial.ringIncrement;
		localStorage.setItem(key, JSON.stringify(partial));
		expect(createPersistedComposition(key, makeComposition()).ringIncrement).toBe(
			makeComposition().ringIncrement
		);
	});

	it('keeps the old proportion only when the save has it', () => {
		expect(DEFAULT_COMPOSITION).not.toHaveProperty('aspectRatio');
		localStorage.setItem(key, JSON.stringify(makeComposition()));
		expect(createPersistedComposition(key, DEFAULT_COMPOSITION)).not.toHaveProperty('aspectRatio');
		localStorage.setItem(key, JSON.stringify({ ...makeComposition(), aspectRatio: '16:9' }));
		expect(createPersistedComposition(key, DEFAULT_COMPOSITION).aspectRatio).toBe('16:9');
	});

	it('falls back to the initial composition when saved data has no rings array', () => {
		localStorage.setItem(key, JSON.stringify({ $version: 1, data: { baseRadius: 5 } }));
		const state = createPersistedComposition(key, makeComposition());
		expect($state.snapshot(state)).toEqual(makeComposition());
	});
});

describe('curves that are no longer base ones', () => {
	/** Loads a composition saved with a ring on each of these curves. */
	function load(...curves: (string | [start: string, arrival: string])[]) {
		const rings = curves.map((curve, i) => {
			const [curveId, arrivalCurveId] = Array.isArray(curve) ? curve : [curve, null];
			return { id: `r${i}`, color: '#000000', curveId, arrivalCurveId, morphT: 0 };
		});
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 4, data: { ...makeComposition(), rings } })
		);
		return createPersistedComposition(key, makeComposition());
	}
	const savedIds = () => storedData('path-library')?.entries.map((e: { id: string }) => e.id);

	it('a ring keeps its shape, and its curve becomes a custom one', () => {
		const state = load('builtin-9', 'builtin-0');
		expect(state.rings.map((r) => r.curveId)).toEqual(['builtin-9', 'builtin-0']);
		expect($state.snapshot(userCurves())).toMatchObject([
			{ id: 'builtin-9', name: 'Curva 10', path: RETIRED_CURVES[1].path }
		]);
		flushSync();
		expect(savedIds()).toContain('builtin-9');
		expect(history.commit()).toBeNull();
	});

	it('an arrival shape does too', () => {
		load(['builtin-0', 'builtin-8']);
		expect(userCurves().map((c) => c.id)).toEqual(['builtin-8']);
	});

	it('adds none when no ring uses them', () => {
		load('builtin-0', ['builtin-7', 'builtin-6']);
		expect(userCurves()).toEqual([]);
	});

	it('takes another name when a custom curve has that one', () => {
		addCurve({ name: 'Curva 10', path: LINE });
		load('builtin-9');
		expect(userCurves().map((c) => c.name)).toEqual(['Curva 10', 'Curva 10 2']);
	});

	it('loading again adds nothing and keeps the name it was given', () => {
		load('builtin-9');
		renameEntry('builtin-9', 'Mia');
		load('builtin-9');
		expect(userCurves().map((c) => c.name)).toEqual(['Mia']);
	});

	it('stays once it is a custom one, also when no ring uses it', () => {
		load('builtin-9');
		load('builtin-0');
		flushSync();
		expect(userCurves().map((c) => c.id)).toEqual(['builtin-9']);
		expect(savedIds()).toContain('builtin-9');
	});

	it('does not come back once deleted', () => {
		load('builtin-9');
		removeEntry('builtin-9');
		load('builtin-0');
		expect(userCurves()).toEqual([]);
	});

	it('is not shared with the list in the code', () => {
		load('builtin-9');
		userCurves()[0].path.crds[0] = -1;
		expect(RETIRED_CURVES[1].path.crds[0]).not.toBe(-1);
	});
});

describe('a project whose rings carry their own shapes', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	const saveV1 = (rings: Record<string, unknown>[]) => {
		const raw = JSON.stringify({ $version: 1, data: savedWithShapes(rings) });
		localStorage.setItem(key, raw);
		return raw;
	};

	it.each([
		['the June mark', FOUR_RINGS_WITH_MORPH],
		['a morph just created', MORPH_JUST_CREATED]
	])(
		'a project saved by the previous version looks the same and keeps a backup (%s)',
		(_, saved) => {
			const raw = saveV1(saved);
			const state = createPersistedComposition(key, makeComposition());
			expect(looks(state.rings)).toEqual(saved);
			expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBe(raw);
			const stored = localStorage.getItem(key) ?? '';
			expect(JSON.parse(stored).$version).toBe(4);
			expect(stored).not.toMatch(/templatePath/i);
		}
	);

	it('names the new curves after the ring and the curve it starts from', () => {
		const unnamed = { ...savedWithShapes().rings[0], id: 'x' };
		const onBaseCurve = {
			...unnamed,
			id: 'y',
			templatePath: DEFAULT_RING_PATH,
			secondaryTemplatePath: DEFAULT_RING_PATH
		};
		// What is shown for a base curve is its translated name.
		switchLocale('en');
		saveV1([...MORPH_JUST_CREATED, unnamed, onBaseCurve]);
		const state = createPersistedComposition(key, makeComposition());
		expect(userCurves().map((c) => c.name)).toEqual([
			'Curve 11',
			'Petali',
			'Petali · arrival',
			'Ring 2',
			'Curve 11 · arrival'
		]);
		expect(state.rings[2].curveId).toBe('builtin-10');
	});

	it('keeps the old save while the library cannot be written', () => {
		const raw = saveV1(MORPH_JUST_CREATED);
		const setItem = Storage.prototype.setItem;
		const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
			this: Storage,
			name: string,
			value: string
		) {
			if (name === 'path-library') throw new DOMException('full', 'QuotaExceededError');
			setItem.call(this, name, value);
		});
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		const state = createPersistedComposition(key, makeComposition());
		flushSync();
		expect(localStorage.getItem(key)).toBe(raw);
		expect(looks(state.rings)).toEqual(MORPH_JUST_CREATED);

		blocked.mockRestore();
		flushPersistedWrites();
		expect(storedData(key).rings[0].curveId).toBe(state.rings[0].curveId);
		expect(storedData('path-library').entries.map((e: { id: string }) => e.id)).toContain(
			state.rings[0].curveId
		);
	});

	it('keeps the old library too while its backup cannot be written', () => {
		const backup = 'bettona-backup:path-library:v1';
		const setItem = Storage.prototype.setItem;
		const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
			this: Storage,
			name: string,
			value: string
		) {
			if (name === backup) throw new DOMException('full', 'QuotaExceededError');
			setItem.call(this, name, value);
		});
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const oldCurve = { id: 'old', name: 'Vecchia', createdAt: 1, path: LINE };
		const oldLibrary = JSON.stringify({ $version: 1, data: { entries: [oldCurve] } });
		localStorage.setItem('path-library', oldLibrary);
		window.dispatchEvent(
			new StorageEvent('storage', { key: 'path-library', newValue: oldLibrary })
		);
		flushSync();

		const raw = saveV1(MORPH_JUST_CREATED);
		const state = createPersistedComposition(key, makeComposition());
		flushSync();
		flushPersistedWrites();
		expect(userCurves().map((c) => c.name)).toEqual(['Vecchia', 'Petali', 'Petali · arrivo']);
		expect(localStorage.getItem('path-library')).toBe(oldLibrary);
		expect(localStorage.getItem(key)).toBe(raw);

		blocked.mockRestore();
		flushPersistedWrites();
		expect(localStorage.getItem(backup)).toBe(oldLibrary);
		expect(storedData('path-library').entries.map((e: { id: string }) => e.id)).toContain(
			state.rings[0].curveId
		);
		expect(storedData(key).rings[0].curveId).toBe(state.rings[0].curveId);
	});

	it('converting is not an undo step', () => {
		const before = history.latestStepId;
		saveV1(MORPH_JUST_CREATED);
		createPersistedComposition(key, makeComposition());
		flushSync();
		expect(userCurves()).toHaveLength(2);
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});

	it('links rings of an old save written by another tab', () => {
		const state = createPersistedComposition(key, makeComposition());
		flushSync();
		history.commit();
		const before = history.latestStepId;
		const raw = saveV1(MORPH_JUST_CREATED);
		window.dispatchEvent(new StorageEvent('storage', { key, newValue: raw }));
		flushSync();
		expect(looks(state.rings)).toEqual(MORPH_JUST_CREATED);
		expect(userCurves().map((c) => c.name)).toEqual(['Petali', 'Petali · arrivo']);
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBe(raw);
		expect(storedData(key).rings[0].curveId).toBe(state.rings[0].curveId);
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});

	describe('tells once that rings now use library curves', () => {
		beforeEach(() => {
			takeRingsLinked();
		});
		const saveV2 = () =>
			localStorage.setItem(key, JSON.stringify({ $version: 2, data: makeComposition() }));

		it('when saved rings are converted at load', () => {
			saveV1(MORPH_JUST_CREATED);
			createPersistedComposition(key, makeComposition());
			expect(takeRingsLinked()).toBe(true);
			expect(takeRingsLinked()).toBe(false);
		});
		it('when their curves were already in the library', () => {
			saveV1(FOUR_RINGS_WITH_MORPH);
			createPersistedComposition(key, makeComposition());
			expect(userCurves()).toEqual([]);
			expect(takeRingsLinked()).toBe(true);
		});
		it.each([
			['on a first visit', () => {}],
			['on data already converted', saveV2],
			['on rings without a shape', () => void saveV1([{ id: 'a', templatePath: null }])],
			['on data that is not a project', () => localStorage.setItem(key, '{"rings":3}')]
		])('but not %s', (_label, save) => {
			save();
			createPersistedComposition(key, makeComposition());
			expect(takeRingsLinked()).toBe(false);
		});
		it('but not for an old save another tab writes', () => {
			const state = createPersistedComposition(key, makeComposition());
			const raw = saveV1(MORPH_JUST_CREATED);
			window.dispatchEvent(new StorageEvent('storage', { key, newValue: raw }));
			expect(looks(state.rings)).toEqual(MORPH_JUST_CREATED);
			expect(takeRingsLinked()).toBe(false);
		});
	});

	it('leaves a ring alone when its curve is not in the library', () => {
		const ring = { ...makeComposition().rings[0], curveId: 'gone' };
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 4, data: { ...makeComposition(), rings: [ring] } })
		);
		const state = createPersistedComposition(key, makeComposition());
		expect(state.rings[0].curveId).toBe('gone');
		expect(looks(state.rings)[0].templatePath).toBeNull();
		expect(localStorage.getItem(`bettona-backup:${key}:v4`)).toBeNull();
	});
});

describe('heights in a saved project', () => {
	const ring = (id: string, height: number) => ({
		id,
		color: '#000000',
		curveId: 'builtin-0',
		arrivalCurveId: null,
		morphT: 0,
		ringHeight: height
	});
	const saveV2 = (heights: number[]) => {
		const data = { ...makeComposition(), rings: heights.map((h, i) => ring(`r${i}`, h)) };
		delete (data as Record<string, unknown>).ringHeight;
		const raw = JSON.stringify({ $version: 2, data });
		localStorage.setItem(key, raw);
		return raw;
	};
	const exceptions = (rings: Ring[]) => rings.map((r) => r.ringHeightOverride ?? null);
	const drawnHeights = (rings: Ring[], height: number) =>
		rings.map((r) => resolveRing(r, pathLibrary.entries, height).ringHeight);

	it('a save with mixed heights opens with the same heights, as exceptions', () => {
		const raw = saveV2([0.2, 0.12, 0.12, 0.12]);
		const state = createPersistedComposition(key, makeComposition());
		expect(state.ringHeight).toBe(0.12);
		expect(exceptions(state.rings)).toEqual([0.2, null, null, null]);
		expect(drawnHeights(state.rings, state.ringHeight)).toEqual([0.2, 0.12, 0.12, 0.12]);
		expect(localStorage.getItem(`bettona-backup:${key}:v2`)).toBe(raw);
		flushPersistedWrites();
		const stored = JSON.parse(localStorage.getItem(key)!);
		expect(stored.$version).toBe(4);
		expect(stored.data.rings.some((r: object) => 'ringHeight' in r)).toBe(false);
	});

	it('a save whose rings all have another height keeps it as their exceptions', () => {
		saveV2([0.3, 0.3]);
		const state = createPersistedComposition(key, makeComposition());
		expect(state.ringHeight).toBe(0.12);
		expect(exceptions(state.rings)).toEqual([0.3, 0.3]);
	});

	it('converting is idempotent', () => {
		const saved = {
			...makeComposition(),
			rings: [ring('a', 0.2), ring('b', 0.12)]
		} as unknown as Composition;
		delete (saved as Record<string, unknown>).ringHeight;
		const once = normalizeComposition(saved);
		expect(normalizeComposition(once)).toEqual(once);
	});

	it('converting heights is not an undo step', () => {
		const before = history.latestStepId;
		saveV2([0.2, 0.12]);
		createPersistedComposition(key, makeComposition());
		flushSync();
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});
});

describe('normalizeComposition', () => {
	it('migrates a legacy {main,bg} palette to primary/secondary/background', () => {
		const legacy = {
			...DEFAULT_COMPOSITION,
			monochromePalettes: [{ main: '#123456', bg: '#abcdef' }]
		} as unknown as Parameters<typeof normalizeComposition>[0];
		const out = normalizeComposition(legacy);
		expect(out.monochromePalettes[0]).toEqual({
			primary: '#123456',
			secondary: '#abcdef',
			background: '#abcdef'
		});
	});

	it('leaves already-migrated palettes unchanged (idempotent)', () => {
		const out = normalizeComposition(DEFAULT_COMPOSITION);
		expect(out.monochromePalettes[0]).toEqual(DEFAULT_COMPOSITION.monochromePalettes[0]);
	});
});

describe('colours chosen in the old Manual mode', () => {
	const BLACK = '#000000';
	const WHITE = '#ffffff';
	const ring = (id: string, color: string, colorOverride?: string): Ring => ({
		id,
		color,
		curveId: 'builtin-0',
		arrivalCurveId: null,
		morphT: 0,
		...(colorOverride ? { colorOverride } : {})
	});
	const withRings = (rings: Ring[]): Composition => ({
		...makeComposition(),
		monochromePalettes: [{ primary: BLACK, secondary: WHITE, background: WHITE }],
		rings
	});
	const look = (rings: Ring[]) => rings.map((r) => r.colorOverride ?? r.color);

	it('become exceptions over the monochrome scheme, with the same look', () => {
		const saved = withRings([ring('a', '#ff0000'), ring('b', BLACK), ring('c', '#00ff00')]);
		const out = manualColorsAsExceptions(saved, 0);
		expect(out.rings.map((r) => r.color)).toEqual([BLACK, WHITE, BLACK]);
		expect(out.rings.map((r) => r.colorOverride ?? null)).toEqual(['#ff0000', BLACK, '#00ff00']);
		expect(look(out.rings)).toEqual(look(saved.rings));
	});

	it('a colour equal to the scheme makes no exception', () => {
		const out = manualColorsAsExceptions(withRings([ring('a', WHITE), ring('b', BLACK)]), 0);
		expect(out.rings.map((r) => r.colorOverride ?? null)).toEqual([null, null]);
	});

	it('a ring that has an exception stays as it is, and converting twice changes nothing', () => {
		const saved = withRings([ring('a', '#123456', '#ff0000'), ring('b', '#00ff00')]);
		const once = manualColorsAsExceptions(saved, 0);
		expect(once.rings[0]).toEqual(saved.rings[0]);
		expect(manualColorsAsExceptions(once, 0)).toEqual(once);
	});

	it('a palette index beyond the palettes uses the last one', () => {
		const saved = withRings([ring('a', '#ff0000')]);
		expect(manualColorsAsExceptions(saved, 9).rings[0].color).toBe(BLACK);
	});

	it('a save in Manual opens with its colours as exceptions, after a backup', () => {
		localStorage.setItem(
			'color-mode',
			JSON.stringify({ $version: 1, data: { mode: 'manual', palette: 0 } })
		);
		const raw = JSON.stringify({
			$version: 3,
			data: withRings([ring('a', '#ff0000'), ring('b', '#00ff00')])
		});
		localStorage.setItem(key, raw);
		const state = createPersistedComposition(key, makeComposition());
		expect(state.rings.map((r) => r.colorOverride ?? null)).toEqual(['#ff0000', '#00ff00']);
		expect(localStorage.getItem(`bettona-backup:${key}:v3`)).toBe(raw);
		flushPersistedWrites();
		expect(JSON.parse(localStorage.getItem(key)!).$version).toBe(4);
		localStorage.removeItem('color-mode');
	});

	it('without Manual the colours are left alone', () => {
		localStorage.setItem(
			'color-mode',
			JSON.stringify({ $version: 1, data: { mode: 'palette', palette: 0 } })
		);
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 3, data: withRings([ring('a', '#ff0000')]) })
		);
		const state = createPersistedComposition(key, makeComposition());
		expect(state.rings[0]).toMatchObject({ color: '#ff0000' });
		expect(state.rings[0].colorOverride ?? null).toBeNull();
		localStorage.removeItem('color-mode');
	});

	it('the saved version is 4', () => {
		expect(COMPOSITION_STORAGE_VERSION).toBe(4);
	});

	it('an exception that is not a colour goes away', () => {
		const saved = withRings([
			{ ...ring('a', BLACK), colorOverride: 'red' },
			{ ...ring('b', BLACK), colorOverride: 3 as unknown as string },
			ring('c', BLACK, '#ff0000')
		]);
		const out = normalizeComposition(saved);
		expect(out.rings.map((r) => r.colorOverride ?? null)).toEqual([null, null, '#ff0000']);
	});
});
