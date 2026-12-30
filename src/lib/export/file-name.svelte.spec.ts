import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { layout, setLayoutMode, type LayoutMode } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import {
	setFreeRatio,
	setScreenFormat,
	tela,
	telaVideoSize,
	type TelaState
} from '$lib/state/tela.svelte';
import { exportFileName } from './file-name';

describe('exportFileName', () => {
	const before = { ...tela };
	const { mode } = layout;
	beforeEach(() => switchLocale('it'));
	afterEach(() => {
		Object.assign(tela, before);
		setLayoutMode(mode);
		switchLocale('en');
	});
	const sheet = (
		printFormat: TelaState['printFormat'],
		orientation: TelaState['orientation'],
		dpi: TelaState['dpi']
	) => Object.assign(tela, { destination: 'print', printFormat, orientation, dpi });

	it.each<[string, () => void, LayoutMode, Parameters<typeof exportFileName>[0], string]>([
		[
			'a screen format',
			() => setScreenFormat('post-portrait'),
			'single',
			'png',
			'marchio-singolo-1080x1350.png'
		],
		[
			'free proportions',
			() => setFreeRatio('16:9'),
			'pattern',
			'svg',
			'marchio-pattern-1920x1080.svg'
		],
		[
			'a sheet, with its resolution',
			() => sheet('a3', 'portrait', 600),
			'pattern',
			'png',
			'marchio-pattern-a3-600dpi.png'
		],
		[
			'a sheet that lies down',
			() => sheet('a4', 'landscape', 300),
			'single',
			'png',
			'marchio-singolo-a4-orizzontale-300dpi.png'
		],
		[
			'a sheet as SVG: it has no resolution',
			() => sheet('a3', 'portrait', 600),
			'kaleidoscope',
			'svg',
			'marchio-caleidoscopio-a3.svg'
		],
		[
			'the video of a sheet: its size in pixels',
			() => sheet('a3', 'portrait', 600),
			'kaleidoscope',
			'mp4',
			'marchio-caleidoscopio-1358x1920.mp4'
		]
	])('%s', (_what, set, layoutMode, kind, name) => {
		set();
		setLayoutMode(layoutMode);
		expect(exportFileName(kind)).toBe(name);
	});

	it('the video has the size the name says', () => {
		sheet('a3', 'portrait', 600);
		expect(telaVideoSize()).toEqual({ width: 1358, height: 1920 });
	});

	it('speaks the language of the app', () => {
		switchLocale('en');
		setScreenFormat('post-square');
		setLayoutMode('kaleidoscope');
		expect(exportFileName('webm')).toBe('mark-kaleidoscope-1080x1080.webm');
		sheet('letter', 'landscape', 150);
		expect(exportFileName('png')).toBe('mark-kaleidoscope-letter-landscape-150dpi.png');
	});
});
