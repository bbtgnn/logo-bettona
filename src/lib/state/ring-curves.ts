import { COORDS_PER_COMMAND } from '$lib/geometry/path-to-svg';
import type { DrawableRing, Path, PathLibraryEntry, RingBase } from '$lib/types';
import { samePath, validPath } from './stored-shapes';

export type { RingBase };

/** A ring that refers to its shapes by library curve id. */
export type LinkedRing = RingBase & { curveId: string | null; arrivalCurveId: string | null };

type Naming = {
	shape: (ring: { name?: string }, index: number) => string;
	arrival: (startingCurve: PathLibraryEntry) => string;
};

/** The ring with its shapes in hand; an unset or unknown id gives no shape. */
export function resolveRing(ring: LinkedRing, curves: readonly PathLibraryEntry[]): DrawableRing {
	const { curveId, arrivalCurveId, ...base } = ring;
	const find = (id: string | null) => curves.find((c) => c.id === id)?.path ?? null;
	return { ...base, templatePath: find(curveId), secondaryTemplatePath: find(arrivalCurveId) };
}

function readableShape(value: unknown): Path | null {
	const path = validPath(value);
	if (!path || path.cmds.length === 0) return null;
	const expected = path.cmds.reduce((sum, cmd) => sum + COORDS_PER_COMMAND[cmd], 0);
	return expected === path.crds.length ? path : null;
}

/** The arrival shape the drawing used: same commands and as many coordinates as the start. */
function sameStructure(a: Path, b: Path): boolean {
	return (
		a.cmds.length === b.cmds.length &&
		a.cmds.every((cmd, i) => cmd === b.cmds[i]) &&
		a.crds.length === b.crds.length
	);
}

function isLinked(ring: Record<string, unknown>): boolean {
	return (
		Object.prototype.hasOwnProperty.call(ring, 'curveId') &&
		(ring.curveId === null || typeof ring.curveId === 'string')
	);
}

/**
 * Converts saved rings that carry their own shapes into rings that refer to curves.
 * A shape equal to a curve in `curves` links to it; any other becomes a new curve,
 * returned in `added`. Rings that already refer to curves pass through.
 */
export function linkRings(
	rings: readonly Record<string, unknown>[],
	curves: readonly PathLibraryEntry[],
	names: Naming,
	now: number
): { rings: LinkedRing[]; added: PathLibraryEntry[] } {
	const added: PathLibraryEntry[] = [];
	const known = (): PathLibraryEntry[] => [...curves, ...added];

	function uniqueId(wanted: string): string {
		const taken = new Set(known().map((c) => c.id));
		let id = wanted;
		for (let n = 2; taken.has(id); n += 1) id = `${wanted}-${n}`;
		return id;
	}

	function uniqueName(wanted: string): string {
		const taken = new Set(known().map((c) => c.name));
		let name = wanted;
		for (let n = 2; taken.has(name); n += 1) name = `${wanted} ${n}`;
		return name;
	}

	function curveFor(path: Path, avoid: string | null, id: string, name: string): string {
		const same = known().find((c) => c.id !== avoid && samePath(c.path, path));
		if (same) return same.id;
		const entry: PathLibraryEntry = {
			id: uniqueId(id),
			name: uniqueName(name),
			createdAt: now,
			path
		};
		added.push(entry);
		return entry.id;
	}

	const linked = rings.map((ring, index): LinkedRing => {
		const { templatePath, secondaryTemplatePath, ...rest } = ring;
		if (isLinked(ring)) {
			const arrival = typeof rest.arrivalCurveId === 'string' ? rest.arrivalCurveId : null;
			return { ...rest, arrivalCurveId: arrival } as LinkedRing;
		}
		const base = rest as Omit<LinkedRing, 'curveId' | 'arrivalCurveId'>;
		const start = readableShape(templatePath);
		if (!start) return { ...base, curveId: null, arrivalCurveId: null };

		const ringId = typeof ring.id === 'string' ? ring.id : String(index);
		const label = typeof ring.name === 'string' ? ring.name : undefined;
		const curveId = curveFor(
			start,
			null,
			`ring-curve-${ringId}`,
			names.shape({ name: label }, index)
		);

		const arrival = readableShape(secondaryTemplatePath);
		if (!arrival || !sameStructure(start, arrival)) {
			return { ...base, curveId, arrivalCurveId: null };
		}
		const startingCurve = known().find((c) => c.id === curveId)!;
		const arrivalCurveId = curveFor(
			arrival,
			curveId,
			`ring-arrival-${ringId}`,
			names.arrival(startingCurve)
		);
		return { ...base, curveId, arrivalCurveId };
	});

	return { rings: linked, added };
}
