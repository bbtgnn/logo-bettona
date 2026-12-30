<script lang="ts">
	import paper from 'paper';
	import type { Frame, GridOptions, Path } from '$lib/types';
	import { CANVAS_COLORS } from '$lib/color/canvas-colors';
	import { Slider } from '$lib/shadcn/ui/slider/index.js';
	import { Switch } from '$lib/shadcn/ui/switch/index.js';
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import { snapToGrid, constrainTo45, type Grid, type Pt } from '$lib/geometry/grid-snap';
	import { fitFrame, frameHolds } from '$lib/geometry/editor-frame';
	import { toPaperPath, fromPaperPath } from '$lib/geometry/path-codec';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';

	const EDITOR_STYLE = {
		anchor: { radius: 6, fillColor: 'white', strokeColor: 'black', strokeWidth: 1.5 },
		handle: { radius: 4, fillColor: CANVAS_COLORS.ink },
		handleLine: { strokeColor: CANVAS_COLORS.line, strokeWidth: 1 },
		grid: { strokeColor: CANVAS_COLORS.grid, strokeWidth: 1 },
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
		size = 320,
		readonly = false
	}: {
		templatePath: Path | null;
		onchange?: (path: Path) => void;
		gridOptions: GridOptions;
		ongridoptionschange?: (opts: GridOptions) => void;
		/** A drag begins, before its first edit, or ends: until then the canvas must not move. */
		ondragging?: (dragging: boolean) => void;
		/** The largest side of the square canvas, in CSS px: it takes the width it has, up to this. */
		size?: number;
		/** Draws the curve without points or handles, and without grid controls. */
		readonly?: boolean;
	} = $props();

	// The canvas is as wide as its box; 0 while the box is not in sight.
	let boxWidth = $state(0);
	const side = $derived(boxWidth > 0 ? Math.min(size, boxWidth) : size);

	let advancedOpen = $state(false);
	// Whether the last shape could not be drawn: the editor says so and waits for the next one.
	let failed = $state(false);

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

	// --- Smooth node detection ---

	const SMOOTH_THRESHOLD_DEG = 0.5;

	function isSmooth(seg: paper.Segment): boolean {
		if (seg.handleIn.isZero() || seg.handleOut.isZero()) return false;
		const angle = seg.handleIn.getDirectedAngle(seg.handleOut);
		// They are anti-parallel (smooth) when the directed angle is ±180°
		return Math.abs(Math.abs(angle) - 180) < SMOOTH_THRESHOLD_DEG;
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
			const editable = !readonly;
			const canvasSize = new paper.Size(side, side);
			if (isDragging) return;
			scope.view.viewSize = canvasSize;
			// An error left to go up would stop the whole page, not this drawing alone.
			try {
				// The handlers are looked up at each edit, so they need no redraw and are never stale.
				draw(scope, path, (edited) => onchange?.(edited), saveFrame, setDragging, opts, editable);
				failed = false;
			} catch (error) {
				console.error('CurveEditor: the curve cannot be drawn', error);
				scope.project.clear();
				scope.view.update();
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
		opts: GridOptions,
		editable: boolean
	) {
		scope.activate();
		scope.project.clear();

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

		if (!editable) {
			scope.view.update();
			return;
		}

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
		}

		// Taken at draw time: a drag can flatten a handle halfway.
		const smoothNodes = segments.map(isSmooth);

		// Handle items per segment — used by anchor drag to sync handle visuals
		type HandleItems = {
			outCircle: paper.Path.Circle | null;
			outLine: paper.Path | null;
			inCircle: paper.Path.Circle | null;
			inLine: paper.Path | null;
		};
		const handleItems = new Map<number, HandleItems>();

		// Helper: sync all handle visual positions for a segment (call after anchor or handle moves)
		function syncHandleItems(segIdx: number) {
			const items = handleItems.get(segIdx);
			if (!items) return;
			const seg = segments[segIdx];
			const anchorVP = group.localToGlobal(seg.point);
			if (items.outCircle && items.outLine) {
				const hvp = group.localToGlobal(seg.point.add(seg.handleOut));
				items.outCircle.position = hvp;
				items.outLine.firstSegment.point = anchorVP;
				items.outLine.lastSegment.point = hvp;
			}
			if (items.inCircle && items.inLine) {
				const hvp = group.localToGlobal(seg.point.add(seg.handleIn));
				items.inCircle.position = hvp;
				items.inLine.firstSegment.point = anchorVP;
				items.inLine.lastSegment.point = hvp;
			}
		}

		// 1. Render handle lines and handle circles for any segment with non-zero handles (behind anchors)
		for (const [segIdx, seg] of segments.entries()) {
			const smooth = smoothNodes[segIdx];
			const anchorViewPos = group.localToGlobal(seg.point);

			// Build items first so drag handlers can cross-reference each other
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

			// Assign drag handlers with cross-references for smooth mirroring
			if (outCircle && outLine) {
				const capturedOutCircle = outCircle;

				let outGrab = new paper.Point(0, 0);
				capturedOutCircle.onMouseDown = (ev: paper.MouseEvent) => {
					setDragging(true);
					outGrab = capturedOutCircle.position.subtract(ev.point);
				};

				capturedOutCircle.onMouseDrag = (ev: paper.MouseEvent) => {
					// 45° origin for a handle is its anchor.
					let newViewPos = resolveDrag(ev, outGrab, group.localToGlobal(seg.point));
					newViewPos = clamp(newViewPos);

					const newOrigPos = group.globalToLocal(newViewPos);
					seg.handleOut = newOrigPos.subtract(seg.point);

					if (smooth && inCircle) {
						const inLen = seg.handleIn.length;
						seg.handleIn = seg.handleOut.normalize().multiply(-inLen);
					}

					syncHandleItems(segIdx);
					emitEdit();
					scope.view.update();
				};

				capturedOutCircle.onMouseUp = () => {
					setDragging(false);
				};

				capturedOutCircle.bringToFront();
			}

			if (inCircle && inLine) {
				const capturedInCircle = inCircle;

				let inGrab = new paper.Point(0, 0);
				capturedInCircle.onMouseDown = (ev: paper.MouseEvent) => {
					setDragging(true);
					inGrab = capturedInCircle.position.subtract(ev.point);
				};

				capturedInCircle.onMouseDrag = (ev: paper.MouseEvent) => {
					let newViewPos = resolveDrag(ev, inGrab, group.localToGlobal(seg.point));
					newViewPos = clamp(newViewPos);

					const newOrigPos = group.globalToLocal(newViewPos);
					seg.handleIn = newOrigPos.subtract(seg.point);

					if (smooth && outCircle) {
						const outLen = seg.handleOut.length;
						seg.handleOut = seg.handleIn.normalize().multiply(-outLen);
					}

					syncHandleItems(segIdx);
					emitEdit();
					scope.view.update();
				};

				capturedInCircle.onMouseUp = () => {
					setDragging(false);
				};

				capturedInCircle.bringToFront();
			}
		}

		// 2. Render anchor circles on top (all segments)
		for (const [segIdx, seg] of segments.entries()) {
			// Get view-space position of this anchor
			const viewPos = group.localToGlobal(seg.point);
			const circle = new paper.Path.Circle(viewPos, anchor.radius);
			circle.fillColor = new paper.Color(anchor.fillColor);
			circle.strokeColor = new paper.Color(anchor.strokeColor);
			circle.strokeWidth = anchor.strokeWidth;

			let anchorGrab = new paper.Point(0, 0);
			let anchorStart = circle.position.clone();
			circle.onMouseDown = (ev: paper.MouseEvent) => {
				setDragging(true);
				anchorGrab = circle.position.subtract(ev.point);
				anchorStart = circle.position.clone();
			};

			circle.onMouseDrag = (ev: paper.MouseEvent) => {
				let newViewPos = resolveDrag(ev, anchorGrab, anchorStart);
				newViewPos = clamp(newViewPos);
				circle.position = newViewPos;

				// Convert back to path's local coordinate space and update segment
				const origPos = group.globalToLocal(newViewPos);
				seg.point = origPos;

				// Sync handle circles and lines for this anchor (handles are relative, but view positions are stale)
				syncHandleItems(segIdx);

				// Emit updated path
				emitEdit();

				scope.view.update();
			};

			circle.onMouseUp = () => {
				setDragging(false);
			};

			circle.bringToFront();
		}

		scope.view.update();
	}
</script>

<div class="flex flex-col gap-2" data-testid="curve-editor">
	<div
		bind:offsetWidth={boxWidth}
		class="relative flex aspect-square items-center justify-center overflow-hidden rounded border bg-muted/50"
		style:width="{size}px"
		style:max-width="100%"
	>
		{#if failed || !templatePath}
			<span class="absolute text-xs text-muted-foreground">
				{failed ? m.curve_editor_failed() : m.curve_editor_empty()}
			</span>
		{/if}
		<canvas
			{@attach setupCanvas}
			width={size}
			height={size}
			role="img"
			aria-label={m.curve_drawing()}
		></canvas>
	</div>

	{#if !readonly}
		<div class="flex flex-col gap-1.5">
			<label class="flex items-center justify-between text-xs">
				<span>{m.tracciati_grid_visible()}</span>
				<Switch
					checked={gridOptions.visible}
					onCheckedChange={(v) => ongridoptionschange?.({ ...gridOptions, visible: v })}
					aria-label={m.tracciati_grid_visible()}
					data-testid="grid-visible-toggle"
				/>
			</label>
			<label class="flex items-center justify-between text-xs">
				<span>{m.tracciati_grid_snap()}</span>
				<Switch
					checked={gridOptions.snap}
					onCheckedChange={(v) => ongridoptionschange?.({ ...gridOptions, snap: v })}
					aria-label={m.tracciati_grid_snap()}
					data-testid="grid-snap-toggle"
				/>
			</label>
			<Button
				variant="outline"
				size="sm"
				class="self-start"
				disabled={!gridOptions.frame}
				data-testid="curve-editor-fit"
				onclick={() => ongridoptionschange?.({ ...gridOptions, frame: undefined })}
			>
				{m.curve_editor_fit()}
			</Button>
			<Collapsible.Collapsible bind:open={advancedOpen}>
				<Collapsible.CollapsibleTrigger
					class="flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
					data-testid="curve-editor-advanced"
				>
					{#if advancedOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
					{m.curve_editor_advanced()}
				</Collapsible.CollapsibleTrigger>
				<Collapsible.CollapsibleContent class="flex flex-col gap-1.5 pt-1.5">
					<label class="flex items-center gap-2 text-xs">
						<span class="shrink-0">{m.tracciati_grid_density()}</span>
						<Slider
							type="single"
							min={GRID_MIN}
							max={GRID_MAX}
							step={1}
							value={gridOptions.density}
							onValueChange={(v) => ongridoptionschange?.({ ...gridOptions, density: v })}
							aria-label={m.tracciati_grid_density()}
							data-testid="grid-density-slider"
							class="w-full"
						/>
					</label>
					<span class="text-[10px] leading-tight text-muted-foreground">
						{m.tracciati_grid_constrain_hint()}
					</span>
				</Collapsible.CollapsibleContent>
			</Collapsible.Collapsible>
		</div>
	{/if}
</div>
