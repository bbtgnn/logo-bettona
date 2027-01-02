import paper from 'paper';
import { untrack } from 'svelte';
import { telaPixelSize, telaProportion, telaSvgSize } from '$lib/state/tela.svelte';
import { setSvgSize } from '$lib/geometry/svg-size';
import { background as compositionBackground } from '$lib/state/background.svelte';
import { animationState, audioShows, morphStatus } from '$lib/state/animation';
import { composition } from '$lib/state/composition';
import { drawableComposition } from '$lib/state/curve-links';
import { markScene, type MarkScene } from '$lib/state/mark-scene';
import {
	createRenderPipeline,
	type RenderInput,
	type RenderResult
} from '$lib/geometry/render-pipeline';
import { highlightRing } from '$lib/geometry/mark-highlight';
import { clipToView } from '$lib/geometry/clip-to-view';
import { patternOffsets, patternTurn } from '$lib/geometry/pattern';
import { repeatMark } from '$lib/geometry/repeat-mark';
import { ringAtPoint } from '$lib/geometry/ring-hit';
import {
	highlightedRingId,
	hoverRing,
	openRingFromCanvas,
	selection,
	target
} from '$lib/state/selection.svelte';
import { BASE_LONG_SIDE, proportionToCanvasSize } from '$lib/geometry/aspect-ratio';
import { kaleidoscope } from '$lib/state/kaleidoscope.svelte';
import { layout, layoutPlacement } from '$lib/state/layout.svelte';
import { renderKaleidoscopeToCanvas, generateKaleidoscopeSVG } from '$lib/geometry/kaleidoscope';
import { composeTileWithBackground } from '$lib/geometry/kaleidoscope-tile';
import { exportStatus } from '$lib/state/export-status.svelte';

// Offscreen square tile rendered as the kaleidoscope source: for the SVG, and the least on screen.
const TILE_PX = 600;
// Around the mark that fills its view, for a side of BASE_LONG_SIDE: it grows with the view.
const MARK_PADDING = 32;
// However large the export: a square of 4096 px a side already takes 64 MB.
const TILE_MAX_PX = 4096;
// Rest mark fills this fraction of the frame, leaving headroom for petals to open
// toward the edge. Coupled with ZONE_BASS_REACH (bend.ts), the polar-space zone push.
const REST_FRACTION = 0.45;

// The kaleidoscope is drawn as fine as the screen up to so many pixels, then shown larger: every
// frame copies the tile in each sector. At 990 px 3 frames in 10 came late for a screen of 120 Hz,
// at 800 1 in 100 (measured in 2027-01).
const KALEIDOSCOPE_MAX_PX = 800;

/**
 * What the canvas shows, one per section: Marchio the still mark (never the kaleidoscope),
 * Composizione the still layout, Animazione the layout in motion with its audio effects.
 */
export type PreviewView = 'mark' | 'layout' | 'animation';

/**
 * How the rings are drawn in a view: the one source for the canvas, the kaleidoscope tile
 * and the static exports. Still views show the current frame: they keep the morph and leave
 * out what the audio effects wrote on the rings, without clearing it. So does the animation
 * when the audio does not show. With the morph off every view shows the starting shapes.
 */
function poseFor(view: PreviewView): Partial<RenderInput> {
	const morph = morphStatus();
	// A still view has no audio, so nothing holds the morph back there.
	const still = { ignoreMorph: morph === 'off', ignoreWave: true, ignoreZoneDrive: true };
	if (view === 'mark') return still;
	// Composizione and Animazione lay the mark out; Marchio shows it fitted, without layout.
	const placement = layoutPlacement();
	if (view === 'layout' || !audioShows()) return { ...still, placement };
	const { audioBars, audioZones } = animationState.layers;
	return {
		placement,
		// In pause an effect switched off leaves its last pose on the rings.
		ignoreWave: !audioBars,
		ignoreZoneDrive: !audioZones,
		// Held back, the audio rides the primary petal: bypassed in the render only.
		ignoreMorph: morph !== 'on',
		// audioZones reserves edge headroom by holding a stable rest-derived scale instead
		// of re-fitting the deformed pose; the pipeline owns that two-pass.
		restFit: audioZones ? { fraction: REST_FRACTION } : undefined
	};
}

/** The ring to show at its arrival shape: the one in the points editor, while nothing plays. */
function ringAtArrival(view: PreviewView): string | null {
	if (view !== 'animation' || animationState.isPlaying || exportStatus.rendering) return null;
	const ring = composition.rings.find((r) => r.id === selection.editedArrivalId);
	return ring?.arrivalCurveId != null ? ring.id : null;
}

/** Marchio while a curve is tried: the mark as the curve would make it. */
function triedScene(view: PreviewView): MarkScene | null {
	const where = target();
	if (view !== 'mark' || selection.triedCurveId === null || where === null) return null;
	return markScene(selection.triedCurveId, where);
}

/** What to draw in a view and how: the rings as they are, but the one whose arrival is edited. */
function sceneFor(view: PreviewView): Pick<RenderInput, 'composition'> & Partial<RenderInput> {
	const scene = triedScene(view)?.mark ?? drawableComposition();
	const pose = poseFor(view);
	const editedId = ringAtArrival(view);
	if (editedId === null) return { composition: scene, ...pose };
	// The renderer draws the morph of every ring or of none: where the view leaves it out, the
	// other rings stay at their starting shape by hand.
	const rings = scene.rings.map((ring) => {
		if (ring.id === editedId) return { ...ring, morphT: 1 };
		return pose.ignoreMorph ? { ...ring, morphT: 0 } : ring;
	});
	return {
		...pose,
		composition: { ...scene, rings },
		ignoreMorph: false,
		ignoreWave: true,
		ignoreZoneDrive: true
	};
}

function paintBackground(scope: paper.PaperScope) {
	scope.activate();
	const background = new paper.Path.Rectangle(scope.view.bounds);
	background.fillColor = new paper.Color(compositionBackground.color);
	background.name = 'preview-background';
	background.sendToBack();
}

type PixelSize = { width: number; height: number };

/** The kaleidoscope's source for an output of this size: big enough not to be enlarged much. */
function tilePixels({ width, height }: PixelSize): number {
	return Math.min(TILE_MAX_PX, Math.max(TILE_PX, Math.min(width, height)));
}

/** What a video is recorded from: a canvas of the video's size, drawn on request. */
export type VideoSurface = {
	canvas: HTMLCanvasElement;
	/** Paints Animazione as it is now. */
	draw(): void;
	dispose(): void;
};

/**
 * Owns the visible preview canvas: the paper.js composition render, the offscreen
 * kaleidoscope tile, the rAF kaleidoscope loop, and the pictures that are exported. The canvas has exactly
 * one writer at a time — the composition $effect (Singolo and Pattern) yields while
 * kaleidoscope mode runs its own loop — and that arbitration, the tile-snapshot lifecycle,
 * and the rAF lifecycle all live here instead of being spread across the component's effects.
 *
 * `attach` is a Svelte attachment for the <canvas>, given a getter for the view to show. It
 * wires the reactive effects and returns the teardown. `svgFile` and `pngFile` always draw the
 * Composizione view, whatever is on screen; who asks for a file names and saves it (export-still.ts).
 */
export function createPreviewPresenter() {
	let scope: paper.PaperScope | undefined;
	let canvasEl: HTMLCanvasElement | undefined;
	let pipeline: ReturnType<typeof createRenderPipeline> | undefined;

	let tileScope: paper.PaperScope | undefined;
	let tileCanvas: HTMLCanvasElement | undefined;
	let currentTile: HTMLCanvasElement | undefined;
	let kaleidoFrame: number | null = null;

	/** The tela with this longest side. Without one, as the SVG draws it, whatever is on screen. */
	function canvasSize(longSide = BASE_LONG_SIDE): PixelSize {
		const p = telaProportion();
		return proportionToCanvasSize(p.width, p.height, longSide);
	}

	/** A canvas of exactly this size, whatever the screen's pixel ratio, to draw on with paper. */
	function createPaperCanvas({ width, height }: PixelSize) {
		const visible = scope;
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		canvas.setAttribute('hidpi', 'off');
		const own = new paper.PaperScope();
		own.setup(canvas);
		const dispose = () => {
			own.project.remove();
			// Drawing left it the active one, and new paper items need a project.
			visible?.activate();
		};
		return { canvas, scope: own, dispose };
	}

	function ensureTileScope() {
		if (tileScope) return;
		tileCanvas = document.createElement('canvas');
		tileCanvas.width = TILE_PX;
		tileCanvas.height = TILE_PX;
		tileScope = new paper.PaperScope();
		tileScope.setup(tileCanvas);
	}

	/** Draws the kaleidoscope's source, a square of `px`: the same picture at any size. */
	function drawTile(target: paper.PaperScope, px: number, view: PreviewView): RenderResult {
		return pipeline!.render({
			scope: target,
			viewport: { width: px, height: px, padding: (MARK_PADDING * px) / BASE_LONG_SIDE },
			...sceneFor(view),
			// The tile is the kaleidoscope's source: the mark fills it, the Singolo placement does not apply.
			placement: undefined
		});
	}

	/** The source for a visible canvas of this size; a dense screen draws it finer by itself. */
	function renderTile(view: PreviewView, size: PixelSize): HTMLCanvasElement {
		ensureTileScope();
		const { pixelRatio } = tileScope!.view;
		const px = Math.ceil(Math.min(size.width, size.height) / pixelRatio);
		drawTile(tileScope!, Math.max(TILE_PX, px), view);
		// The tile stays transparent; the kaleidoscope paints the background itself.
		return composeTileWithBackground(tileCanvas!, null);
	}

	// Kaleidoscope render params with the carpet background from the composition
	// background (not a stored kaleidoscope field). The drawBackground getter is evaluated
	// into the spread, so the render layer reads a plain boolean.
	function kaleidoParams(overrides?: { drawBackground?: boolean }) {
		const base = { ...kaleidoscope, backgroundColor: compositionBackground.color };
		return overrides?.drawBackground === undefined
			? base
			: { ...base, drawBackground: overrides.drawBackground };
	}

	function drawKaleidoscope(view: PreviewView) {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;
		const tile = (currentTile ??= renderTile(view, canvasEl));
		renderKaleidoscopeToCanvas(ctx, tile, tile.width, tile.height, kaleidoParams(), {
			width: canvasEl.width,
			height: canvasEl.height
		});
	}

	function kaleidoscopeSvg(includeBackground: boolean): string | null {
		ensureTileScope();
		const { renderedCount } = drawTile(tileScope!, TILE_PX, 'layout');
		if (renderedCount === 0) return null;
		tileScope!.activate();
		const tileSvg = tileScope!.project.exportSVG({ asString: true }) as string;
		const params = kaleidoParams({
			drawBackground: includeBackground ? kaleidoscope.drawBackground : false
		});
		return generateKaleidoscopeSVG(tileSvg, params, canvasSize());
	}

	/** Draws a flat view: the mark, repeated over the tela when the layout is Pattern. */
	function drawFlat(
		target: paper.PaperScope,
		viewport: RenderInput['viewport'],
		view: PreviewView
	): RenderResult {
		const result = pipeline!.render({
			scope: target,
			viewport,
			...sceneFor(view)
		});
		if (view !== 'mark' && layout.mode === 'pattern') {
			repeatMark(target, patternOffsets(viewport, layout.pattern), patternTurn(layout.pattern));
		}
		return result;
	}

	function flatSvg(includeBackground: boolean): string | null {
		const { width, height } = canvasSize();
		const off = new paper.PaperScope();
		off.setup(document.createElement('canvas'));
		// Off screen, so the visible canvas never flickers.
		const { renderedCount } = drawFlat(off, { width, height }, 'layout');
		if (renderedCount === 0) return null;
		clipToView(off);
		if (includeBackground) paintBackground(off);
		const svg = off.project.exportSVG({ asString: true }) as string;
		off.project.clear();
		return svg;
	}

	/** Composizione as an SVG file; null when the mark is empty. */
	function svgFile({ includeBackground }: { includeBackground: boolean }): Blob | null {
		if (!pipeline) return null;
		const svg =
			layout.mode === 'kaleidoscope'
				? kaleidoscopeSvg(includeBackground)
				: flatSvg(includeBackground);
		if (svg === null) return null;
		return new Blob([setSvgSize(svg, telaSvgSize())], { type: 'image/svg+xml' });
	}

	/** Encodes what the canvas shows now, off the page's own thread; null when it cannot. */
	const encodePng = (canvas: HTMLCanvasElement) =>
		new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));

	/**
	 * Composizione as a PNG file of the exact size of the tela (screen pixels, or the sheet at its
	 * DPI); null when the mark is empty, or when the device cannot make a canvas this large.
	 */
	async function pngFile({
		includeBackground
	}: {
		includeBackground: boolean;
	}): Promise<Blob | null> {
		if (!pipeline) return null;
		const { width, height } = telaPixelSize();

		if (layout.mode === 'kaleidoscope') {
			const out = Object.assign(document.createElement('canvas'), { width, height });
			const ctx = out.getContext('2d');
			if (!ctx) return null;
			const px = tilePixels({ width, height });
			const tile = createPaperCanvas({ width: px, height: px });
			try {
				const { renderedCount } = drawTile(tile.scope, px, 'layout');
				if (renderedCount === 0) return null;
				const params = kaleidoParams({
					drawBackground: includeBackground ? kaleidoscope.drawBackground : false
				});
				renderKaleidoscopeToCanvas(ctx, tile.canvas, px, px, params, { width, height });
			} finally {
				tile.dispose();
			}
			return encodePng(out);
		}

		// Flat: off screen at the full size, so the PNG is independent of the visible canvas. The
		// canvas starts transparent → background off yields a transparent PNG.
		const off = createPaperCanvas({ width, height });
		try {
			const { renderedCount } = drawFlat(off.scope, { width, height }, 'layout');
			if (renderedCount === 0) return null;
			if (includeBackground) paintBackground(off.scope);
			off.scope.view.update();
			// The browser takes the picture at once: the canvas can go before the file is ready.
			return encodePng(off.canvas);
		} finally {
			off.dispose();
		}
	}

	/**
	 * For a video: Animazione as it is at each `draw`, off screen, at the size of the video. A
	 * video has no transparency: where nothing is drawn there is the background colour.
	 */
	function videoSurface(size: PixelSize): VideoSurface {
		const canvas = document.createElement('canvas');
		canvas.width = size.width;
		canvas.height = size.height;
		const ctx = canvas.getContext('2d')!;
		const px = tilePixels(size);
		// Made when they are needed: the layout can change meanwhile, from another tab.
		let flat: ReturnType<typeof createPaperCanvas> | undefined;
		let tile: ReturnType<typeof createPaperCanvas> | undefined;
		let disc: CanvasRenderingContext2D | undefined;

		/** The view alone, on a canvas of its own. */
		function drawView(): HTMLCanvasElement {
			if (layout.mode !== 'kaleidoscope') {
				flat ??= createPaperCanvas(size);
				drawFlat(flat.scope, size, 'animation');
				flat.scope.view.update();
				return flat.canvas;
			}
			tile ??= createPaperCanvas({ width: px, height: px });
			drawTile(tile.scope, px, 'animation');
			disc ??= Object.assign(document.createElement('canvas'), size).getContext('2d')!;
			renderKaleidoscopeToCanvas(disc, tile.canvas, px, px, kaleidoParams(), size);
			return disc.canvas;
		}

		return {
			canvas,
			draw() {
				const view = drawView();
				ctx.fillStyle = compositionBackground.color;
				ctx.fillRect(0, 0, size.width, size.height);
				ctx.drawImage(view, 0, 0);
			},
			dispose() {
				flat?.dispose();
				tile?.dispose();
			}
		};
	}

	/** `getLongSide`: the longest side of the canvas in CSS pixels; the tela gives the other. */
	function attach(
		canvas: HTMLCanvasElement,
		getView: () => PreviewView = () => 'layout',
		getLongSide: () => number = () => BASE_LONG_SIDE
	) {
		canvasEl = canvas;
		scope = new paper.PaperScope();
		scope.setup(canvas);
		pipeline = createRenderPipeline();
		const showsKaleidoscope = () => layout.mode === 'kaleidoscope' && getView() !== 'mark';
		// The rings on screen, for picking one under the pointer.
		let shownRings: RenderResult['ringItems'] = [];

		// Marchio only: the canvas picks rings. Other views ignore the pointer.
		function ringUnder(e: MouseEvent): string | null {
			// The page may show the canvas smaller than it is drawn (the layout shrinks it):
			// bring the pointer from the canvas box to the view's own pixels.
			const { viewSize } = scope!.view;
			const sx = canvas.clientWidth > 0 ? viewSize.width / canvas.clientWidth : 1;
			const sy = canvas.clientHeight > 0 ? viewSize.height / canvas.clientHeight : 1;
			const point = scope!.view.viewToProject(new paper.Point(e.offsetX * sx, e.offsetY * sy));
			return ringAtPoint(shownRings, point);
		}
		function onPointerMove(e: PointerEvent) {
			if (getView() !== 'mark' || e.pointerType === 'touch') return;
			const id = ringUnder(e);
			hoverRing(id);
			canvas.style.cursor = id ? 'pointer' : '';
		}
		function onPointerLeave() {
			hoverRing(null);
			canvas.style.cursor = '';
		}
		function onClick(e: MouseEvent) {
			if (getView() !== 'mark') return;
			openRingFromCanvas(ringUnder(e));
		}
		canvas.addEventListener('pointermove', onPointerMove);
		canvas.addEventListener('pointerleave', onPointerLeave);
		canvas.addEventListener('click', onClick);

		// Paint the flat composition to the visible canvas while the kaleidoscope is not shown.
		// Kaleidoscope mode owns the canvas via its rAF loop below, so this yields to it to
		// keep the two writers from racing (flicker) on shared canvas pixels.
		$effect(() => {
			if (showsKaleidoscope()) return;
			// The canvas has the proportions of the tela; the render pipeline applies this as
			// the paper view size, so changing the format reshapes the canvas.
			const { width, height } = canvasSize(getLongSide());
			// The kaleidoscope sizes the canvas itself, behind paper's back: on a hi-DPI screen
			// paper would keep drawing at half resolution, because its own size did not change.
			// Any other size makes it set the canvas up again in the render below.
			if (canvas.width !== Math.floor(width * scope!.view.pixelRatio)) {
				scope!.view.viewSize = new paper.Size(1, 1);
			}
			// Same for the CSS box, which paper only updates on a hi-DPI screen.
			canvas.style.width = `${width}px`;
			canvas.style.height = `${height}px`;
			const { ringItems } = drawFlat(
				scope!,
				{ width, height, padding: (MARK_PADDING * getLongSide()) / BASE_LONG_SIDE },
				getView()
			);
			shownRings = ringItems;
			// Marchio shows the selected (or hovered) ring in evidence, or the one a curve is tried on; the others fade, but while a
			// colour is chosen.
			// Exports draw their own scope, so the highlight never reaches them.
			const highlighted =
				getView() === 'mark' ? (triedScene('mark')?.highlightedId ?? highlightedRingId()) : null;
			if (highlighted && ringItems.some((r) => r.ringId === highlighted)) {
				highlightRing(ringItems, highlighted, { othersInFull: selection.choosingColor });
			}

			// Behind the rings, the background chosen in Composizione. pipeline.render() cleared
			// the scope, so it is added again at every render.
			paintBackground(scope!);
			scope!.view.update();
		});

		// Kaleidoscope rAF loop: the sole writer of the visible canvas while enabled.
		$effect(() => {
			if (!showsKaleidoscope()) {
				if (kaleidoFrame !== null) {
					cancelAnimationFrame(kaleidoFrame);
					kaleidoFrame = null;
				}
				return;
			}
			// Restart only when the view changes. sectors/repeat are read live inside
			// drawKaleidoscope every frame, so they must NOT be dependencies here —
			// keyframing them would otherwise tear down and rebuild the rAF loop every frame.
			currentTile = undefined;
			const view = getView();
			const loop = () => {
				drawKaleidoscope(view);
				kaleidoFrame = requestAnimationFrame(loop);
			};
			kaleidoFrame = requestAnimationFrame(loop);
			return () => {
				if (kaleidoFrame !== null) {
					cancelAnimationFrame(kaleidoFrame);
					kaleidoFrame = null;
				}
			};
		});

		// While in kaleidoscope mode the composition no longer paints the visible canvas
		// (gated above), so this keeps the canvas sized to the aspect ratio and redraws the
		// tile whenever the composition (playback writes on it at every frame), its curves, the
		// way the view draws them or the aspect change. The tile
		// renders to the OFFSCREEN scope, so the rAF loop stays the only writer of the visible
		// canvas (no flicker).
		$effect(() => {
			if (!showsKaleidoscope()) return;
			void $state.snapshot(drawableComposition()); // deep-track the composition and its curves
			const shown = canvasSize(getLongSide());
			const fine = Math.round(getLongSide() * scope!.view.pixelRatio);
			const size = canvasSize(Math.min(fine, KALEIDOSCOPE_MAX_PX));
			const { width, height } = size;
			let wiped = false;
			if (canvasEl) {
				if (canvasEl.width !== width || canvasEl.height !== height) {
					canvasEl.width = width;
					canvasEl.height = height;
					wiped = true;
				}
				// paper.js sets inline style.width/height at setup (hi-DPI path); the
				// kaleidoscope owns the visible canvas here, so keep the CSS box in sync
				// with the aspect ratio or the new buffer gets stretched into the old box.
				canvasEl.style.width = `${shown.width}px`;
				canvasEl.style.height = `${shown.height}px`;
			}
			currentTile = renderTile(getView(), size);
			// A new size wipes the canvas: it does not wait for the loop, or one frame is blank. What
			// it reads is the loop's business, not a reason to draw the tile again.
			if (wiped) untrack(() => drawKaleidoscope(getView()));
		});

		return () => {
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerleave', onPointerLeave);
			canvas.removeEventListener('click', onClick);
			scope?.project.clear();
			pipeline?.dispose();
			// Release the offscreen tile scope created lazily for kaleidoscope mode.
			tileScope?.project.clear();
			if (kaleidoFrame !== null) {
				cancelAnimationFrame(kaleidoFrame);
				kaleidoFrame = null;
			}
		};
	}

	return {
		attach,
		svgFile,
		pngFile,
		videoSurface
	};
}

/**
 * The single presenter instance bound to the app's one visible canvas. PreviewCanvas
 * (main pane) attaches it; the exports (export-still.ts, export-video.ts) ask the same
 * instance for their pictures.
 */
export const previewPresenter = createPreviewPresenter();
