import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import {
	createTelaStore,
	legacyTela,
	normalizeTela,
	setDestination,
	setDpi,
	setFreeRatio,
	setOrientation,
	setPrintFormat,
	setScreenFormat,
	tela,
	telaPixelSize,
	telaProportion,
	telaSvgSize,
	telaVideoSize,
	type Dpi,
	type TelaState
} from './tela.svelte';
import { composition } from './composition-persistence.svelte';
import { history } from './history.svelte';
import { closeStep } from './fixtures/curve-project';
import type { AspectRatio } from '$lib/types';

let counter = 0;
const freshKey = () => `test-tela-${++counter}`;
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const plain = (t: TelaState): TelaState => ({ ...t });

describe('tela store', () => {
	let ratio: AspectRatio | undefined;
	let saved: TelaState;

	beforeEach(() => {
		ratio = composition.aspectRatio;
		saved = plain(tela);
	});

	afterEach(() => {
		composition.aspectRatio = ratio;
		Object.assign(tela, saved);
		flushSync();
	});

	it('converts an old screen ratio that matches a format', () => {
		expect(legacyTela('4:5', null, 'portrait')).toEqual({
			destination: 'screen',
			screenFormat: 'post-portrait',
			freeRatio: '4:5',
			printFormat: 'a4',
			orientation: 'portrait',
			dpi: 300
		});
	});

	it('converts any other old ratio to free proportions', () => {
		const t = legacyTela('3:4', null, 'portrait');
		expect(t.screenFormat).toBe('free');
		expect(t.freeRatio).toBe('3:4');
	});

	it('converts an old print format to Stampa', () => {
		expect(legacyTela('1:1', 'letter', 'landscape')).toEqual({
			destination: 'print',
			screenFormat: 'post-square',
			freeRatio: '1:1',
			printFormat: 'letter',
			orientation: 'landscape',
			dpi: 300
		});
	});

	it('migrates a version 1 save, with the old screen ratio', () => {
		composition.aspectRatio = '16:9';
		const key = freshKey();
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 1, data: { printFormat: 'a4', orientation: 'landscape' } })
		);
		const store = createTelaStore(key);
		expect(plain(store)).toEqual({
			destination: 'print',
			screenFormat: 'landscape',
			freeRatio: '16:9',
			printFormat: 'a4',
			orientation: 'landscape',
			dpi: 300
		});
		flushSync();
		expect(stored(key).$version).toBe(2);
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).not.toBeNull();
	});

	it('migrates an invalid version 1 save to the screen', () => {
		composition.aspectRatio = '4:5';
		const key = freshKey();
		localStorage.setItem(
			key,
			JSON.stringify({ $version: 1, data: { printFormat: 'a0', orientation: 'up' } })
		);
		const store = createTelaStore(key);
		expect(store.destination).toBe('screen');
		expect(store.screenFormat).toBe('post-portrait');
		expect(store.orientation).toBe('portrait');
	});

	it('with nothing saved, starts from the composition ratio and saves it at once', () => {
		composition.aspectRatio = '3:4';
		const key = freshKey();
		const store = createTelaStore(key);
		expect(store.screenFormat).toBe('free');
		expect(store.freeRatio).toBe('3:4');
		flushSync();
		expect(stored(key)).toEqual({ $version: 2, data: plain(store) });
	});

	it('repairs each invalid field on its own', () => {
		expect(
			normalizeTela({ destination: 1, screenFormat: 'foo', dpi: 72, printFormat: 'a3' })
		).toEqual({
			destination: 'screen',
			screenFormat: 'post-square',
			freeRatio: '1:1',
			printFormat: 'a3',
			orientation: 'portrait',
			dpi: 300
		});
	});

	it('sizes a screen format', () => {
		setScreenFormat('post-portrait');
		expect(telaPixelSize()).toEqual({ width: 1080, height: 1350 });
		expect(telaSvgSize()).toEqual({ width: '1080', height: '1350' });
		expect(telaProportion()).toEqual({ width: 1080, height: 1350 });
	});

	it('sizes free proportions on a 1920 px long side', () => {
		setFreeRatio('3:4');
		expect(telaPixelSize()).toEqual({ width: 1440, height: 1920 });
		expect(telaProportion()).toEqual({ width: 3, height: 4 });
	});

	it('sizes a print format from mm and DPI', () => {
		setDestination('print');
		setPrintFormat('a4');
		setOrientation('portrait');
		setDpi(300);
		expect(telaPixelSize()).toEqual({ width: 2480, height: 3508 });
		expect(telaSvgSize()).toEqual({ width: '210mm', height: '297mm' });
		expect(telaProportion()).toEqual({ width: 210, height: 297 });
		setOrientation('landscape');
		expect(telaSvgSize()).toEqual({ width: '297mm', height: '210mm' });
		setPrintFormat('letter');
		setOrientation('portrait');
		expect(telaSvgSize()).toEqual({ width: '215.9mm', height: '279.4mm' });
	});

	it('sizes a video: the screen format, or the sheet on a 1920 px long side', () => {
		setDestination('screen');
		setScreenFormat('story');
		expect(telaVideoSize()).toEqual({ width: 1080, height: 1920 });
		setFreeRatio('5:4');
		expect(telaVideoSize()).toEqual({ width: 1920, height: 1536 });

		setDestination('print');
		setOrientation('portrait');
		// Whatever the DPI, and even on both sides: MP4 takes no odd size.
		for (const dpi of [150, 600] as Dpi[]) {
			setDpi(dpi);
			setPrintFormat('a4');
			expect(telaVideoSize()).toEqual({ width: 1358, height: 1920 });
			setPrintFormat('a5');
			expect(telaVideoSize()).toEqual({ width: 1354, height: 1920 });
		}
		setPrintFormat('letter');
		setOrientation('landscape');
		expect(telaVideoSize()).toEqual({ width: 1920, height: 1484 });
	});

	it('ignores values outside the lists', () => {
		setDpi(300);
		setDpi(72 as Dpi);
		expect(tela.dpi).toBe(300);
	});

	it('choosing a free ratio from Stampa goes back to the screen', () => {
		setDestination('print');
		setFreeRatio('5:4');
		expect(tela.destination).toBe('screen');
		expect(tela.screenFormat).toBe('free');
		expect(tela.freeRatio).toBe('5:4');
	});

	it('switching destination keeps the other side', () => {
		setDestination('print');
		setPrintFormat('a3');
		setOrientation('landscape');
		setDpi(600);
		setDestination('screen');
		setDestination('print');
		expect(tela.printFormat).toBe('a3');
		expect(tela.orientation).toBe('landscape');
		expect(tela.dpi).toBe(600);
	});

	it('a destination change is one undo step', () => {
		setDestination('screen');
		closeStep();
		setDestination('print');
		closeStep();
		expect(history.undo()).toBe(true);
		expect(tela.destination).toBe('screen');
	});
});
