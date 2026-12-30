import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { previewPresenter } from '$lib/components/preview-presenter.svelte';
import { setIncludeBackground } from '$lib/state/background.svelte';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { setLayoutMode } from '$lib/state/layout.svelte';
import { exportStatus } from '$lib/state/export-status.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { setScreenFormat } from '$lib/state/tela.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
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
	vi.useRealTimers();
	Reflect.deleteProperty(document, 'hidden');
	for (const { id } of toasts.items) dismissToast(id);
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

	const messages = () => toasts.items.map((t) => t.message);
	const FAILED = 'The file could not be made. If the sheet is large, try a lower resolution.';

	it('says it is preparing before the page is busy', async () => {
		let painted = false;
		let seen: unknown[] = [];
		const { pngFile } = previewPresenter;
		vi.spyOn(previewPresenter, 'pngFile').mockImplementation((options) => {
			seen = [exportStatus.preparing, painted];
			return pngFile(options);
		});
		const over = exportStill('png');
		expect(exportStatus.preparing).toBe('png');
		requestAnimationFrame(() => (painted = true));
		await over;
		expect(seen).toEqual(['png', true]);
		expect(exportStatus.preparing).toBeNull();
	});

	it('a page that is not shown paints nothing, and the file is made all the same', async () => {
		vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
		await exportStill('svg');
		expect(saved).toHaveLength(1);
	});

	it.each(['png', 'svg'] as const)('says the name of the %s it saved', async (kind) => {
		await exportStill(kind);
		expect(messages()).toEqual([`Exported “mark-single-1080x1080.${kind}”`]);
	});

	it('a file that cannot be made is said, and nothing is saved', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const png = vi.spyOn(previewPresenter, 'pngFile');
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
		for (const fail of [
			() => png.mockResolvedValueOnce(null),
			() => png.mockRejectedValueOnce(new Error('no canvas'))
		]) {
			fail();
			await exportStill('png');
			vi.advanceTimersByTime(3_600_000);
			expect(messages()).toEqual([FAILED]);
			expect(saved).toEqual([]);
			expect(exportStatus.preparing).toBeNull();
		}
		// The next good one takes the notice away.
		await exportStill('png');
		expect(messages()).toEqual(['Exported “mark-single-1080x1080.png”']);
		expect(saved).toHaveLength(1);
	});

	it('one file at a time', async () => {
		await Promise.all([exportStill('png'), exportStill('png'), exportStill('svg')]);
		expect(saved.map((s) => s.name)).toEqual(['mark-single-1080x1080.png']);
		await exportStill('svg');
		expect(saved).toHaveLength(2);
	});

	it('nothing while a video is recorded', async () => {
		exportStatus.rendering = true;
		try {
			await exportStill('png');
			expect(saved).toEqual([]);
		} finally {
			exportStatus.rendering = false;
		}
	});

	it.each(['single', 'kaleidoscope'] as const)(
		'%s: the preview goes away meanwhile, and nothing stays locked',
		async (mode) => {
			setLayoutMode(mode);
			const over = exportStill('png');
			unmount();
			await over;
			expect(exportStatus.preparing).toBeNull();
			expect(saved).toHaveLength(1);
			expect(messages()).toEqual([`Exported “mark-${mode}-1080x1080.png”`]);
		}
	);
});
