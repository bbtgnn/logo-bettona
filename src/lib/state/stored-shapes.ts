import type {
	ColorMode,
	ColorModeState,
	GridOptions,
	Path,
	PathLibrary,
	PathLibraryEntry
} from '$lib/types';
import { PRINT_FORMATS, type Orientation, type PrintFormatId } from '$lib/geometry/print-format';
import { isRecord } from './persisted-codec';

// The old 'manual' mode is gone: it reads as monochrome (its colours became exceptions).
const COLOR_MODES: ColorMode[] = ['monochrome', 'palette'];
const PATH_COMMANDS = ['M', 'L', 'Q', 'C', 'Z'];

export function normalizeColorMode(data: unknown): ColorModeState {
	const source = isRecord(data) ? data : {};
	const mode = COLOR_MODES.find((m) => m === source.mode) ?? 'monochrome';
	const palette =
		typeof source.palette === 'number' && Number.isInteger(source.palette) && source.palette >= 0
			? source.palette
			: 0;
	return { mode, palette };
}

export type CanvasFormatState = { printFormat: PrintFormatId | null; orientation: Orientation };

export function normalizeCanvasFormat(data: unknown): CanvasFormatState {
	const source = isRecord(data) ? data : {};
	const printFormat = PRINT_FORMATS.find((f) => f.id === source.printFormat)?.id ?? null;
	const orientation: Orientation = source.orientation === 'landscape' ? 'landscape' : 'portrait';
	return { printFormat, orientation };
}

export type CompositionUiState = { expandedRings: Record<number, boolean> };

export function normalizeUiState(data: unknown): CompositionUiState {
	const expandedRings: Record<number, boolean> = {};
	if (isRecord(data) && isRecord(data.expandedRings)) {
		for (const [key, value] of Object.entries(data.expandedRings)) {
			if (typeof value === 'boolean') expandedRings[Number(key)] = value;
		}
	}
	return { expandedRings };
}

export function validPath(value: unknown): Path | null {
	if (!isRecord(value) || !Array.isArray(value.cmds) || !Array.isArray(value.crds)) return null;
	if (!value.cmds.every((c) => typeof c === 'string' && PATH_COMMANDS.includes(c))) return null;
	if (!value.crds.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
	return { cmds: value.cmds as Path['cmds'], crds: value.crds as number[] };
}

function validGridOptions(value: unknown): GridOptions | null {
	if (
		isRecord(value) &&
		typeof value.visible === 'boolean' &&
		typeof value.snap === 'boolean' &&
		typeof value.density === 'number' &&
		Number.isFinite(value.density)
	) {
		return { visible: value.visible, snap: value.snap, density: value.density };
	}
	return null;
}

export function samePath(a: Path, b: Path): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Keeps the valid curves. A curve saved with its own arrival shape (older saves) becomes
 * two consecutive curves: the original and one named by `arrivalName`. Ids stay unique.
 */
export function normalizePathLibrary(
	data: unknown,
	arrivalName: (name: string) => string
): PathLibrary {
	const entries: PathLibraryEntry[] = [];
	if (!isRecord(data) || !Array.isArray(data.entries)) return { entries };
	const used = new Set<string>();
	for (const raw of data.entries) {
		if (isRecord(raw) && typeof raw.id === 'string' && raw.id !== '') used.add(raw.id);
	}
	const seen = new Set<string>();
	for (const raw of data.entries) {
		if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id === '') continue;
		if (seen.has(raw.id)) continue;
		const path = validPath(raw.path);
		if (!path) continue;
		seen.add(raw.id);
		const entry: PathLibraryEntry = {
			id: raw.id,
			name: typeof raw.name === 'string' ? raw.name : '',
			createdAt:
				typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : 0,
			path
		};
		if (raw.builtin === true) entry.builtin = true;
		const grid = validGridOptions(raw.gridOptions);
		if (grid) entry.gridOptions = grid;
		entries.push(entry);
		const arrival = validPath(raw.secondaryPath);
		if (arrival && !samePath(arrival, path)) {
			let id = `${raw.id}-arrival`;
			while (used.has(id)) id += '-arrival';
			used.add(id);
			entries.push({
				id,
				name: arrivalName(entry.name),
				createdAt: entry.createdAt,
				path: arrival
			});
		}
	}
	return { entries };
}
