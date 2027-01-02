import paper from 'paper';
import { importSvg, type SvgImportError } from '$lib/geometry/svg-import';
import { m } from '$lib/paraglide/messages';
import type { Path } from '$lib/types';
import { curveNameFromFile } from './curve-name';
import { showToast } from './toasts.svelte';

const refusals: Record<SvgImportError, (about: { file: string }) => string> = {
	unreadable: m.editor_svg_unreadable,
	'no-path': m.editor_svg_no_path,
	compound: m.editor_svg_compound,
	flat: m.editor_svg_flat
};

// The files are read on a scope of their own: the canvas and the editor have theirs.
let scope: paper.PaperScope | undefined;

/**
 * The curve of an SVG file, called as the file. Null when there is none to take. A notice says
 * why, or that the file had more than the one taken.
 */
export async function readCurveFile(file: File): Promise<{ name: string; path: Path } | null> {
	if (!scope) {
		scope = new paper.PaperScope();
		scope.setup(new paper.Size(1, 1));
	}
	const result = await importSvg(file, scope);
	if (!result.ok) {
		showToast({ message: refusals[result.reason]({ file: file.name }) });
		return null;
	}
	if (result.found > 1) showToast({ message: m.toast_svg_one_of({ count: result.found }) });
	return { name: curveNameFromFile(file.name), path: result.path };
}
