import type { PathLibraryEntry } from '$lib/types';
import { m } from '$lib/paraglide/messages';

const BASE_ID = /^builtin-(\d+)$/;

/** The translated name that goes with the id of a base curve; null for any other id. */
export function baseCurveName(id: string): string | null {
	const base = BASE_ID.exec(id);
	return base ? m.library_base_curve_name({ index: Number(base[1]) + 1 }) : null;
}

/** The name to show for a curve: base curves are translated, the others keep their own. */
export function curveName(entry: PathLibraryEntry): string {
	return (entry.builtin ? baseCurveName(entry.id) : null) ?? entry.name;
}

/** The name an imported file gives its curve: the file's own, without the extension. */
export function curveNameFromFile(fileName: string): string {
	return fileName.replace(/\.[^.]+$/, '').trim() || fileName;
}
