import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { previewPresenter } from '$lib/components/preview-presenter.svelte';
import { setIncludeBackground } from '$lib/state/background.svelte';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { setLayoutMode } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { setScreenFormat } from '$lib/state/tela.svelte';
import { exportStill } from './export-still';

let saved: { name: string; src: string }[] = [];
let unmount: () => void;

beforeEach(() => {
	saved = [];
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		saved.push({ name: this.download, src: this.href });
	});
	switchLocale('en');
	project([ring('a', 'builtin-1', 'builtin-0')]);
	setScreenFormat('post-square');
	setLayoutMode('single');
	setIncludeBackground(true);

	const canvas = document.createElement('canvas');
	document.body.append(canvas);
	const stop = $effect.root(() => {
		$effect(() => previewPresenter.attach(canvas, () => 'layout'));
	});
	flushSync();
	unmount = () => {
		stop();
		canvas.remove();
	};
});

afterEach(() => {
	unmount();
	vi.restoreAllMocks();
	setLayoutMode('single');
	setIncludeBackground(true);
});

describe('exportStill', () => {
	it.each([
		['png', 'image/png'],
		['svg', 'image/svg+xml']
	] as const)('saves the %s of what is laid out, with its name', async (kind, type) => {
		setLayoutMode('pattern');
		await exportStill(kind);
		expect(saved.map((s) => s.name)).toEqual([`mark-pattern-1080x1080.${kind}`]);
		// The address still answers after the click: Safari reads the file later.
		const file = await (await fetch(saved[0].src)).blob();
		expect(file.type).toBe(type);
		expect(file.size).toBeGreaterThan(500);
	});

	it.each([[true], [false]])('follows Include background: %s', async (include) => {
		const svg = vi.spyOn(previewPresenter, 'svgFile');
		const png = vi.spyOn(previewPresenter, 'pngFile');
		setIncludeBackground(include);
		await exportStill('svg');
		await exportStill('png');
		expect(svg).toHaveBeenCalledExactlyOnceWith({ includeBackground: include });
		expect(png).toHaveBeenCalledExactlyOnceWith({ includeBackground: include });
	});
});
