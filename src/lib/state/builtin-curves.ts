import type { Path, PathLibraryEntry } from '$lib/types';
import { scalePath, mirrorX } from '$lib/geometry/path-transform';
import { DEFAULT_RING_PATH } from './default';

const CMDS3: Path['cmds'] = ['M', 'C', 'C'];

// The base curves: the starting and the arrival shape of the four rings of the
// June mark (its save is in fixtures/saved-projects.ts).
const BASE: Path[] = [
	// ring 1, starting shape
	{
		cmds: CMDS3,
		crds: [
			20, 134.8309709191255, 52, 134.72570776123075, 39.43817613081838, 95.94731430356411,
			68.68899521531102, 75.99677928888472, 90.43200751345759, 61.16694744979107, 146,
			62.76723670515267, 180, 65.60443479127704
		]
	},
	// ring 1, arrival shape
	{
		cmds: CMDS3,
		crds: [
			22, 78.31347501774673, 54, 78.20821185985199, 126.43817613081838, 157.42981840218536,
			155.68899521531102, 137.47928338750597, 177.4320075134576, 122.64945154841232, 146,
			53.24974080377392, 180, 56.08693888989829
		]
	},
	// ring 2, starting shape
	{
		cmds: CMDS3,
		crds: [
			22, 62.792538944554764, 61, 62.687275786660024, 64.43817613081838, 157.9088823289934,
			93.68899521531102, 137.958347314314, 115.43200751345759, 123.12851547522035, 116,
			85.72880473058197, 180, 87.56600281670634
		]
	},
	// ring 2, arrival shape
	{
		cmds: CMDS3,
		crds: [
			20, 134.993013591891, 59, 134.88775043399627, 39.43817613081838, 81.10935697632965,
			68.68899521531102, 61.15882196165026, 90.43200751345759, 46.328990122556604, 116,
			131.92927937791822, 180, 84.7664774640426
		]
	},
	// ring 3, starting shape
	{
		cmds: CMDS3,
		crds: [
			20, 114.03641266166139, 59, 113.93114950376665, 42.43817613081838, 92.15275604610002,
			71.68899521531102, 72.20222103142063, 93.43200751345759, 57.37238919232698, 101,
			62.972678447688594, 180, 63.80987653381297
		]
	},
	// ring 3, arrival shape
	{
		cmds: CMDS3,
		crds: [
			20, 130.27643523882892, 59, 130.17117208093418, 94.43817613081838, 166.39277862326756,
			123.68899521531102, 146.44224360858817, 145.4320075134576, 131.6124117694945, 101,
			79.21270102485613, 180, 80.0498991109805
		]
	},
	// ring 4, starting shape
	{
		cmds: CMDS3,
		crds: [
			20, 141.03095181744004, 59, 140.9256886595453, 24.438176130818377, 93.14729520187869,
			53.688995215311024, 73.1967601871993, 75.43200751345759, 58.366928348105645, 180,
			30.75451657861113, 180, 90.80441568959164
		]
	},
	// ring 4, arrival shape
	{
		cmds: CMDS3,
		crds: [
			20, 130.27643523882892, 59, 130.17117208093418, 27.438176130818377, 81.39277862326756,
			56.688995215311024, 61.44224360858817, 78.43200751345759, 46.612411769494514, 101,
			79.21270102485613, 180, 80.0498991109805
		]
	}
];

export const BUILTIN_CURVES: PathLibraryEntry[] = BASE.map((path, i) => ({
	...entry(path, i),
	builtin: true
}));

/**
 * Curves 9, 10 and 11: base ones until 2027-01, now in no list. Their shapes stay here for the
 * works that use them, which may have no saved library: loading one makes it a custom curve
 * (`linkToLibrary` in composition-persistence), under the id its rings cite. The first two are
 * curve 1 flattened and curve 3 mirrored, the third is the arc of the old starting ring.
 */
export const RETIRED_CURVES: PathLibraryEntry[] = [
	scalePath(BASE[0], 1, 0.6),
	mirrorX(BASE[2]),
	DEFAULT_RING_PATH
].map((path, i) => entry(path, BASE.length + i));

function entry(path: Path, index: number): PathLibraryEntry {
	return { id: `builtin-${index}`, name: `Curva ${index + 1}`, createdAt: 0, path };
}

/**
 * The entries with every missing base curve put in front; the rest keeps its order. What was
 * saved as a base curve and is no longer one goes.
 */
export function withBuiltinCurves(entries: PathLibraryEntry[]): PathLibraryEntry[] {
	const base = new Set(BUILTIN_CURVES.map((c) => c.id));
	const kept = entries.filter((e) => !e.builtin || base.has(e.id));
	const present = new Set(kept.map((e) => e.id));
	const missing = BUILTIN_CURVES.filter((c) => !present.has(c.id)).map((c) => structuredClone(c));
	return [...missing, ...kept];
}
