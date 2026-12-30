import { m } from '$lib/paraglide/messages';
import { LAYOUT_LABELS, layout } from '$lib/state/layout.svelte';
import { tela, telaPixelSize, telaVideoSize } from '$lib/state/tela.svelte';
import type { VideoFormat } from './video-recorder';

/** What a still image can be saved as. */
export type StillKind = 'png' | 'svg';

const inPixels = ({ width, height }: { width: number; height: number }) => [`${width}x${height}`];

/** The sheet as a printer calls it; the resolution only where there are pixels. */
function sheet(kind: StillKind): string[] {
	return [
		tela.printFormat,
		...(tela.orientation === 'landscape' ? [m.composition_orientation_landscape()] : []),
		...(kind === 'png' ? [`${tela.dpi}dpi`] : [])
	];
}

/**
 * The name of a file that is exported now: the word for a mark, the layout and the size, in the
 * current language. "marchio-pattern-a3-600dpi.png".
 */
export function exportFileName(kind: StillKind | VideoFormat): string {
	const still = kind === 'png' || kind === 'svg';
	const size = !still
		? inPixels(telaVideoSize())
		: tela.destination === 'print'
			? sheet(kind)
			: inPixels(telaPixelSize());
	const words = [m.export_file_mark(), LAYOUT_LABELS[layout.mode](), ...size];
	return `${words.join('-').toLowerCase()}.${kind}`;
}
