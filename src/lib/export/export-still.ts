import { previewPresenter } from '$lib/components/preview-presenter.svelte';
import { background } from '$lib/state/background.svelte';
import { exportFileName, type StillKind } from './file-name';
import { saveFile } from './save-file';

/** Saves Composizione as it is now, as a PNG or an SVG. */
export async function exportStill(kind: StillKind): Promise<void> {
	// Before the file is ready: the tela can change meanwhile.
	const name = exportFileName(kind);
	const options = { includeBackground: background.include };
	const file =
		kind === 'png' ? await previewPresenter.pngFile(options) : previewPresenter.svgFile(options);
	if (file) saveFile(file, name);
}
