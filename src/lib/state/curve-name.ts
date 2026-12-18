import type { PathLibraryEntry } from '$lib/types';
import { m } from '$lib/paraglide/messages';

const BASE_ID = /^builtin-(\d+)$/;

/** The name to show for a curve: base curves are translated, the others keep their own. */
export function curveName(entry: PathLibraryEntry): string {
	const base = BASE_ID.exec(entry.id);
	return base ? m.library_base_curve_name({ index: Number(base[1]) + 1 }) : entry.name;
}

/** The name an imported file gives its curve: the file's own, without the extension. */
export function curveNameFromFile(fileName: string): string {
	return fileName.replace(/\.[^.]+$/, '').trim() || fileName;
}
