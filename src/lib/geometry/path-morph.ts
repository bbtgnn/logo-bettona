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

export function validatePathCompatibility(primary: Path, secondary: Path): PathCompatibilityResult {
	if (primary.cmds.length !== secondary.cmds.length) {
		return { ok: false, reason: 'commands-mismatch' };
	}

	for (let i = 0; i < primary.cmds.length; i += 1) {
		if (primary.cmds[i] !== secondary.cmds[i]) {
			return { ok: false, reason: 'commands-mismatch' };
		}
	}

	if (primary.crds.length !== secondary.crds.length) {
		return { ok: false, reason: 'coordinates-mismatch' };
	}

	return { ok: true };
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

	const progress = clamp01(t);
	const crds = primary.crds.map(
		(start, index) => start + (secondary.crds[index] - start) * progress
	);

	return {
		cmds: [...primary.cmds],
		crds
	};
}
