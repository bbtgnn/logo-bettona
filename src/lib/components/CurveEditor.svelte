<script lang="ts">
	import paper from 'paper';
	import type { Frame, GridOptions, Path } from '$lib/types';
	import { CANVAS_COLORS } from '$lib/color/canvas-colors';
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import { arrowOf } from '$lib/actions/arrow-keys';
	import { snapToGrid, constrainTo45, lineFrom, type Grid, type Pt } from '$lib/geometry/grid-snap';
	import { fitFrame, frameHolds } from '$lib/geometry/editor-frame';
	import { curvePoints, isSmooth, movePoint, type PointRef } from '$lib/geometry/curve-points';
	import { nearest, REACH, reachOf } from '$lib/animation/reach';
	import { toPaperPath, fromPaperPath } from '$lib/geometry/path-codec';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import { keepFocus } from './return-focus';
	import CurvePointFields from './CurvePointFields.svelte';
	import SliderField from './SliderField.svelte';

	const EDITOR_STYLE = {
		anchor: { radius: 6, fillColor: 'white', strokeColor: 'black', strokeWidth: 1.5 },
		handle: { radius: 4, fillColor: CANVAS_COLORS.ink },
		handleLine: { strokeColor: CANVAS_COLORS.line, strokeWidth: 1 },
		grid: { strokeColor: CANVAS_COLORS.grid, strokeWidth: 1 },
		beside: { strokeColor: CANVAS_COLORS.line },
		padding: 16,
		paddingRect: { strokeColor: CANVAS_COLORS.line, strokeWidth: 1 }
	};

	const GRID_MIN = 2;
	const GRID_MAX = 16;

	let {
		templatePath,
		onchange,
		gridOptions,
		ongridoptionschange,
		ondragging,
		size = 320
	}: {
		templatePath: Path | null;
		onchange?: (path: Path) => void;
		gridOptions: GridOptions;
		ongridoptionschange?: (opts: GridOptions) => void;
		/** A drag begins, before its first edit, or ends: until then the canvas must not move. */
		ondragging?: (dragging: boolean) => void;
		/** The largest side of the square canvas, in CSS px: it takes the width it has, up to this or
		    to `--editor-side`, where the page sets it. */
		size?: number;
	} = $props();

	const id = $props.id();

	// The canvas is as wide as its box; 0 while the box is not in sight.
	let boxWidth = $state(0);
	const side = $derived(boxWidth > 0 ? Math.min(size, boxWidth) : size);

	let advancedOpen = $state(false);
	// Whether the last shape could not be drawn: the editor says so and waits for the next one.
	let failed = $state(false);

	const hasShape = $derived(!failed && templatePath !== null);

	type Drawn = {
		points: (PointRef & Pt)[];
		frame: Frame;
		/** Where a place of the curve's plane is on the canvas, as CSS. */
		styleOf: (place: Pt) => string;
		/** Whether a finger there, in px of the canvas, takes a point. */
		underFinger: (at: Pt) => boolean;
		move: (ref: PointRef, to: Pt) => void;
	};
	/** What can be moved on the canvas, for the keyboard; null where nothing can. */
	let drawn = $state.raw<Drawn | null>(null);
	/** The point last pressed or in use: the fields show it. */
	let chosen = $state.raw<PointRef | null>(null);
	const choose = ({ segment, part }: PointRef) => (chosen = { segment, part });
	const isChosen = (ref: PointRef) => chosen?.segment === ref.segment && chosen.part === ref.part;
	const chosenPoint = $derived(drawn?.points.find(isChosen));
	// Grows at each edit without the mouse: the canvas shows again what was saved of it.
	let edits = $state(0);

	function nameOf({ segment, part }: PointRef): string {
		const n = segment + 1;
		if (part === 'anchor') return m.curve_point({ n });
		return part === 'in' ? m.curve_handle_in({ n }) : m.curve_handle_out({ n });
	}

	/** A handle there would be lost, and on a smooth point the opposite one with it. */
	function isOnAnchor({ segment, part }: PointRef, at: Pt): boolean {
		const anchor = drawn?.points.find((p) => p.segment === segment && p.part === 'anchor');
		if (!drawn || !anchor || part === 'anchor') return false;
		return Math.hypot(at.x - anchor.x, at.y - anchor.y) < drawn.frame.side * 1e-6;
	}

	/** Moves a point where it is asked to, within the frame; where it is already, nothing is saved. */
	function place(point: PointRef & Pt, to: Pt) {
		if (!drawn) return;
		const { x, y, side } = drawn.frame;
		// A handle may be out of the frame already: it goes no further, and is not pulled in.
		const within = (value: number, now: number, from: number) =>
			Math.max(Math.min(from, now), Math.min(value, Math.max(from + side, now)));
		const next = { x: within(to.x, point.x, x), y: within(to.y, point.y, y) };
		if ((next.x === point.x && next.y === point.y) || isOnAnchor(point, next)) return;
		drawn.move(point, next);
		edits += 1;
	}

	/** What the fields do, for the point they are shown for. */
	const fieldsOf = (point: PointRef & Pt) => (to: Pt) => place(point, to);

	/** By 1% of the frame, by 10% with Shift; with Snap from line to line of the grid. */
	function onPointKey(e: KeyboardEvent, point: PointRef & Pt) {
		const arrow = arrowOf(e);
		if (!arrow || !drawn) return;
		e.preventDefault(); // the panel does not scroll
		const { frame } = drawn;
		const step = frame.side / (gridOptions.snap ? gridOptions.density : 100);
		const along = (value: number, from: number, by: number) => {
			if (by === 0) return value;
			if (gridOptions.snap) return from + lineFrom((value - from) / step, by) * step;
			return value + by * step;
		};
		const after = (times: number) => ({
			x: along(point.x, frame.x, arrow.dx * times),
			y: along(point.y, frame.y, -arrow.dy * times)
		});
		// A handle steps over its point.
		const to = after(arrow.times);
		place(point, isOnAnchor(point, to) ? after(arrow.times + 1) : to);
	}

	/**
	 * Paper keeps the page still under every finger on its canvas. One that takes no point, or the
	 * first of two, never reaches it: the panel scrolls, also from the drawing.
	 */
	function onFinger(e: TouchEvent & { currentTarget: HTMLElement }) {
		const { left, top } = e.currentTarget.getBoundingClientRect();
		const { clientX, clientY } = e.touches[0];
		const alone = e.touches.length === 1;
		if (!alone || !drawn?.underFinger({ x: clientX - left, y: clientY - top })) e.stopPropagation();
	}

	// --- Point transform helpers ---

	type PointTransform = (point: paper.Point) => paper.Point;

	function clampPoint(bounds: paper.Rectangle): PointTransform {
		return function (point: paper.Point): paper.Point {
			return new paper.Point(
				Math.max(bounds.left, Math.min(point.x, bounds.right)),
				Math.max(bounds.top, Math.min(point.y, bounds.bottom))
			);
		};
	}

	// --- Canvas setup ---

	function setupCanvas(canvas: HTMLCanvasElement) {
		// State, so that letting go draws again: what was saved meanwhile may not be what the drag
		// left on the canvas, as after Undo from the keyboard.
		let isDragging = $state(false);
		const setDragging = (v: boolean) => {
			isDragging = v;
			ondragging?.(v);
		};

		const scope = new paper.PaperScope();
		scope.setup(canvas);

		// The options are read at each edit: Undo from the keyboard can take the frame away in
		// the middle of a drag, and going on with it must save the frame again.
		function saveFrame(frame: Frame) {
			const saved = gridOptions.frame;
			if (saved && saved.x === frame.x && saved.y === frame.y && saved.side === frame.side) return;
			ongridoptionschange?.({ ...gridOptions, frame });
		}

		// While dragging, the edits that come back as `templatePath`, or a box that changes width,
		// must not reset Paper mid-gesture: the redraw waits for the end of it. Everything it needs is read before
		// the check, because an effect forgets what a run did not read: the editor would stop
		// following its curve, and the next drag would write the old shape over it.
		$effect(() => {
			const path = templatePath;
			const opts = gridOptions; // visible/density/snap — redraw when any change
			const canvasSize = new paper.Size(side, side);
			void edits;
			if (isDragging) return;
			scope.view.viewSize = canvasSize;
			// An error left to go up would stop the whole page, not this drawing alone.
			try {
				// The handlers are looked up at each edit, so they need no redraw and are never stale.
				draw(scope, path, (edited) => onchange?.(edited), saveFrame, setDragging, opts);
				failed = false;
			} catch (error) {
				console.error('CurveEditor: the curve cannot be drawn', error);
				scope.project.clear();
				scope.view.update();
				drawn = null;
				failed = true;
			}
		});

		return () => {
			scope.project.clear();
		};
	}

	function draw(
		scope: paper.PaperScope,
		path: Path | null,
		onchangeCb: (path: Path) => void,
		onframeCb: (frame: Frame) => void,
		setDragging: (v: boolean) => void,
		opts: GridOptions
	) {
		scope.activate();
		scope.project.clear();
		drawn = null;
		scope.view.onMouseDown = scope.view.onMouseDrag = scope.view.onMouseUp = null;

		const { padding, paddingRect, anchor, handle, handleLine, grid } = EDITOR_STYLE;
		const viewBounds = scope.view.bounds;

		const padRect = new paper.Path.Rectangle({
			point: [viewBounds.x + padding, viewBounds.y + padding],
			size: [viewBounds.width - padding * 2, viewBounds.height - padding * 2],
			strokeColor: new paper.Color(paddingRect.strokeColor),
			strokeWidth: paddingRect.strokeWidth,
			fillColor: null
		});
		padRect.sendToBack();

		// Grid geometry — used both for the (optional) visible grid and for snapping.
		const gridLeft = viewBounds.x + padding;
		const gridTop = viewBounds.y + padding;
		const gridW = viewBounds.width - padding * 2;
		const gridH = viewBounds.height - padding * 2;
		const gridSpec: Grid = {
			left: gridLeft,
			top: gridTop,
			stepX: gridW / opts.density,
			stepY: gridH / opts.density
		};

		if (opts.visible) {
			const gridColor = new paper.Color(grid.strokeColor);
			for (let i = 1; i < opts.density; i++) {
				const x = gridLeft + i * gridSpec.stepX;
				const vLine = new paper.Path([
					[x, gridTop],
					[x, gridTop + gridH]
				]);
				vLine.strokeColor = gridColor;
				vLine.strokeWidth = grid.strokeWidth;
				const y = gridTop + i * gridSpec.stepY;
				const hLine = new paper.Path([
					[gridLeft, y],
					[gridLeft + gridW, y]
				]);
				hLine.strokeColor = gridColor;
				hLine.strokeWidth = grid.strokeWidth;
			}
		}

		// paper's MouseEvent type omits `.event`; the DOM event is there at runtime.
		function shiftHeld(ev: paper.MouseEvent): boolean {
			return !!(ev as unknown as { event: MouseEvent }).event?.shiftKey;
		}
		/** Paper passes on the browser's event, of a mouse or of a finger. */
		function reachOfPress(ev: paper.MouseEvent): number {
			const { type } = (ev as unknown as { event: Event }).event;
			return reachOf(type.startsWith('touch') ? 'touch' : 'mouse');
		}
		const toPaper = (p: Pt) => new paper.Point(p.x, p.y);

		// Resolve a drag target. `grab` keeps the cursor↔element offset so the point does
		// not jump on grab. Shift constrains to 45° from `origin`; the Snap toggle snaps the
		// result to the grid. Both compose: constrain first, then snap.
		function resolveDrag(
			ev: paper.MouseEvent,
			grab: paper.Point,
			origin: paper.Point
		): paper.Point {
			let t: paper.Point = ev.point.add(grab);
			if (shiftHeld(ev)) t = toPaper(constrainTo45(origin, t));
			if (opts.snap) t = toPaper(snapToGrid(t, gridSpec));
			return t;
		}

		if (!path || path.cmds.length === 0) {
			scope.view.update();
			return;
		}

		// Build the path in original coordinate space
		const paperPath = toPaperPath(path, scope);
		paperPath.strokeColor = new paper.Color(0, 0, 0);
		paperPath.fillColor = null;
		paperPath.strokeWidth = 1;
		// The line keeps its width whatever the scale of the group below.
		paperPath.strokeScaling = false;

		// The anchors are paper's segments, not the commands: a closed path writes its last
		// edge out, and that command ends on the first point.
		const segments = paperPath.segments;

		// The square of the curve's plane that is shown: the saved one, so that the curve stays
		// where it was put, unless the curve is not in it.
		const anchors = segments.map((seg) => seg.point);
		const frame =
			opts.frame && frameHolds(opts.frame, anchors)
				? opts.frame
				: fitFrame(paperPath.bounds, paperPath.handleBounds);

		// The group shows the frame in the padded square. Its matrix is not applied to the
		// points, or every edit would rewrite the curve in canvas pixels.
		const group = new paper.Group({ children: [paperPath], applyMatrix: false });
		const scale = gridW / frame.side;
		group.matrix = new paper.Matrix(
			scale,
			0,
			0,
			scale,
			gridLeft - frame.x * scale,
			gridTop - frame.y * scale
		);

		// The copies beside it in the ring, which mirrors the curve on its sides (`buildRingPath`):
		// how they join is seen here while it is drawn.
		const beside = new paper.Group();
		beside.applyMatrix = false;
		group.insertChild(0, beside);
		function drawBeside() {
			const { left, right } = paperPath.bounds;
			beside.removeChildren();
			for (const side of [left, right]) {
				const copy = paperPath.clone({ insert: false });
				copy.strokeColor = new paper.Color(EDITOR_STYLE.beside.strokeColor);
				copy.scale(-1, 1, new paper.Point(side, 0));
				beside.addChild(copy);
			}
		}
		drawBeside();

		// Clamp bounds (view-space, inset by padding)
		const clampBounds = new paper.Rectangle(
			new paper.Point(viewBounds.x + padding, viewBounds.y + padding),
			new paper.Size(viewBounds.width - padding * 2, viewBounds.height - padding * 2)
		);
		const clamp = clampPoint(clampBounds);

		// The frame goes before the edit: the copy that the first edit makes of a base curve
		// takes it, and Undo takes both back in one step.
		function emitEdit() {
			onframeCb(frame);
			onchangeCb(fromPaperPath(paperPath));
			const inUse = document.activeElement?.getAttribute('data-curve-point');
			showPoints();
			// A drag can flatten the handle that has the focus.
			if (inUse) void keepFocus(() => pointButton(inUse.replace(/-.*/, '-anchor')));
		}

		// Taken at draw time: a drag can flatten a handle halfway.
		const smoothNodes = segments.map(isSmooth);

		const pointButton = (key: string) =>
			scope.view.element.parentElement?.querySelector(`[data-curve-point="${key}"]`);

		// Shares of the canvas as it is drawn now: during a drag its box may change size. What is
		// out of it has its button on the edge, or the focus would be out of sight.
		const share = (value: number, from: number) => {
			const place = (gridLeft + (value - from) * scale) / viewBounds.width;
			return `${Math.max(0, Math.min(place, 1)) * 100}%`;
		};
		function showPoints() {
			drawn = {
				points: curvePoints(paperPath),
				frame,
				styleOf: ({ x, y }) => `left: ${share(x, frame.x)}; top: ${share(y, frame.y)}`,
				underFinger: (at) => itemNear(at, REACH.touch) !== null,
				move: (ref, to) => {
					movePoint(paperPath, ref, to, smoothNodes[ref.segment]);
					emitEdit();
				}
			};
		}
		showPoints();

		function press(ref: PointRef) {
			// Paper keeps the browser from taking the focus off a field: what is typed there, maybe
			// for another point, is confirmed first.
			// But after the drag begins: the edit must not move the canvas under the pointer.
			setDragging(true);
			const field = document.activeElement;
			if (field instanceof HTMLInputElement) field.blur();
			choose(ref);
		}

		// Handle items per segment — used by anchor drag to sync handle visuals
		type HandleItems = {
			outCircle: paper.Path.Circle | null;
			outLine: paper.Path | null;
			inCircle: paper.Path.Circle | null;
			inLine: paper.Path | null;
		};
		const handleItems = new Map<number, HandleItems>();
		/** All that can be taken, the last on top. */
		const items: (PointRef & { item: paper.Path.Circle })[] = [];
		const itemNear = (at: Pt, reach: number) =>
			nearest(
				items.map((one) => ({ ...one, x: one.item.position.x, y: one.item.position.y })),
				at,
				reach
			);

		// Helper: sync all handle visual positions for a segment (call after anchor or handle moves)
		function syncHandleItems(segIdx: number) {
			const drawnOf = handleItems.get(segIdx);
			if (!drawnOf) return;
			const seg = segments[segIdx];
			const anchorVP = group.localToGlobal(seg.point);
			if (drawnOf.outCircle && drawnOf.outLine) {
				const hvp = group.localToGlobal(seg.point.add(seg.handleOut));
				drawnOf.outCircle.position = hvp;
				drawnOf.outLine.firstSegment.point = anchorVP;
				drawnOf.outLine.lastSegment.point = hvp;
			}
			if (drawnOf.inCircle && drawnOf.inLine) {
				const hvp = group.localToGlobal(seg.point.add(seg.handleIn));
				drawnOf.inCircle.position = hvp;
				drawnOf.inLine.firstSegment.point = anchorVP;
				drawnOf.inLine.lastSegment.point = hvp;
			}
		}

		// 1. Render handle lines and handle circles for any segment with non-zero handles (behind anchors)
		for (const [segIdx, seg] of segments.entries()) {
			const anchorViewPos = group.localToGlobal(seg.point);

			let outCircle: paper.Path.Circle | null = null;
			let outLine: paper.Path | null = null;
			let inCircle: paper.Path.Circle | null = null;
			let inLine: paper.Path | null = null;

			// Out-handle
			if (!seg.handleOut.isZero()) {
				const handleOrigPos = seg.point.add(seg.handleOut);
				const handleViewPos = group.localToGlobal(handleOrigPos);

				outLine = new paper.Path([anchorViewPos, handleViewPos]);
				outLine.strokeColor = new paper.Color(handleLine.strokeColor);
				outLine.strokeWidth = handleLine.strokeWidth;

				outCircle = new paper.Path.Circle(handleViewPos, handle.radius);
				outCircle.fillColor = new paper.Color(handle.fillColor);
				outCircle.strokeColor = null;
			}

			// In-handle
			if (!seg.handleIn.isZero()) {
				const handleOrigPos = seg.point.add(seg.handleIn);
				const handleViewPos = group.localToGlobal(handleOrigPos);

				inLine = new paper.Path([anchorViewPos, handleViewPos]);
				inLine.strokeColor = new paper.Color(handleLine.strokeColor);
				inLine.strokeWidth = handleLine.strokeWidth;

				inCircle = new paper.Path.Circle(handleViewPos, handle.radius);
				inCircle.fillColor = new paper.Color(handle.fillColor);
				inCircle.strokeColor = null;
			}

			// Register into map so anchor drag can sync these items
			handleItems.set(segIdx, { outCircle, outLine, inCircle, inLine });

			if (outCircle) items.push({ segment: segIdx, part: 'out', item: outCircle });
			if (inCircle) items.push({ segment: segIdx, part: 'in', item: inCircle });
			outCircle?.bringToFront();
			inCircle?.bringToFront();
		}

		// 2. Render anchor circles on top (all segments)
		for (const [segIdx, seg] of segments.entries()) {
			// Get view-space position of this anchor
			const viewPos = group.localToGlobal(seg.point);
			const circle = new paper.Path.Circle(viewPos, anchor.radius);
			circle.fillColor = new paper.Color(anchor.fillColor);
			circle.strokeColor = new paper.Color(anchor.strokeColor);
			circle.strokeWidth = anchor.strokeWidth;

			circle.bringToFront();
			items.push({ segment: segIdx, part: 'anchor', item: circle });
		}

		// One press for the whole drawing, which takes what is nearest to it.
		let held:
			| (PointRef & { item: paper.Path.Circle; grab: paper.Point; start: paper.Point })
			| null = null;
		scope.view.onMouseDown = (ev: paper.MouseEvent) => {
			const taken = itemNear(ev.point, reachOfPress(ev));
			if (!taken) return;
			press(taken);
			const { segment, part, item } = taken;
			const start = item.position.clone();
			held = { segment, part, item, start, grab: start.subtract(ev.point) };
		};
		scope.view.onMouseDrag = (ev: paper.MouseEvent) => {
			if (!held) return;
			const { segment, part, item, grab, start } = held;
			// 45° origin for a handle is its anchor.
			const origin = part === 'anchor' ? start : group.localToGlobal(segments[segment].point);
			const to = clamp(resolveDrag(ev, grab, origin));
			if (part === 'anchor') item.position = to;
			movePoint(paperPath, { segment, part }, group.globalToLocal(to), smoothNodes[segment]);
			// Handles go with their anchor, but what is drawn of them does not by itself.
			syncHandleItems(segment);
			drawBeside();
			emitEdit();
			scope.view.update();
		};
		scope.view.onMouseUp = () => {
			if (!held) return;
			held = null;
			setDragging(false);
		};

		scope.view.update();
	}
</script>

<div class="flex flex-col gap-2" style:max-width="{size}px" data-testid="curve-editor">
	<div
		bind:offsetWidth={boxWidth}
		class="relative mx-auto flex aspect-square items-center justify-center overflow-clip rounded border bg-muted/50"
		style:width="{size}px"
		style:max-width="min(100%, var(--editor-side, 100%))"
	>
		{#if !hasShape}
			<span class="absolute text-xs text-muted-foreground">
				{failed ? m.curve_editor_failed() : m.curve_editor_empty()}
			</span>
		{/if}
		<div class="relative shrink-0" ontouchstartcapture={onFinger}>
			<!-- A drawing, with a name: what the keyboard moves is the buttons after it. -->
			<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
			<canvas
				{@attach setupCanvas}
				width={size}
				height={size}
				class="block"
				role="img"
				aria-label={m.curve_drawing()}
				aria-describedby={hasShape ? `${id}-sides` : undefined}
			></canvas>
			{#if hasShape}
				<!-- In the margin of the frame. -->
				<span
					class="pointer-events-none absolute inset-x-0 top-0 text-center text-xs text-muted-foreground"
					aria-hidden="true">{m.curve_editor_outside()}</span
				>
				<span
					class="pointer-events-none absolute inset-x-0 bottom-0 text-center text-xs text-muted-foreground"
					aria-hidden="true">{m.curve_editor_inside()}</span
				>
				<span id="{id}-sides" hidden>{m.curve_editor_sides()}</span>
			{/if}
			<!-- For the keyboard, over the points of the canvas, which the pointer takes as before. -->
			{#each drawn?.points ?? [] as point (`${point.segment}-${point.part}`)}
				<button
					type="button"
					data-curve-point="{point.segment}-{point.part}"
					aria-label={nameOf(point)}
					aria-pressed={isChosen(point)}
					class="pointer-events-none absolute size-6 -translate-1/2 rounded-full"
					style={drawn?.styleOf(point)}
					onfocus={() => choose(point)}
					onkeydown={(e) => onPointKey(e, point)}
				></button>
			{/each}
		</div>
	</div>

	<div class="flex flex-col gap-1.5">
		<!-- The same room with and without a point: nothing below moves. -->
		<div class="h-12 touch:h-16">
			{#if chosenPoint}
				<CurvePointFields
					name={nameOf(chosenPoint)}
					x={chosenPoint.x}
					y={chosenPoint.y}
					onchange={fieldsOf(chosenPoint)}
				/>
			{:else if drawn}
				<p class="text-xs text-muted-foreground">{m.curve_point_none()}</p>
			{/if}
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs touch:gap-y-0">
			<label class="-my-[3px] flex items-center gap-2 touch:my-0">
				<input
					type="checkbox"
					class="h-4 w-4"
					checked={gridOptions.visible}
					onchange={(e) =>
						ongridoptionschange?.({ ...gridOptions, visible: e.currentTarget.checked })}
					data-testid="grid-visible-toggle"
				/>
				{m.tracciati_grid_visible()}
			</label>
			<label class="-my-[3px] flex items-center gap-2 touch:my-0">
				<input
					type="checkbox"
					class="h-4 w-4"
					checked={gridOptions.snap}
					onchange={(e) => ongridoptionschange?.({ ...gridOptions, snap: e.currentTarget.checked })}
					data-testid="grid-snap-toggle"
				/>
				{m.tracciati_grid_snap()}
			</label>
			<!-- A finger has no Shift. -->
			<span class="text-muted-foreground touch:hidden">{m.tracciati_grid_constrain_hint()}</span>
		</div>
		<Collapsible.Collapsible bind:open={advancedOpen}>
			<Collapsible.CollapsibleTrigger
				class="-mt-[3px] flex min-h-6 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground touch:mt-0 touch:min-h-11"
				data-testid="curve-editor-advanced"
			>
				{#if advancedOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
				{m.curve_editor_advanced()}
			</Collapsible.CollapsibleTrigger>
			<Collapsible.CollapsibleContent class="flex flex-col gap-1.5 pt-0.5 touch:pt-0">
				<SliderField
					label={m.tracciati_grid_density()}
					min={GRID_MIN}
					max={GRID_MAX}
					step={1}
					value={gridOptions.density}
					onchange={(v) =>
						ongridoptionschange?.({
							...gridOptions,
							density: Math.round(Math.min(GRID_MAX, Math.max(GRID_MIN, v)))
						})}
					testid="grid-density"
				/>
				<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
					<Button
						variant="outline"
						size="sm"
						class="shrink-0"
						disabled={!gridOptions.frame}
						aria-describedby={gridOptions.frame ? undefined : `${id}-fits`}
						data-testid="curve-editor-fit"
						onclick={() => ongridoptionschange?.({ ...gridOptions, frame: undefined })}
					>
						{m.curve_editor_fit()}
					</Button>
					{#if !gridOptions.frame}
						<p id="{id}-fits" class="text-xs text-muted-foreground">{m.curve_editor_fits()}</p>
					{/if}
				</div>
			</Collapsible.CollapsibleContent>
		</Collapsible.Collapsible>
	</div>
</div>
