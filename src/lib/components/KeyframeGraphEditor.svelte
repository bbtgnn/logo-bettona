<script lang="ts">
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { refreshPreview } from '$lib/state/animation';
	import {
		handlePoint,
		handleTowards,
		sampleTrack,
		type Keyframe,
		type Track
	} from '$lib/animation/keyframes';
	import { xFromTime, timeFromX, yFromValue, valueFromY } from '$lib/animation/timeline-geometry';
	import { allowedValue, type AnimatableParam } from '$lib/state/animatable-params';
	import { m } from '$lib/paraglide/messages';
	import { draggable } from '$lib/actions/draggable';

	let { param }: { param: AnimatableParam } = $props();

	const HEIGHT = 160;
	// Room for a whole point at the highest and at the lowest value.
	const EDGE = 8;
	const PLOT_HEIGHT = HEIGHT - 2 * EDGE;
	/** Pixels between two samples of the line. */
	const LINE_STEP = 4;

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

	/** Time and value under the pointer. */
	function underPointer(e: PointerEvent): { time: number; value: number } {
		const rect = svgEl!.getBoundingClientRect();
		return {
			time: timeFromX(e.clientX - rect.left, rect.width),
			value: valueFromY(e.clientY - rect.top - EDGE, param.min, param.max, PLOT_HEIGHT)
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

	function movePoint(id: string, e: PointerEvent) {
		const { time, value } = underPointer(e);
		keyframes.moveKeyframe(param.id, id, { time, value: draggedValue(value) });
		refreshPreview();
	}

	function moveHandle(id: string, e: PointerEvent) {
		const pair = curved.find(({ from }) => from.id === id);
		if (!pair) return;
		const handle = handleTowards(pair.from, pair.to, underPointer(e));
		keyframes.setKeyframeHandle(param.id, id, 'out', handle);
		refreshPreview();
	}
</script>

<!-- A row of the timeline's stage, laid out like the ruler and the tracks (docs/adr/0004). -->
<div class="flex gap-2">
	<div class="relative w-40 shrink-0">
		<p data-testid="graph-help" class="pr-10 text-[10px] text-muted-foreground">
			{m.timeline_graph_help()}
		</p>
		{#if kfs.length > 0}
			<!-- At the heights they mark. -->
			<span
				data-testid="graph-max"
				class="absolute right-0 -translate-y-1/2 text-[10px] leading-none text-muted-foreground tabular-nums"
				style="top: {EDGE}px"
			>
				{shown(param.max)}
			</span>
			<span
				data-testid="graph-min"
				class="absolute right-0 translate-y-1/2 text-[10px] leading-none text-muted-foreground tabular-nums"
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
				class="absolute inset-0 overflow-visible rounded bg-muted/40 text-foreground"
			>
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
						class="cursor-pointer fill-foreground"
						use:draggable={{
							onStart: (e) => e.stopPropagation(),
							onMove: (e) => movePoint(kf.id, e)
						}}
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
						class="cursor-pointer fill-primary"
						use:draggable={{
							onStart: (e) => e.stopPropagation(),
							onMove: (e) => moveHandle(from.id, e)
						}}
					/>
				{/each}
			</svg>
		{/if}
	</div>
</div>
