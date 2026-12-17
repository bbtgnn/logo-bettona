import type { Path } from '$lib/types';

export class PathMorphError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'PathMorphError';
	}
}

/** Why two paths cannot be interpolated. A code, not a sentence: the UI translates it. */
export type PathMismatch = 'commands-mismatch' | 'coordinates-mismatch';

export type PathCompatibilityResult = { ok: true } | { ok: false; reason: PathMismatch };

const COORDS_PER_COMMAND: Record<string, number> = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };

function isSegment(cmd: string): boolean {
	return cmd === 'L' || cmd === 'Q' || cmd === 'C';
}

function coordinateCount(path: Path): number {
	return path.cmds.reduce((sum, cmd) => sum + (COORDS_PER_COMMAND[cmd] ?? 0), 0);
}

/** Paths morph when they have as many commands and each pair is equal or both are segments. */
export function validatePathCompatibility(primary: Path, secondary: Path): PathCompatibilityResult {
	if (primary.cmds.length !== secondary.cmds.length) {
		return { ok: false, reason: 'commands-mismatch' };
	}

	for (let i = 0; i < primary.cmds.length; i += 1) {
		const a = primary.cmds[i];
		const b = secondary.cmds[i];
		if (a !== b && !(isSegment(a) && isSegment(b))) {
			return { ok: false, reason: 'commands-mismatch' };
		}
	}

	if (
		primary.crds.length !== coordinateCount(primary) ||
		secondary.crds.length !== coordinateCount(secondary)
	) {
		return { ok: false, reason: 'coordinates-mismatch' };
	}

	return { ok: true };
}

/** Rewrites the segments at `indices` as cubics; Q uses the 2/3 rule, L has its controls on its ends. */
function raiseToCubic(path: Path, indices: Set<number>): Path {
	const cmds: Path['cmds'] = [];
	const crds: number[] = [];
	let ci = 0;
	let x = 0;
	let y = 0;
	path.cmds.forEach((cmd, i) => {
		const n = COORDS_PER_COMMAND[cmd] ?? 0;
		const c = path.crds.slice(ci, ci + n);
		ci += n;
		if (indices.has(i) && cmd === 'L') {
			cmds.push('C');
			crds.push(x, y, c[0], c[1], c[0], c[1]);
		} else if (indices.has(i) && cmd === 'Q') {
			cmds.push('C');
			crds.push(
				x + ((c[0] - x) * 2) / 3,
				y + ((c[1] - y) * 2) / 3,
				c[2] + ((c[0] - c[2]) * 2) / 3,
				c[3] + ((c[1] - c[3]) * 2) / 3,
				c[2],
				c[3]
			);
		} else {
			cmds.push(cmd);
			crds.push(...c);
		}
		if (n >= 2) {
			x = c[n - 2];
			y = c[n - 1];
		}
	});
	return { cmds, crds };
}

function clamp01(value: number): number {
	if (Number.isNaN(value)) {
		return 0;
	}

	if (value < 0) {
		return 0;
	}

	if (value > 1) {
		return 1;
	}

	return value;
}

export function interpolatePath(primary: Path, secondary: Path, t: number): Path {
	const compatibility = validatePathCompatibility(primary, secondary);
	if (!compatibility.ok) {
		throw new PathMorphError(`Paths cannot be interpolated: ${compatibility.reason}`);
	}

	// Only the indices where the two kinds differ are raised to cubic.
	const differing = new Set<number>();
	primary.cmds.forEach((cmd, i) => {
		if (cmd !== secondary.cmds[i]) differing.add(i);
	});
	const from = differing.size ? raiseToCubic(primary, differing) : primary;
	const to = differing.size ? raiseToCubic(secondary, differing) : secondary;

	const progress = clamp01(t);
	const crds = from.crds.map((start, index) => start + (to.crds[index] - start) * progress);

	return {
		cmds: [...from.cmds],
		crds
	};
}
