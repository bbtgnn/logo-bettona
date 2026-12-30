import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import paper from 'paper';
import { createPreviewPresenter, type PreviewView } from './preview-presenter.svelte';
import { colorMode, composition } from '$lib/state/composition';
import {
	setDestination,
	setDpi,
	setFreeRatio,
	setOrientation,
	setPrintFormat,
	setScreenFormat
} from '$lib/state/tela.svelte';
import { background, setBackgroundColor } from '$lib/state/background.svelte';
import { setLayerEnabled } from '$lib/state/animation';
import { layout, setLayoutMode, setSingleOffsetX, setSingleSize } from '$lib/state/layout.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary, updateEntryPath } from '$lib/state/path-library';
import { hoverRing, selectRing } from '$lib/state/selection.svelte';
import type { Path } from '$lib/types';
import { DEFAULT_PATTERN } from '$lib/geometry/pattern';
import { movedBy, pixelsOf, repeatsEvery, samePicture } from './fixtures/pixels';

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
		setScreenFormat('post-square');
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
	let savedSingle = { ...layout.single };
	let savedPattern = { ...layout.pattern };
	beforeEach(() => {
		savedSingle = { ...layout.single };
		savedPattern = { ...layout.pattern };
		Object.assign(layout.pattern, DEFAULT_PATTERN);
	});
	afterEach(() => {
		Object.assign(layout.single, savedSingle);
		Object.assign(layout.pattern, savedPattern);
		setLayoutMode('single');
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setDestination('screen');
		setScreenFormat('post-square');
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
				presenter.exportPng({ includeBackground: true });
				presenter.exportSvg({ includeBackground: true });
				png = caught[0].href;
				svg = await blobs[0].text();
			});
		} finally {
			cleanup();
		}
		return { png, svg };
	}

	it.each([['single'], ['pattern'], ['kaleidoscope']] as const)(
		'%s PNG and SVG are identical with audio effects on',
		async (mode) => {
			// A curve with a point in the middle: the wave fades out at the edges.
			updateEntryPath('curve', {
				cmds: ['M', 'C', 'L', 'Z'],
				crds: [0, 0, 30, 0, 60, 20, 100, 50, 0, 50]
			});
			setLayoutMode(mode);
			const atRest = await exportBoth('layout');

			setLayerEnabled('audioBars', true);
			setLayerEnabled('audioZones', true);
			composition.rings = composition.rings.map((ring) => ({ ...ring, ...leftovers }));
			expect(await exportBoth('layout')).toEqual(atRest);
			// Whatever is on screen, a static export is the Composition view.
			expect(await exportBoth('animation')).toEqual(atRest);
		}
	);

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
			presenter.exportPng({ includeBackground: true });
			expect(caught.some((c) => c.name === 'composition.png')).toBe(true);
		});
		cleanup();
	});

	async function pngSize(): Promise<{ w: number; h: number }> {
		const { presenter, cleanup } = mountPresenter();
		try {
			let size = { w: 0, h: 0 };
			await withCapturedDownloads(async (caught) => {
				presenter.exportPng({ includeBackground: true });
				size = await dataUrlSize(caught[0].href);
			});
			return size;
		} finally {
			cleanup();
		}
	}

	async function svgRoot(): Promise<Element> {
		const { presenter, cleanup } = mountPresenter();
		try {
			let text = '';
			await withCapturedDownloads(async (_caught, blobs) => {
				presenter.exportSvg({ includeBackground: true });
				text = await blobs[blobs.length - 1].text();
			});
			return new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
		} finally {
			cleanup();
		}
	}

	it('PNG has the exact size of a screen format', async () => {
		setScreenFormat('post-portrait');
		expect(await pngSize()).toEqual({ w: 1080, h: 1350 });
	});

	it('PNG in free proportions has a 1920 px long side', async () => {
		setFreeRatio('3:4');
		expect(await pngSize()).toEqual({ w: 1440, h: 1920 });
	});

	it('PNG of a print format is its size at the DPI', async () => {
		setDestination('print');
		setPrintFormat('a4');
		setOrientation('portrait');
		setDpi(300);
		expect(await pngSize()).toEqual({ w: 2480, h: 3508 });
	});

	it('flat SVG of a print format is sized in mm', async () => {
		setDestination('print');
		setPrintFormat('a4');
		setOrientation('portrait');
		const root = await svgRoot();
		expect(root.getAttribute('width')).toBe('210mm');
		expect(root.getAttribute('height')).toBe('297mm');
		expect(
			root
				.getAttribute('viewBox')
				?.split(/[\s,]+/)
				.slice(2)
		).toEqual(['424', '600']);
		// The rounded drawing fills the sheet edge to edge.
		expect(root.getAttribute('preserveAspectRatio')).toBe('none');
	});

	it('flat SVG of a screen format is sized in px', async () => {
		setScreenFormat('post-portrait');
		const root = await svgRoot();
		expect(root.getAttribute('width')).toBe('1080');
		expect(root.getAttribute('height')).toBe('1350');
		expect(
			root
				.getAttribute('viewBox')
				?.split(/[\s,]+/)
				.slice(2)
		).toEqual(['480', '600']);
	});

	it('kaleidoscope PNG and SVG take the tela size', async () => {
		setScreenFormat('story');
		setLayoutMode('kaleidoscope');
		expect(await pngSize()).toEqual({ w: 1080, h: 1920 });
		const root = await svgRoot();
		expect(root.getAttribute('width')).toBe('1080');
		expect(root.getAttribute('height')).toBe('1920');
	});

	it('PNG has the stated size on a hi-DPI screen too', async () => {
		const ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')!;
		Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
		setScreenFormat('post-portrait');
		const { presenter, cleanup } = mountPresenter();
		try {
			await withCapturedDownloads(async (caught) => {
				presenter.exportPng({ includeBackground: true });
				setLayoutMode('kaleidoscope');
				presenter.exportPng({ includeBackground: true });
				expect(await Promise.all(caught.map((c) => dataUrlSize(c.href)))).toEqual([
					{ w: 1080, h: 1350 },
					{ w: 1080, h: 1350 }
				]);
			});
		} finally {
			cleanup();
			Object.defineProperty(window, 'devicePixelRatio', ratio);
		}
	});

	// Bounds of the drawn pixels of a PNG exported without background (transparent elsewhere).
	async function pngMarkBounds(): Promise<{
		w: number;
		h: number;
		side: number;
		cx: number;
		cy: number;
	}> {
		const { presenter, cleanup } = mountPresenter();
		try {
			let href = '';
			await withCapturedDownloads(async (caught) => {
				presenter.exportPng({ includeBackground: false });
				href = caught[0].href;
			});
			const img = new Image();
			await new Promise((res, rej) => {
				img.onload = res;
				img.onerror = rej;
				img.src = href;
			});
			const c = document.createElement('canvas');
			c.width = img.naturalWidth;
			c.height = img.naturalHeight;
			const ctx = c.getContext('2d')!;
			ctx.drawImage(img, 0, 0);
			const { data } = ctx.getImageData(0, 0, c.width, c.height);
			let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
			for (let y = 0; y < c.height; y++) {
				for (let x = 0; x < c.width; x++) {
					if (data[(y * c.width + x) * 4 + 3] === 0) continue;
					x0 = Math.min(x0, x);
					y0 = Math.min(y0, y);
					x1 = Math.max(x1, x);
					y1 = Math.max(y1, y);
				}
			}
			const w = x1 - x0 + 1;
			const h = y1 - y0 + 1;
			return { w: c.width, h: c.height, side: Math.max(w, h), cx: x0 + w / 2, cy: y0 + h / 2 };
		} finally {
			cleanup();
		}
	}

	// Bounds of the drawing of an SVG exported without background, in its viewBox units.
	async function svgMarkBounds(): Promise<{ side: number; cx: number; cy: number }> {
		const { presenter, cleanup } = mountPresenter();
		try {
			let text = '';
			await withCapturedDownloads(async (_caught, blobs) => {
				presenter.exportSvg({ includeBackground: false });
				text = await blobs[blobs.length - 1].text();
			});
			const host = document.createElement('div');
			host.innerHTML = text;
			document.body.appendChild(host);
			try {
				const root = host.querySelector('svg')!;
				const box = (root.firstElementChild as SVGGraphicsElement).getBBox();
				return {
					side: Math.max(box.width, box.height),
					cx: box.x + box.width / 2,
					cy: box.y + box.height / 2
				};
			} finally {
				host.remove();
			}
		} finally {
			cleanup();
		}
	}

	it('Singolo at 50 % is the same in PNG and SVG', async () => {
		setSingleSize(0.5);
		const png = await pngMarkBounds();
		expect(png.w).toBe(1080);
		expect(Math.abs(png.side - 540)).toBeLessThanOrEqual(2);
		expect(Math.abs(png.cx - 540)).toBeLessThanOrEqual(2);
		expect(Math.abs(png.cy - 540)).toBeLessThanOrEqual(2);
		const svg = await svgMarkBounds();
		expect(Math.abs(svg.side - 300)).toBeLessThanOrEqual(1);
		expect(Math.abs(svg.cx - 300)).toBeLessThanOrEqual(1);
		expect(Math.abs(svg.cy - 300)).toBeLessThanOrEqual(1);
	});

	it('the Singolo offset moves the mark in PNG and SVG alike', async () => {
		setSingleSize(0.5);
		setSingleOffsetX(0.25);
		const png = await pngMarkBounds();
		expect(Math.abs(png.cx - 810)).toBeLessThanOrEqual(2);
		const svg = await svgMarkBounds();
		expect(Math.abs(svg.cx - 450)).toBeLessThanOrEqual(1);
	});

	it('a tela change keeps the Singolo share of the short side', async () => {
		setSingleSize(0.6);
		setScreenFormat('story');
		const png = await pngMarkBounds();
		expect({ w: png.w, h: png.h }).toEqual({ w: 1080, h: 1920 });
		expect(Math.abs(png.side - 648)).toBeLessThanOrEqual(2);
		expect(Math.abs(png.cx - 540)).toBeLessThanOrEqual(2);
		expect(Math.abs(png.cy - 960)).toBeLessThanOrEqual(2);
	});

	/** The PNG and the SVG exported without background, with their file names. */
	async function exportStill() {
		const { presenter, cleanup } = mountPresenter();
		try {
			let png = '';
			let svg = '';
			let names: string[] = [];
			await withCapturedDownloads(async (caught, blobs) => {
				presenter.exportPng({ includeBackground: false });
				presenter.exportSvg({ includeBackground: false });
				png = caught[0].href;
				svg = (await blobs[0]?.text()) ?? '';
				names = caught.map((c) => c.name);
			});
			return { png, svg, names };
		} finally {
			cleanup();
		}
	}

	it('the pattern PNG is a regular grid up to the edges', async () => {
		setLayoutMode('pattern');
		const { png, names } = await exportStill();
		expect(names[0]).toBe('pattern.png');
		// 25 % of 1080 px plus 10 % of that: a mark every 297 px.
		const pixels = await pixelsOf(png);
		expect(repeatsEvery(pixels, 297)).toBe(true);
		expect(repeatsEvery(pixels, 200)).toBe(false);
		const { width, height, data } = pixels;
		expect({ width, height }).toEqual({ width: 1080, height: 1080 });
		const drawn = (x: number, y: number) => data[(y * width + x) * 4 + 3] > 0;
		const all = Array.from({ length: 1080 }, (_, i) => i);
		expect([
			all.some((i) => drawn(i, 0)),
			all.some((i) => drawn(i, 1079)),
			all.some((i) => drawn(0, i)),
			all.some((i) => drawn(1079, i))
		]).toEqual([true, true, true, true]);
	});

	it('the pattern SVG holds the mark once and uses it 25 times', async () => {
		setLayoutMode('pattern');
		const { svg, names } = await exportStill();
		expect(names[1]).toBe('pattern.svg');
		expect(svg.match(/<symbol\b/g)).toHaveLength(1);
		expect(svg.match(/<use\b/g)).toHaveLength(25);
		expect(svg.match(/<svg\b[^>]*>/)![0]).toContain('width="1080"');
	});

	/** The SVG and the PNG of one export are the same picture, at the PNG's size. */
	async function sameInBoth({ png, svg }: { png: string; svg: string }): Promise<boolean> {
		const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
		const pixels = await pixelsOf(png);
		return samePicture(await pixelsOf(url, pixels.width), pixels);
	}
	const count = (text: string, tag: string) =>
		text.match(new RegExp(`<${tag}\\b`, 'g'))?.length ?? 0;

	it('Mattoni repeats half a step across, one row down', async () => {
		setLayoutMode('pattern');
		// A step of 324 px: half of it is a whole number of pixels.
		Object.assign(layout.pattern, { arrangement: 'bricks', spacing: 0.2 });
		const pixels = await pixelsOf((await exportStill()).png);
		expect(movedBy(pixels, 162, 324)).toBe(true);
		expect(movedBy(pixels, 324, 0)).toBe(true);
		expect(movedBy(pixels, 0, 324)).toBe(false);
	});

	it('a turned and moved Esagoni is the same in PNG and SVG, cut at the edges', async () => {
		setLayoutMode('pattern');
		Object.assign(layout.pattern, {
			arrangement: 'hexagons',
			rotation: 30,
			markRotation: 20,
			offsetX: 0.3,
			offsetY: -0.2
		});
		const both = await exportStill();
		expect(await sameInBoth(both)).toBe(true);
		expect(count(both.svg, 'clipPath')).toBe(1);
		expect(count(both.svg, 'symbol')).toBe(1);
	});

	it('Singolo is cut in the SVG only when it goes past the tela', async () => {
		setSingleSize(0.5);
		const inside = await exportStill();
		expect(count(inside.svg, 'clipPath')).toBe(0);
		expect(await sameInBoth(inside)).toBe(true);
		// At 100 % it touches the edges without going past them.
		setSingleSize(1);
		expect(count((await exportStill()).svg, 'clipPath')).toBe(0);
		setSingleSize(1.5);
		const past = await exportStill();
		expect(count(past.svg, 'clipPath')).toBe(1);
		expect(await sameInBoth(past)).toBe(true);
	});

	it('the background of a cut SVG still fills the tela', async () => {
		setLayoutMode('pattern');
		const { presenter, cleanup } = mountPresenter();
		try {
			await withCapturedDownloads(async (_caught, blobs) => {
				presenter.exportSvg({ includeBackground: true });
				const root = new DOMParser().parseFromString(await blobs[0].text(), 'image/svg+xml');
				const rect = root.getElementById('preview-background');
				expect(rect).not.toBeNull();
				expect(rect!.closest('[clip-path]')).toBeNull();
			});
		} finally {
			cleanup();
		}
	});

	it('an empty mark exports no pattern SVG', async () => {
		setLayoutMode('pattern');
		composition.rings = [];
		const { names } = await exportStill();
		expect(names).toEqual(['pattern.png']);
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

		it('preview, PNG and SVG of a Caleidoscopio are the same picture', async () => {
			setLayoutMode('kaleidoscope');
			const { presenter, canvas, cleanup } = mountPresenter();
			try {
				await withCapturedDownloads(async (caught, blobs) => {
					for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
					presenter.exportPng({ includeBackground: true });
					presenter.exportSvg({ includeBackground: true });
					const svg = `data:image/svg+xml,${encodeURIComponent(await blobs[0].text())}`;
					const [preview, png, vector] = [
						await pixelsOf(canvas, 600),
						await pixelsOf(caught[0].href, 600),
						await pixelsOf(svg, 600)
					];
					expect([samePicture(preview, png), samePicture(png, vector)]).toEqual([true, true]);
				});
			} finally {
				cleanup();
			}
		});

		it('kaleidoscope PNG is background.color where nothing is drawn', async () => {
			// No rings: the whole tile is empty, so the centre (inside the circular mask) shows
			// only the background.
			composition.rings = [];
			setLayoutMode('kaleidoscope');
			const { presenter, cleanup } = mountPresenter();
			try {
				await withCapturedDownloads(async (caught) => {
					presenter.exportPng({ includeBackground: true });
					expect(await pixelAt(caught[0].href, 540, 540)).toEqual([51, 102, 204, 255]);
					presenter.exportPng({ includeBackground: false });
					expect((await pixelAt(caught[1].href, 540, 540))[3]).toBe(0);
				});
			} finally {
				cleanup();
			}
		});
	});

	it('the kaleidoscope PNG of a sheet is as sharp as its SVG', async () => {
		setDestination('print');
		setPrintFormat('a4');
		setOrientation('portrait');
		setDpi(300);
		setLayoutMode('kaleidoscope');
		const { presenter, cleanup } = mountPresenter();
		try {
			await withCapturedDownloads(async (caught, blobs) => {
				presenter.exportPng({ includeBackground: true });
				presenter.exportSvg({ includeBackground: true });
				const svg = `data:image/svg+xml,${encodeURIComponent(await blobs[0].text())}`;
				const [png, vector] = [await pixelsOf(caught[0].href), await pixelsOf(svg, 2480)];
				// Greys between the black ring and the white background: only along its edges.
				const greys = ({ data }: ImageData) => {
					let count = 0;
					for (let i = 0; i < data.length; i += 4) {
						if (data[i + 3] === 255 && data[i] > 40 && data[i] < 215) count++;
					}
					return count;
				};
				expect(greys(vector)).toBeGreaterThan(1000);
				expect(greys(png) / greys(vector)).toBeLessThan(1.6);
			});
		} finally {
			cleanup();
		}
	});

	describe('the surface of a video', () => {
		const SIZE = { width: 1080, height: 1350 };
		beforeEach(() => {
			setScreenFormat('post-portrait');
			composition.rings = [
				{ ...composition.rings[0], curveId: 'builtin-1', arrivalCurveId: 'builtin-0' }
			];
			setBackgroundColor('#ffcc00');
		});
		afterEach(() => setBackgroundColor('#ffffff'));

		/** How far apart two pictures are, on average, for each channel of a pixel. */
		function difference(a: ImageData, b: ImageData): number {
			expect([a.width, a.height]).toEqual([b.width, b.height]);
			let sum = 0;
			for (let i = 0; i < a.data.length; i += 4) {
				for (const c of [0, 1, 2, 3]) sum += Math.abs(a.data[i + c] - b.data[i + c]);
			}
			return sum / a.data.length;
		}

		async function withSurface(
			fn: (surface: ReturnType<typeof presenterSurface>, screen: HTMLCanvasElement) => Promise<void>
		) {
			const ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')!;
			Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
			const { presenter, canvas, cleanup } = mountPresenter('animation');
			const surface = presenterSurface(presenter);
			try {
				await frames();
				await fn(surface, canvas);
			} finally {
				surface.dispose();
				cleanup();
				Object.defineProperty(window, 'devicePixelRatio', ratio);
			}
		}
		const presenterSurface = (p: ReturnType<typeof createPreviewPresenter>) => p.videoSurface(SIZE);
		const frames = async () => {
			for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
		};

		it.each([['single'], ['pattern'], ['kaleidoscope']] as const)(
			'%s: what is on screen, at the size of the video, and the screen does not change',
			async (mode) => {
				setLayoutMode(mode);
				await withSurface(async ({ canvas, draw }, screen) => {
					const before = await pixelsOf(screen, 480);
					draw();
					expect([canvas.width, canvas.height]).toEqual([1080, 1350]);
					expect(difference(await pixelsOf(canvas, 480), before)).toBeLessThan(4);
					await frames();
					expect(await pixelsOf(screen, 480)).toEqual(before);
				});
			}
		);

		it('has the background colour everywhere else, whatever PNG and SVG do with it', async () => {
			background.include = false;
			setLayoutMode('kaleidoscope');
			try {
				await withSurface(async ({ canvas, draw }) => {
					draw();
					const { data } = await pixelsOf(canvas);
					expect([...data.slice(0, 4)]).toEqual([255, 204, 0, 255]);
				});
			} finally {
				background.include = true;
			}
		});

		it('leaves paper ready for whoever draws next', async () => {
			const { presenter, cleanup } = mountPresenter('animation');
			const surface = presenter.videoSurface(SIZE);
			surface.draw();
			surface.dispose();
			expect(() => new paper.Path.Circle([0, 0], 10).remove()).not.toThrow();
			cleanup();
		});

		it('follows the animation, and a layout that changes', async () => {
			await withSurface(async ({ canvas, draw }) => {
				draw();
				const start = await pixelsOf(canvas);
				composition.rings[0].morphT = 1;
				draw();
				const arrival = await pixelsOf(canvas);
				expect(samePicture(start, arrival)).toBe(false);
				for (const mode of ['kaleidoscope', 'single'] as const) {
					setLayoutMode(mode);
					draw();
					expect([canvas.width, canvas.height]).toEqual([1080, 1350]);
					expect(samePicture(await pixelsOf(canvas), arrival)).toBe(mode === 'single');
				}
			});
		});
	});
});
