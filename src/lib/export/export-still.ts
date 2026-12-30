import { previewPresenter } from '$lib/components/preview-presenter.svelte';
import { m } from '$lib/paraglide/messages';
import { background } from '$lib/state/background.svelte';
import { exportStatus } from '$lib/state/export-status.svelte';
import { dismissToast, showToast } from '$lib/state/toasts.svelte';
import { exportFileName, type StillKind } from './file-name';
import { saveFile } from './save-file';

/** A page that is not shown paints nothing: after this long the file is made all the same. */
const NO_PAINT_MS = 250;

/** The page has shown what changed until now. */
function painted(): Promise<void> {
	return new Promise((resolve) => {
		// A frame's callbacks run before it is painted, a timer set there after.
		requestAnimationFrame(() => setTimeout(resolve));
		setTimeout(resolve, NO_PAINT_MS);
	});
}

let failureNotice = -1;

/**
 * Saves Composizione as it is now, as a PNG or an SVG: one file at a time. A large sheet keeps
 * the page busy, so `exportStatus.preparing` is on screen first. A notice says the name of the
 * file, or that it could not be made: that one stays until it is closed, or until the next file.
 */
export async function exportStill(kind: StillKind): Promise<void> {
	if (exportStatus.preparing || exportStatus.rendering) return;
	exportStatus.preparing = kind;
	dismissToast(failureNotice);
	try {
		await painted();
		// Read together with the picture, which is drawn at once: the tela can change meanwhile.
		const name = exportFileName(kind);
		const options = { includeBackground: background.include };
		const file =
			kind === 'png' ? await previewPresenter.pngFile(options) : previewPresenter.svgFile(options);
		if (!file) throw new Error(`No ${kind} was made`);
		saveFile(file, name);
		showToast({ message: m.export_done({ name }) });
	} catch (e) {
		console.error(e);
		failureNotice = showToast({ message: m.export_still_failed(), durationMs: null });
	} finally {
		exportStatus.preparing = null;
	}
}
