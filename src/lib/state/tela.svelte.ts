import type { AspectRatio } from '$lib/types';
import {
	ASPECT_RATIOS,
	proportionToCanvasSize,
	ratioToCanvasSize
} from '$lib/geometry/aspect-ratio';
import {
	PRINT_FORMATS,
	orientedDimensionsMm,
	printFormatPixelSize,
	type Orientation,
	type PrintFormatId
} from '$lib/geometry/print-format';
import {
	FREE_LONG_SIDE,
	SCREEN_FORMATS,
	screenFormatForRatio,
	type ScreenFormatId
} from '$lib/geometry/screen-format';
import { composition } from './composition-persistence.svelte';
import { createPersisted } from './persisted.svelte';
import { isRecord } from './persisted-codec';
import { currentLocale } from './locale.svelte';

/**
 * The Tela: where the composition is going. Schermo e social sizes it in pixels (a
 * format, or free proportions); Stampa by a sheet, its orientation and a DPI. The
 * screen canvas, the PNG and the SVG take their size from here and nowhere else.
 */
export type Destination = 'screen' | 'print';
export type Dpi = 150 | 300 | 600;
export const DPI_PRESETS: Dpi[] = [150, 300, 600];

export type TelaState = {
	destination: Destination;
	screenFormat: ScreenFormatId | 'free';
	freeRatio: AspectRatio;
	printFormat: PrintFormatId;
	orientation: Orientation;
	dpi: Dpi;
};

const DEFAULT_TELA: TelaState = {
	destination: 'screen',
	screenFormat: 'post-square',
	freeRatio: '1:1',
	printFormat: 'a4',
	orientation: 'portrait',
	dpi: 300
};

const DESTINATIONS: Destination[] = ['screen', 'print'];
const ORIENTATIONS: Orientation[] = ['portrait', 'landscape'];
const SCREEN_FORMAT_IDS: (ScreenFormatId | 'free')[] = [...SCREEN_FORMATS.map((f) => f.id), 'free'];
const PRINT_FORMAT_IDS: PrintFormatId[] = PRINT_FORMATS.map((f) => f.id);

const pick = <T>(list: readonly T[], value: unknown, fallback: T): T =>
	list.includes(value as T) ? (value as T) : fallback;

/** Saved data → a valid tela; each invalid or missing field takes its default. */
export function normalizeTela(data: unknown): TelaState {
	const d = isRecord(data) ? data : {};
	return {
		destination: pick(DESTINATIONS, d.destination, DEFAULT_TELA.destination),
		screenFormat: pick(SCREEN_FORMAT_IDS, d.screenFormat, DEFAULT_TELA.screenFormat),
		freeRatio: pick(ASPECT_RATIOS, d.freeRatio, DEFAULT_TELA.freeRatio),
		printFormat: pick(PRINT_FORMAT_IDS, d.printFormat, DEFAULT_TELA.printFormat),
		orientation: pick(ORIENTATIONS, d.orientation, DEFAULT_TELA.orientation),
		dpi: pick(DPI_PRESETS, d.dpi, DEFAULT_TELA.dpi)
	};
}

/**
 * The tela that shows what the app showed before it had a destination: the old aspect
 * ratio (as the matching screen format, else as free proportions) or the old print format.
 */
export function legacyTela(
	aspectRatio: AspectRatio | undefined,
	printFormat: PrintFormatId | null,
	orientation: Orientation
): TelaState {
	const ratio = pick(ASPECT_RATIOS, aspectRatio, DEFAULT_TELA.freeRatio);
	return {
		destination: printFormat ? 'print' : 'screen',
		screenFormat: screenFormatForRatio(ratio) ?? 'free',
		freeRatio: ratio,
		printFormat: printFormat ?? DEFAULT_TELA.printFormat,
		orientation,
		dpi: DEFAULT_TELA.dpi
	};
}

/** Version 1 held only the print format; the screen side came from composition.aspectRatio. */
function fromVersion1(data: unknown): TelaState {
	const d = isRecord(data) ? data : {};
	const printFormat = PRINT_FORMAT_IDS.includes(d.printFormat as PrintFormatId)
		? (d.printFormat as PrintFormatId)
		: null;
	const orientation = pick(ORIENTATIONS, d.orientation, DEFAULT_TELA.orientation);
	return legacyTela(composition.aspectRatio, printFormat, orientation);
}

/**
 * A saved tela. With nothing saved yet it starts from what the app showed until now and
 * saves it at once, so the old aspect ratio cannot move it later.
 */
export function createTelaStore(key: string): TelaState {
	return createPersisted<TelaState>({
		key,
		version: 2,
		initial: legacyTela(composition.aspectRatio, null, DEFAULT_TELA.orientation),
		normalize: normalizeTela,
		migrations: { 1: fromVersion1 },
		saveInitial: true
	});
}

// The key of the old canvas format: version 2 is the tela.
export const tela = createTelaStore('canvas-format');

function screenSize(): { width: number; height: number } {
	const format = SCREEN_FORMATS.find((f) => f.id === tela.screenFormat);
	return format
		? { width: format.width, height: format.height }
		: ratioToCanvasSize(tela.freeRatio, FREE_LONG_SIDE);
}

/** The width:height proportion the canvas is drawn at. */
export function telaProportion(): { width: number; height: number } {
	if (tela.destination === 'print') {
		const { widthMm, heightMm } = orientedDimensionsMm(tela.printFormat, tela.orientation);
		return { width: widthMm, height: heightMm };
	}
	if (tela.screenFormat === 'free') {
		const [width, height] = tela.freeRatio.split(':').map(Number);
		return { width, height };
	}
	return screenSize();
}

/** The PNG size, in pixels. */
export function telaPixelSize(): { width: number; height: number } {
	return tela.destination === 'print'
		? printFormatPixelSize(tela.printFormat, tela.orientation, tela.dpi)
		: screenSize();
}

/** Long side, in pixels, of the video of a sheet: a video has no DPI. */
const PRINT_VIDEO_LONG_SIDE = 1920;

/** The video size, in pixels: even on both sides, as MP4 wants. */
export function telaVideoSize(): { width: number; height: number } {
	if (tela.destination !== 'print') return screenSize();
	const { widthMm, heightMm } = orientedDimensionsMm(tela.printFormat, tela.orientation);
	const half = proportionToCanvasSize(widthMm, heightMm, PRINT_VIDEO_LONG_SIDE / 2);
	return { width: half.width * 2, height: half.height * 2 };
}

/** The SVG root size: pixels for the screen, millimetres for print. */
export function telaSvgSize(): { width: string; height: string } {
	if (tela.destination === 'print') {
		const { widthMm, heightMm } = orientedDimensionsMm(tela.printFormat, tela.orientation);
		return { width: `${widthMm}mm`, height: `${heightMm}mm` };
	}
	const { width, height } = screenSize();
	return { width: String(width), height: String(height) };
}

export function setDestination(destination: Destination): void {
	if (DESTINATIONS.includes(destination)) tela.destination = destination;
}

export function setScreenFormat(id: ScreenFormatId): void {
	if (SCREEN_FORMATS.some((f) => f.id === id)) tela.screenFormat = id;
}

/** Free proportions are a screen choice: picking one leaves Stampa. */
export function setFreeRatio(ratio: AspectRatio): void {
	if (!ASPECT_RATIOS.includes(ratio)) return;
	tela.destination = 'screen';
	tela.screenFormat = 'free';
	tela.freeRatio = ratio;
}

export function setPrintFormat(id: PrintFormatId): void {
	if (PRINT_FORMAT_IDS.includes(id)) tela.printFormat = id;
}

export function setOrientation(orientation: Orientation): void {
	if (ORIENTATIONS.includes(orientation)) tela.orientation = orientation;
}

export function setDpi(dpi: Dpi): void {
	if (DPI_PRESETS.includes(dpi)) tela.dpi = dpi;
}

/** A length in mm as the current language writes it: 215,9 in Italian, 215.9 in English. */
export function formatMm(mm: number): string {
	return new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 1 }).format(mm);
}

/** The oriented sheet in mm, written for the current language. */
export function telaMmLabel(): { width: string; height: string } {
	const { widthMm, heightMm } = orientedDimensionsMm(tela.printFormat, tela.orientation);
	return { width: formatMm(widthMm), height: formatMm(heightMm) };
}
