<script lang="ts">
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { animationState, refreshPreview } from '$lib/state/animation';
	import {
		handlePoint,
		handleTowards,
		sampleTrack,
		type Keyframe,
		type Track
	} from '$lib/animation/keyframes';
	import {
		formatSeconds,
		moveByFrames,
		xFromTime,
		timeFromX,
		yFromValue,
		valueFromY
	} from '$lib/animation/timeline-geometry';
	import { allowedValue, type AnimatableParam } from '$lib/state/animatable-params';
	import { nearest, reachOf } from '$lib/animation/reach';
	import { m } from '$lib/paraglide/messages';
	import { arrowOf } from '$lib/actions/arrow-keys';
	import { draggable } from '$lib/actions/draggable';
	import { focusSoon, stayOn } from './return-focus';

	let {
		param,
		selectedId = null,
		onselect,
		ondelete
	}: {
		param: AnimatableParam;
		selectedId?: string | null;
		onselect?: (keyframeId: string) => void;
		/** Deletes a keyframe, chosen or not. */
		ondelete?: (keyframeId: string) => void;
	} = $props();

	const HEIGHT = 160;
	// Room for a whole point at the highest and at the lowest value.
	const EDGE = 8;
	const PLOT_HEIGHT = HEIGHT - 2 * EDGE;
	/** Pixels between two samples of the line. */
	const LINE_STEP = 4;
	// Browsers do not agree on the outline of a shape: the line is its stroke.
	const IN_USE = 'stroke-none stroke-2 outline-none focus-visible:stroke-foreground';
	// As far as REACH, in lib/animation/reach.ts.
	const TAKES = 'block cursor-pointer touch-none';
	const AREA = [TAKES, '[r:12px] touch:[r:22px]'];
	/** Room for half of what is written by the chosen point. */
	const LABEL_HALF = 60;

	let svgEl = $state<SVGSVGElement>();
	// Drawn in the pixels it has on screen: a drawing scaled to fit would not be where the
	// pointer is.
	let width = $state(0);

	const track = $derived<Track>(
		keyframes.tracks[param.id] ?? { paramId: param.id, enabled: false, keyframes: [] }
	);
	const kfs = $derived(track.keyframes);

	const xOf = (time: number) => xFromTime(time, width);
	const yOf = (value: number) => EDGE + yFromValue(value, param.min, param.max, PLOT_HEIGHT);

	function inDrawing(e: PointerEvent) {
		const rect = svgEl!.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	}

	// Pressing also chooses: nothing moves until the pointer has gone this many pixels, and then
	// what was taken off its centre stays as far from the pointer as it was.
	const SLIP = 3;
	let taken = { x: 0, y: 0, dx: 0, dy: 0, moves: false };

	type Taken = { id: string; x: number; y: number; move: (id: string, e: PointerEvent) => void };
	/** What is being dragged, if anything was near enough. */
	let held = $state.raw<Taken | null>(null);

	/** Chooses a keyframe by its point, or by its handle, whichever is nearest to the press. */
	function take(e: PointerEvent) {
		const at = inDrawing(e);
		held = nearest(
			[
				...kfs.map((kf) => ({
					id: kf.id,
					x: xOf(kf.time),
					y: yOf(kf.value),
					move: movePoint
				})),
				// After the points: a handle left on its own point can be taken again.
				...curved.map(({ from, to }) => {
					const { time, value } = handlePoint(from, to);
					return { id: from.id, x: xOf(time), y: yOf(value), move: moveHandle };
				})
			],
			at,
			reachOf(e.pointerType)
		);
		if (!held) return;
		e.stopPropagation();
		onselect?.(held.id);
		taken = { ...at, dx: held.x - at.x, dy: held.y - at.y, moves: false };
	}

	/** Time and value where the pointer has brought what was taken; null if it only slipped. */
	function broughtTo(e: PointerEvent): { time: number; value: number } | null {
		const { x, y } = inDrawing(e);
		taken.moves ||= Math.hypot(x - taken.x, y - taken.y) >= SLIP;
		if (!taken.moves) return null;
		return {
			time: timeFromX(x + taken.dx, width),
			value: valueFromY(y + taken.dy - EDGE, param.min, param.max, PLOT_HEIGHT)
		};
	}

	/**
	 * The value a dragged point takes: one of the slider's where the param has only some,
	 * otherwise a short number less than a pixel away.
	 */
	function draggedValue(value: number): number {
		const grain = param.snap ? param.step : param.step / 10;
		const rounded = param.min + Math.round((value - param.min) / grain) * grain;
		return allowedValue(param, Number(rounded.toPrecision(12)));
	}

	/** As `SliderField` writes it: without the noise of the steps. */
	const shown = (value: number) => String(Number(value.toPrecision(12)));

	const secondsOf = (time: number) => formatSeconds(time * animationState.durationSec, 2);

	const line = $derived.by(() => {
		const { inPoint = 0, outPoint = 1 } = track;
		const steps = Math.ceil(width / LINE_STEP);
		const times = Array.from({ length: steps + 1 }, (_, i) => i / Math.max(1, steps));
		times.push(inPoint, outPoint, ...kfs.map((k) => k.time));
		const points: string[] = [];
		const draw = (time: number, value: number) => points.push(`${xOf(time)},${yOf(value)}`);
		for (const time of [...new Set(times)].sort((a, b) => a - b)) {
			const value = sampleTrack(track, time);
			if (value === null) continue;
			const here = kfs.filter((k) => k.time === time);
			const before = kfs.findLast((k) => k.time < time);
			// A Hold keeps its value up to the instant of the next keyframe.
			if (here.length > 0 && before?.interp === 'hold') draw(time, before.value);
			for (const k of here) draw(time, k.value);
			if (here.length === 0) draw(time, value);
		}
		return points.join(' ');
	});

	/** The keyframes whose outgoing handle shapes the curve, with the one they go towards. */
	const curved = $derived(
		kfs.flatMap((from, i): { from: Keyframe; to: Keyframe }[] => {
			const to = kfs[i + 1];
			return from.interp === 'bezier' && to && to.time > from.time ? [{ from, to }] : [];
		})
	);

	const selected = $derived(kfs.find((k) => k.id === selectedId));
	/** Beside the chosen point, on the side where there is room for it. */
	const label = $derived.by(() => {
		if (!selected) return null;
		const x = xOf(selected.time);
		const y = yOf(selected.value);
		const anchor = x < LABEL_HALF ? 'start' : x > width - LABEL_HALF ? 'end' : 'middle';
		return {
			text: `${secondsOf(selected.time)} · ${shown(selected.value)}`,
			x,
			y: y < HEIGHT / 2 ? y + 20 : y - 12,
			anchor
		} as const;
	});

	function movePoint(id: string, e: PointerEvent) {
		const at = broughtTo(e);
		if (!at) return;
		keyframes.moveKeyframe(param.id, id, { time: at.time, value: draggedValue(at.value) });
		refreshPreview();
	}

	function moveHandle(id: string, e: PointerEvent) {
		const at = broughtTo(e);
		const pair = curved.find(({ from }) => from.id === id);
		if (!at || !pair) return;
		const handle = handleTowards(pair.from, pair.to, at);
		keyframes.setKeyframeHandle(param.id, id, 'out', handle);
		refreshPreview();
	}

	type Key = KeyboardEvent & { currentTarget: SVGElement };

	/** Enter or Space choose a keyframe, from its point or its handle; Delete deletes it. */
	function onKey(e: Key, kf: Keyframe, from: { time: number; value: number }, move: Move) {
		const arrow = arrowOf(e);
		if (arrow) {
			e.preventDefault(); // the timeline does not scroll
			onselect?.(kf.id);
			const { durationSec, fps } = animationState;
			const frames = arrow.dx * arrow.times;
			const value = from.value + arrow.dy * arrow.times * param.step;
			move({
				time: frames === 0 ? from.time : moveByFrames(from.time, frames, durationSec, fps),
				value:
					arrow.dy === 0
						? from.value
						: Math.min(param.max, Math.max(param.min, Number(value.toPrecision(12))))
			});
			refreshPreview();
			stayOn(e.currentTarget);
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault(); // Space is not Play here
			onselect?.(kf.id);
		} else if ((e.key === 'Delete' || e.key === 'Backspace') && ondelete) {
			e.preventDefault(); // the panel would delete the chosen one
			const i = kfs.findIndex((k) => k.id === kf.id);
			const near = kfs[i + 1] ?? kfs[i - 1];
			ondelete(kf.id);
			if (near) focusSoon(() => svgEl?.querySelector(`[data-key-point="${CSS.escape(near.id)}"]`));
		}
	}

	type Move = (to: { time: number; value: number }) => void;

	const pointTo =
		(kf: Keyframe): Move =>
		(to) => {
			// The value of a point moved only in time stays as it is, also one the param would not take.
			const value = to.value === kf.value ? kf.value : allowedValue(param, to.value);
			keyframes.moveKeyframe(param.id, kf.id, { time: to.time, value });
		};

	const handleTo =
		(from: Keyframe, to: Keyframe): Move =>
		(at) =>
			keyframes.setKeyframeHandle(param.id, from.id, 'out', handleTowards(from, to, at));
</script>

<!-- A row of the timeline's stage, laid out like the ruler and the tracks (docs/adr/0004). -->
<div class="flex gap-6">
	<div class="relative w-48 shrink-0 phone:w-40">
		<p data-testid="graph-help" class="pr-10 text-xs text-muted-foreground">
			{m.timeline_graph_help()}
		</p>
		{#if kfs.length > 0}
			<!-- At the heights they mark. -->
			<span
				data-testid="graph-max"
				class="absolute right-0 -translate-y-1/2 text-xs leading-none text-muted-foreground tabular-nums"
				style="top: {EDGE}px"
			>
				{shown(param.max)}
			</span>
			<span
				data-testid="graph-min"
				class="absolute right-0 translate-y-1/2 text-xs leading-none text-muted-foreground tabular-nums"
				style="bottom: {EDGE}px"
			>
				{shown(param.min)}
			</span>
		{/if}
	</div>
	<!-- The drawing takes no part in the layout: with a width of its own it would keep the page
	     as wide as it was. -->
	<div class="relative min-w-0 flex-1" style="height: {HEIGHT}px" bind:clientWidth={width}>
		{#if kfs.length === 0}
			<p
				data-testid="graph-empty"
				class="flex h-full items-center justify-center rounded bg-muted/40 px-4 text-center text-xs text-muted-foreground"
			>
				{m.timeline_graph_empty()}
			</p>
		{:else}
			<svg
				bind:this={svgEl}
				data-testid="graph-{param.id}"
				{width}
				height={HEIGHT}
				class={[
					'absolute inset-0 touch-auto overflow-visible rounded bg-muted/40 text-foreground',
					held && 'cursor-pointer'
				]}
				use:draggable={{
					onStart: take,
					onMove: (e) => held?.move(held.id, e),
					onEnd: () => (held = null)
				}}
			>
				<!-- Where a press takes something: there a finger does not scroll the timeline. -->
				{#snippet area(x: number, y: number)}
					<circle cx={x} cy={y} fill="transparent" class={AREA} />
				{/snippet}
				{#each kfs as kf (kf.id)}
					{@render area(xOf(kf.time), yOf(kf.value))}
				{/each}
				{#each curved as { from, to } (from.id)}
					{@const at = handlePoint(from, to)}
					{@render area(xOf(at.time), yOf(at.value))}
				{/each}

				<polyline
					data-testid="graph-curve"
					points={line}
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
				/>

				{#each kfs as kf (kf.id)}
					<rect
						data-testid="graph-pt-{kf.id}"
						x={xOf(kf.time) - 4}
						y={yOf(kf.value) - 4}
						width="8"
						height="8"
						class={[
							TAKES,
							'fill-foreground',
							kf.id === selectedId && 'stroke-signal-selection stroke-2'
						]}
					/>
				{/each}

				<!-- Over the points: a handle left on its own point can be taken again. -->
				{#each curved as { from, to } (from.id)}
					{@const at = handlePoint(from, to)}
					<line
						x1={xOf(from.time)}
						y1={yOf(from.value)}
						x2={xOf(at.time)}
						y2={yOf(at.value)}
						stroke="currentColor"
						stroke-width="1"
						opacity="0.5"
						pointer-events="none"
					/>
					<circle
						data-testid="graph-handle-{from.id}"
						cx={xOf(at.time)}
						cy={yOf(at.value)}
						r="4"
						class={[TAKES, 'fill-primary']}
					/>
				{/each}

				<!-- For the keyboard, in order of time: the shapes above are in the order in which the
				     pointer meets them. Seen only as a line around what is in use. -->
				{#each kfs as kf (kf.id)}
					{@const pair = curved.find(({ from }) => from.id === kf.id)}
					<rect
						data-key-point={kf.id}
						role="button"
						tabindex="0"
						aria-label={m.timeline_graph_point({
							time: secondsOf(kf.time),
							value: shown(kf.value)
						})}
						aria-pressed={kf.id === selectedId}
						x={xOf(kf.time) - 8}
						y={yOf(kf.value) - 8}
						width="16"
						height="16"
						fill="none"
						pointer-events="none"
						class={IN_USE}
						onclick={() => onselect?.(kf.id)}
						onkeydown={(e) => onKey(e, kf, kf, pointTo(kf))}
					/>
					{#if pair}
						{@const at = handlePoint(pair.from, pair.to)}
						<circle
							role="button"
							tabindex="0"
							aria-label={m.timeline_graph_handle({ time: secondsOf(kf.time) })}
							cx={xOf(at.time)}
							cy={yOf(at.value)}
							r="8"
							fill="none"
							pointer-events="none"
							class={IN_USE}
							onclick={() => onselect?.(kf.id)}
							onkeydown={(e) => onKey(e, kf, at, handleTo(pair.from, pair.to))}
						/>
					{/if}
				{/each}

				{#if label}
					<text
						data-testid="graph-selected"
						x={label.x}
						y={label.y}
						text-anchor={label.anchor}
						class="pointer-events-none fill-foreground text-xs tabular-nums"
					>
						{label.text}
					</text>
				{/if}
			</svg>
		{/if}
	</div>
</div>
