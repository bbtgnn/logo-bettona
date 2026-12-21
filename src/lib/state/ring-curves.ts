import { COORDS_PER_COMMAND } from '$lib/geometry/path-to-svg';
import { resolveRingColor } from '$lib/color/ring-color';
import { resolveRingHeight } from '$lib/geometry/ring-height';
import type { DrawableRing, Path, PathLibraryEntry, Ring } from '$lib/types';
import { freeName } from './free-name';
import { samePath, validPath } from './stored-shapes';

type Naming = {
	shape: (ring: { name?: string }, index: number) => string;
	arrival: (startingCurve: PathLibraryEntry) => string;
};

/** The ring with its shapes, height and colour in hand; an unset or unknown id gives no shape. */
export function resolveRing(
	ring: Ring,
	curves: readonly PathLibraryEntry[],
	globalHeight: number
): DrawableRing {
	const { curveId, arrivalCurveId, ...base } = ring;
	const find = (id: string | null) => curves.find((c) => c.id === id)?.path ?? null;
	return {
		...base,
		color: resolveRingColor(ring),
		ringHeight: resolveRingHeight(ring, globalHeight),
		templatePath: find(curveId),
		secondaryTemplatePath: find(arrivalCurveId)
	};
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
): { rings: Ring[]; added: PathLibraryEntry[] } {
	const added: PathLibraryEntry[] = [];
	const known = (): PathLibraryEntry[] => [...curves, ...added];

	const unique = (field: 'id' | 'name', wanted: string, separator: string) =>
		freeName(
			(n) => (n === 1 ? wanted : `${wanted}${separator}${n}`),
			known().map((c) => c[field])
		);

	function curveFor(path: Path, avoid: string | null, id: string, name: string): string {
		const same = known().find((c) => c.id !== avoid && samePath(c.path, path));
		if (same) return same.id;
		const entry: PathLibraryEntry = {
			id: unique('id', id, '-'),
			name: unique('name', name, ' '),
			createdAt: now,
			path: { cmds: [...path.cmds], crds: [...path.crds] }
		};
		added.push(entry);
		return entry.id;
	}

	const linked = rings.map((ring, index): Ring => {
		const { templatePath, secondaryTemplatePath, ...rest } = ring;
		if (isLinked(ring)) {
			const arrival = typeof rest.arrivalCurveId === 'string' ? rest.arrivalCurveId : null;
			return { ...rest, arrivalCurveId: arrival } as Ring;
		}
		const base = rest as Omit<Ring, 'curveId' | 'arrivalCurveId'>;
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
