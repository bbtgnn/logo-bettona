import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { createPreviewPresenter, type PreviewView } from './preview-presenter.svelte';
import { colorMode, composition, setAspectRatio } from '$lib/state/composition';
import { background, setBackgroundColor } from '$lib/state/background.svelte';
import { setLayerEnabled } from '$lib/state/animation';
import { setKaleidoscopeEnabled } from '$lib/state/kaleidoscope.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary, updateEntryPath } from '$lib/state/path-library';
import { hoverRing, selectRing } from '$lib/state/selection.svelte';
import type { Path } from '$lib/types';

const SHAPE: Path = {
	cmds: ['M', 'L', 'L', 'L', 'Z'],
	crds: [0, 0, 100, 0, 100, 50, 0, 50]
};

// Capture downloads: PNG sets anchor.href to a data: URL; SVG sets it to a blob: URL
// created from a Blob we capture via URL.createObjectURL.
function withCapturedDownloads(
	fn: (caught: { href: string; name: string }[], blobs: Blob[]) => Promise<void>
) {
	const caught: { href: string; name: string }[] = [];
	const blobs: Blob[] = [];
	const origClick = HTMLAnchorElement.prototype.click;
	const origCreate = URL.createObjectURL;
	HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
		caught.push({ href: this.href, name: this.download });
	};
	URL.createObjectURL = ((b: Blob) => {
		blobs.push(b);
		return 'blob:mock';
	}) as typeof URL.createObjectURL;
	return Promise.resolve(fn(caught, blobs)).finally(() => {
		HTMLAnchorElement.prototype.click = origClick;
		URL.createObjectURL = origCreate;
	});
}

function mountPresenter(view: PreviewView = 'layout') {
	const canvas = document.createElement('canvas');
	canvas.width = 600;
	canvas.height = 600;
	document.body.appendChild(canvas);
	const presenter = createPreviewPresenter();
	// attach() wires Svelte $effects, which require a component/effect-root context.
	// $effect.root gives it one outside an actual component tree.
	let detach: (() => void) | undefined;
	const disposeRoot = $effect.root(() => {
		detach = presenter.attach(canvas, () => view);
	});
	flushSync();
	const cleanup = () => {
		detach?.();
		disposeRoot();
		canvas.remove();
	};
	return { presenter, canvas, cleanup };
}

async function dataUrlSize(dataUrl: string): Promise<{ w: number; h: number }> {
	const img = new Image();
	await new Promise((res, rej) => {
		img.onload = res;
		img.onerror = rej;
		img.src = dataUrl;
	});
	return { w: img.naturalWidth, h: img.naturalHeight };
}

async function pixelAt(dataUrl: string, x: number, y: number): Promise<number[]> {
	const img = new Image();
	await new Promise((res, rej) => {
		img.onload = res;
		img.onerror = rej;
		img.src = dataUrl;
	});
	const c = document.createElement('canvas');
	c.width = img.naturalWidth;
	c.height = img.naturalHeight;
	const ctx = c.getContext('2d')!;
	ctx.drawImage(img, 0, 0);
	return Array.from(ctx.getImageData(x, y, 1, 1).data);
}

describe('preview-presenter export', () => {
	beforeEach(() => {
		setAspectRatio('1:1');
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'curve', name: 'Forma', createdAt: 1, path: SHAPE }
		]);
		composition.rings = [
			{
				id: 'test-ring',
				color: '#000000',
				curveId: 'curve',
				arrivalCurveId: null,
				morphT: 0,
				ringHeightOverride: 0.25
			}
		];
	});
	afterEach(() => {
		setKaleidoscopeEnabled(false);
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setAspectRatio('1:1');
	});

	// What the two audio effects leave on a ring when playback is paused halfway.
	const leftovers = {
		wave: { amplitude: 0.3, crests: 3, phase: 1 },
		zoneDrive: { bassPush: 1, midPush: 1, trebleRetract: 1, trebleVibrate: 1 }
	};

	async function exportBoth(view: PreviewView) {
		const { presenter, cleanup } = mountPresenter(view);
		let png = '';
		let svg = '';
		try {
			await withCapturedDownloads(async (caught, blobs) => {
				presenter.exportPng({ includeBackground: true, scale: 1 });
				presenter.exportSvg({ includeBackground: true });
				png = caught[0].href;
				svg = await blobs[0].text();
			});
		} finally {
			cleanup();
		}
		return { png, svg };
	}

	it.each([
		['flat', false],
		['kaleidoscope', true]
	] as const)('%s PNG and SVG are identical with audio effects on', async (_name, kaleido) => {
		// A curve with a point in the middle: the wave fades out at the edges.
		updateEntryPath('curve', {
			cmds: ['M', 'C', 'L', 'Z'],
			crds: [0, 0, 30, 0, 60, 20, 100, 50, 0, 50]
		});
		setKaleidoscopeEnabled(kaleido);
		const atRest = await exportBoth('layout');

		setLayerEnabled('audioBars', true);
		setLayerEnabled('audioZones', true);
		composition.rings = composition.rings.map((ring) => ({ ...ring, ...leftovers }));
		expect(await exportBoth('layout')).toEqual(atRest);
		// Whatever is on screen, a static export is the Composition view.
		expect(await exportBoth('animation')).toEqual(atRest);
	});

	it('exports no highlight: PNG and SVG match the unselected mark', async () => {
		composition.rings = [
			...composition.rings,
			{ ...composition.rings[0], id: 'second-ring', color: '#ff0000' }
		];
		const plain = await exportBoth('mark');
		selectRing('test-ring');
		hoverRing('second-ring');
		const selected = await exportBoth('mark');
		selectRing(null);
		hoverRing(null);
		expect(selected).toEqual(plain);
		expect(selected.svg).not.toContain('opacity');
	});

	it('exports a PNG named composition.png in flat mode', async () => {
		const { presenter, cleanup } = mountPresenter();
		await withCapturedDownloads(async (caught) => {
			presenter.exportPng({ includeBackground: true, scale: 1 });
			expect(caught.some((c) => c.name === 'composition.png')).toBe(true);
		});
		cleanup();
	});

	it('PNG resolution scale changes the exported pixel dimensions', async () => {
		const { presenter, cleanup } = mountPresenter();
		await withCapturedDownloads(async (caught) => {
			presenter.exportPng({ includeBackground: true, scale: 2 });
			const png = caught.find((c) => c.name === 'composition.png')!;
			const { w, h } = await dataUrlSize(png.href);
			expect(Math.max(w, h)).toBe(1200); // 600 long side × 2
		});
		cleanup();
	});

	it('exportPng honors an explicit size', async () => {
		const { presenter, cleanup } = mountPresenter();
		try {
			await withCapturedDownloads(async (caught) => {
				presenter.exportPng({ includeBackground: true, size: { width: 800, height: 1000 } });
				const png = caught.find((c) => c.name === 'composition.png');
				expect(png).toBeDefined();
				const { w, h } = await dataUrlSize(png!.href);
				expect(w).toBe(800);
				expect(h).toBe(1000);
			});
		} finally {
			cleanup();
		}
	});

	it('PNG has the stated size on a hi-DPI screen too', async () => {
		const ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')!;
		Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
		const { presenter, cleanup } = mountPresenter();
		try {
			await withCapturedDownloads(async (caught) => {
				presenter.exportPng({ includeBackground: true, scale: 1 });
				presenter.exportPng({ includeBackground: true, size: { width: 800, height: 1000 } });
				setKaleidoscopeEnabled(true);
				presenter.exportPng({ includeBackground: true, scale: 1 });
				expect(await Promise.all(caught.map((c) => dataUrlSize(c.href)))).toEqual([
					{ w: 600, h: 600 },
					{ w: 800, h: 1000 },
					{ w: 600, h: 600 }
				]);
			});
		} finally {
			cleanup();
			Object.defineProperty(window, 'devicePixelRatio', ratio);
		}
	});

	it('flat SVG with background off omits the preview-background rect', async () => {
		const { presenter, cleanup } = mountPresenter();
		await withCapturedDownloads(async (_caught, blobs) => {
			presenter.exportSvg({ includeBackground: false });
			const text = await blobs[blobs.length - 1].text();
			expect(text).not.toContain('preview-background');
		});
		cleanup();
	});

	it('flat SVG with background on keeps the preview-background rect', async () => {
		const { presenter, cleanup } = mountPresenter();
		await withCapturedDownloads(async (_caught, blobs) => {
			presenter.exportSvg({ includeBackground: true });
			const text = await blobs[blobs.length - 1].text();
			expect(text).toContain('preview-background');
		});
		cleanup();
	});
	describe('the background', () => {
		let mode: typeof colorMode.mode;
		let color: string;
		beforeEach(() => {
			mode = colorMode.mode;
			color = background.color;
			colorMode.mode = 'palette';
			setBackgroundColor('#3366cc');
		});
		afterEach(() => {
			colorMode.mode = mode;
			setBackgroundColor(color);
		});

		it('flat SVG paints background.color, also in Tavolozza', async () => {
			const { presenter, cleanup } = mountPresenter();
			try {
				await withCapturedDownloads(async (_caught, blobs) => {
					presenter.exportSvg({ includeBackground: true });
					const text = await blobs[blobs.length - 1].text();
					const rect = new DOMParser()
						.parseFromString(text, 'image/svg+xml')
						.getElementById('preview-background');
					expect(rect?.getAttribute('fill')).toBe('#3366cc');
				});
			} finally {
				cleanup();
			}
		});

		it('kaleidoscope PNG is background.color where nothing is drawn', async () => {
			// No rings: the whole tile is empty, so the centre (inside the circular mask) shows
			// only the background.
			composition.rings = [];
			setKaleidoscopeEnabled(true);
			const { presenter, cleanup } = mountPresenter();
			try {
				await withCapturedDownloads(async (caught) => {
					presenter.exportPng({ includeBackground: true, scale: 1 });
					expect(await pixelAt(caught[0].href, 300, 300)).toEqual([51, 102, 204, 255]);
					presenter.exportPng({ includeBackground: false, scale: 1 });
					expect((await pixelAt(caught[1].href, 300, 300))[3]).toBe(0);
				});
			} finally {
				cleanup();
			}
		});
	});
});
