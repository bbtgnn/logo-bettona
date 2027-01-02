import type { Composition, PathLibraryEntry, Ring } from '$lib/types';
import { applyMonochrome, isHexColor } from '$lib/color/apply';
import { m } from '$lib/paraglide/messages';
import { RETIRED_CURVES } from './builtin-curves';
import { baseCurveName, curveName } from './curve-name';
import { DEFAULT_COMPOSITION } from './default';
import { freeName } from './free-name';
import { withoutHistory } from './history.svelte';
import { pathLibrary } from './path-library';
import { linkRings } from './ring-curves';
import { newRingId } from './ring-id';
import { ringLabel } from './ring-label';
import { asConversion, createPersisted } from './persisted.svelte';
import { decodeStored, isRecord } from './persisted-codec';

/**
 * Schema version of the saved composition. 0 = saved before versioning; up to 1 each ring
 * carries its own shapes; from 2 rings refer to library curves by id; from 3 the mark has
 * a ring height and a ring keeps only its exception to it; from 4 a ring may have a colour
 * exception, and the colours of the old Manual mode are such exceptions.
 */
export const COMPOSITION_STORAGE_VERSION = 4;

/** Where the colour mode is saved (see `colorMode` in composition.ts). */
const COLOR_MODE_KEY = 'color-mode';

/**
 * The saved palette index when the saved colour mode is the old Manual one, else null.
 * Read raw: the composition loads before the colour mode store, which then converts it.
 */
function savedManualPalette(): number | null {
	let raw: string | null;
	try {
		raw = localStorage.getItem(COLOR_MODE_KEY);
	} catch {
		return null;
	}
	const decoded = decodeStored(raw, 1);
	if (decoded.kind !== 'stored' || !isRecord(decoded.data) || decoded.data.mode !== 'manual')
		return null;
	const palette = decoded.data.palette;
	return typeof palette === 'number' && Number.isInteger(palette) && palette >= 0 ? palette : 0;
}

/**
 * Colours chosen in the old Manual mode → the monochrome scheme's colours, with each ring
 * whose colour differs keeping it as its exception: the same look. Idempotent: a ring
 * with an exception is left as it is.
 */
export function manualColorsAsExceptions(c: Composition, palette: number): Composition {
	const palettes = c.monochromePalettes ?? [];
	const mono = palettes[Math.max(0, Math.min(palette, palettes.length - 1))] ?? {
		primary: '#000000',
		secondary: '#ffffff',
		background: '#ffffff'
	};
	const scheme = applyMonochrome(mono, c.rings.length);
	return {
		...c,
		rings: c.rings.map((ring, i) => {
			if (ring.colorOverride != null) return ring;
			return ring.color === scheme[i]
				? { ...ring, color: scheme[i] }
				: { ...ring, color: scheme[i], colorOverride: ring.color };
		})
	};
}

/** A saved colour exception that is not a colour goes away. */
function validColorExceptions(c: Composition): Composition {
	if (
		!c.rings?.some(
			(r) => 'colorOverride' in r && r.colorOverride !== null && !isHexColor(r.colorOverride)
		)
	)
		return c;
	return {
		...c,
		rings: c.rings.map((ring) => {
			if (
				ring.colorOverride === null ||
				ring.colorOverride === undefined ||
				isHexColor(ring.colorOverride)
			)
				return ring;
			const rest = { ...ring };
			delete rest.colorOverride;
			return rest;
		})
	};
}

/** The mark height a save without one gets (the height new rings always had). */
const DEFAULT_MARK_HEIGHT = 0.12;

/**
 * Saved ring heights → the mark height and per-ring exceptions, with the same look: a ring
 * whose height differs from the mark's keeps it as an exception. Idempotent: a ring with
 * no `ringHeight` of its own is left as it is.
 */
function heightsAsExceptions(c: Composition): Composition {
	const markHeight =
		typeof (c as { ringHeight?: unknown }).ringHeight === 'number'
			? c.ringHeight
			: DEFAULT_MARK_HEIGHT;
	const rings = c.rings?.map((ring) => {
		const saved = (ring as { ringHeight?: unknown }).ringHeight;
		if (typeof saved !== 'number') return ring;
		const rest = { ...ring } as Record<string, unknown>;
		delete rest.ringHeight;
		if (Math.abs(saved - markHeight) > 1e-9) rest.ringHeightOverride = saved;
		return rest as unknown as Ring;
	});
	return { ...c, ringHeight: markHeight, ...(rings ? { rings } : {}) };
}

// Single source of truth for which Ring fields are audio-driven transients that
// must never reach localStorage. Both the runtime strip and the PersistedRing type
// derive from this list, so adding a transient field updates strip + type together.
const TRANSIENT_RING_FIELDS = ['wave', 'zoneDrive'] as const;
type TransientRingField = (typeof TRANSIENT_RING_FIELDS)[number];

/** A Ring as persisted: audio-driven transient fields removed. */
export type PersistedRing = Omit<Ring, TransientRingField>;
/** A Composition as persisted: every ring stripped of its transient fields. */
export type PersistedComposition = Omit<Composition, 'rings'> & { rings: PersistedRing[] };

/**
 * Returns a copy of the composition with transient fields (`TRANSIENT_RING_FIELDS`)
 * removed from every ring. Persistence and the dirty-check both operate on this
 * shape, so audio-driven transients never reach localStorage and a reload never
 * restores them.
 */
function stripTransients(composition: Composition): PersistedComposition {
	return {
		...composition,
		rings: composition.rings.map((ring) => {
			const rest = { ...ring };
			for (const field of TRANSIENT_RING_FIELDS) delete rest[field];
			return rest;
		})
	};
}

type LegacyMono = { main?: string; bg?: string };

/**
 * Backfills a stable `id` on any ring that lacks one (legacy saved data predates
 * the field). Existing ids pass through untouched. Runs on every load and cross-tab
 * sync so the in-memory composition always has fully-identified rings.
 */
export function ensureRingIds(c: Composition): Composition {
	if (c.rings?.every((r) => typeof (r as { id?: string }).id === 'string' && r.id.length > 0)) {
		return c;
	}
	return {
		...c,
		rings: c.rings.map((r) =>
			typeof (r as { id?: string }).id === 'string' && r.id.length > 0
				? r
				: { ...r, id: newRingId() }
		)
	};
}

/**
 * Migrates persisted monochrome palettes from the legacy `{main,bg}` shape to
 * `{primary,secondary,background}`. Idempotent: already-migrated entries pass through.
 * Mapping secondary+background both to the old `bg` preserves the previous look exactly.
 */
export function normalizeComposition(c: Composition): Composition {
	const palettes = c.monochromePalettes?.map((p) => {
		const legacy = p as LegacyMono;
		if (legacy.main !== undefined || legacy.bg !== undefined) {
			const primary = legacy.main ?? '#000000';
			const bg = legacy.bg ?? '#ffffff';
			return { primary, secondary: bg, background: bg };
		}
		return p;
	});
	const src = palettes ? { ...c, monochromePalettes: palettes } : c;
	const copies =
		typeof (src as { copies?: unknown }).copies === 'number'
			? (src as { copies: number }).copies
			: typeof (src.rings?.[0] as { copies?: unknown })?.copies === 'number'
				? (src.rings[0] as unknown as { copies: number }).copies
				: 8;
	const ringsWithoutCopies = src.rings?.map((r) => {
		const rest = { ...r } as Record<string, unknown>;
		delete rest.copies;
		return rest as (typeof src.rings)[number];
	});
	const withCopies = {
		...(ringsWithoutCopies ? { ...src, rings: ringsWithoutCopies } : src),
		copies
	} as Composition;
	return validColorExceptions(ensureRingIds(heightsAsExceptions(withCopies)));
}

/**
 * Saved data → in-memory composition. Anything that is not a composition (no `rings`
 * array) yields a copy of `fallback`. Otherwise the saved data is normalized FIRST and
 * only then laid over `fallback` for missing fields: normalizeComposition derives the
 * global `copies` from the first ring only when the data has none, so merging the
 * fallback (copies 8) first would silently change the look of an old save.
 */
export function normalizeStoredComposition(data: unknown, fallback: Composition): Composition {
	if (!isRecord(data) || !Array.isArray(data.rings)) return structuredClone(fallback);
	const normalized = normalizeComposition({
		...data,
		rings: data.rings.filter(isRecord)
	} as unknown as Composition);
	return { ...structuredClone(fallback), ...normalized };
}

/** The retired base curves the library does not have, as custom curves: a name no other has. */
function missingRetiredCurves(): PathLibraryEntry[] {
	const taken = pathLibrary.entries.map(curveName);
	return RETIRED_CURVES.filter((c) => !pathLibrary.entries.some((e) => e.id === c.id)).map((c) => {
		const name = baseCurveName(c.id) ?? c.name;
		return {
			...structuredClone(c),
			name: freeName((n) => (n === 1 ? name : `${name} ${n}`), taken)
		};
	});
}

/**
 * Rings saved with their own shapes → rings that refer to library curves, adding the
 * curves the library does not have: those shapes, and the retired base curves some ring
 * uses. The app does this on its own: it is not an undo step.
 */
function linkToLibrary(c: Composition): Composition {
	const retired = missingRetiredCurves();
	const { rings, added } = linkRings(
		c.rings,
		[...pathLibrary.entries, ...retired],
		{
			shape: ringLabel,
			arrival: (start) => m.library_arrival_name({ name: curveName(start) })
		},
		Date.now()
	);
	const cited = new Set(rings.flatMap((r) => [r.curveId, r.arrivalCurveId]));
	const entering = [...retired.filter((curve) => cited.has(curve.id)), ...added];
	if (entering.length > 0) {
		withoutHistory(() =>
			asConversion(pathLibrary, () => {
				pathLibrary.entries = [...pathLibrary.entries, ...entering];
			})
		);
	}
	return { ...c, rings };
}

let ringsLinked = false;

/**
 * True once, after the composition saved in this browser was loaded and some of its rings
 * went from shapes of their own to library curves. For the UI, which tells the designer.
 */
export function takeRingsLinked(): boolean {
	const linked = ringsLinked;
	ringsLinked = false;
	return linked;
}

/**
 * A `$state` composition saved through the versioned store, always after the library its
 * rings refer to. `serialize` strips the audio-driven transients, so a frame that changes
 * only `ring.wave` performs no write.
 */
export function createPersistedComposition(key: string, initial: Composition): Composition {
	let loading = true;
	const state = createPersisted<Composition>({
		key,
		version: COMPOSITION_STORAGE_VERSION,
		initial,
		normalize: (data) => {
			const stored = normalizeStoredComposition(data, initial);
			const manual = savedManualPalette();
			const saved = manual === null ? stored : manualColorsAsExceptions(stored, manual);
			const linked = linkToLibrary(saved);
			ringsLinked ||=
				loading &&
				linked.rings.some((r, i) => r.curveId !== null && saved.rings[i].curveId !== r.curveId);
			return linked;
		},
		serialize: stripTransients,
		savedAfter: [pathLibrary]
	});
	loading = false;
	return state;
}

export const composition = createPersistedComposition('composition', DEFAULT_COMPOSITION);
