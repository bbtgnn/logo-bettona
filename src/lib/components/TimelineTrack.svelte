<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { keyframes } from '$lib/state/keyframes.svelte';
	import {
		addKeyframeAt,
		animationState,
		refreshPreview,
		type HiddenReason
	} from '$lib/state/animation';
	import {
		timeFromX,
		percentOf,
		formatSeconds,
		moveByFrames,
		slideByFrames
	} from '$lib/animation/timeline-geometry';
	import { m } from '$lib/paraglide/messages';
	import { arrowOf, slideOf } from '$lib/actions/arrow-keys';
	import { draggable } from '$lib/actions/draggable';
	import type { AnimatableParam } from '$lib/state/animatable-params';
	import type { Keyframe } from '$lib/animation/keyframes';
	import { hiddenText } from './animatable-group-text';
	import { focusSoon, stayOn } from './return-focus';

	let {
		param,
		hidden = null,
		selectedId = null,
		onselect,
		ondelete,
		onremove
	}: {
		param: AnimatableParam;
		/** Why what it animates does not show now, if so. */
		hidden?: HiddenReason | null;
		selectedId?: string | null;
		onselect?: (keyframeId: string | null) => void;
		/** Deletes a keyframe, chosen or not. */
		ondelete?: (keyframeId: string) => void;
		onremove?: () => void;
	} = $props();

	const paramId = $derived(param.id);
	const { label, ownerName, paramName } = $derived(param);

	let rowEl = $state<HTMLDivElement>();

	const kfs = $derived(keyframes.tracks[paramId]?.keyframes ?? []);
	const selectedKf = $derived(kfs.find((k) => k.id === selectedId) ?? null);
	const trk = $derived(keyframes.tracks[paramId]);
	const inPoint = $derived(trk?.inPoint ?? 0);
	const outPoint = $derived(trk?.outPoint ?? 1);

	const timeOf = (progress: number) => formatSeconds(progress * animationState.durationSec, 2);

	function add(time: number) {
		const id = addKeyframeAt(param, time);
		onselect?.(id);
	}

	const dim = $derived(['text-muted-foreground', hidden && 'opacity-50']);

	let addButton = $state<HTMLElement | null>(null);

	function onKeyframeKey(e: KeyboardEvent & { currentTarget: HTMLElement }, kf: Keyframe) {
		const button = e.currentTarget;
		const arrow = arrowOf(e);
		if (arrow && arrow.dx !== 0) {
			e.preventDefault(); // the timeline does not scroll
			onselect?.(kf.id);
			const { durationSec, fps } = animationState;
			const time = moveByFrames(kf.time, arrow.dx * arrow.times, durationSec, fps);
			keyframes.moveKeyframe(paramId, kf.id, { time });
			refreshPreview();
			stayOn(button);
		} else if ((e.key === 'Delete' || e.key === 'Backspace') && ondelete) {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			// The one in use: the panel would delete the chosen one.
			e.preventDefault();
			const next = button.nextElementSibling;
			ondelete(kf.id);
			focusSoon(
				() => next?.matches('[data-keyframe]') && next,
				() => addButton
			);
		}
	}

	/** A trim moves by the same steps as a keyframe; the track keeps its start before its end. */
	function onTrimKey(e: KeyboardEvent, point: number, set: (point: number) => void) {
		const slide = slideOf(e);
		if (slide === null) return;
		e.preventDefault();
		set(slideByFrames(point, slide, animationState.durationSec, animationState.fps));
		refreshPreview();
	}

	function onDblClick(e: MouseEvent) {
		// On a keyframe or a trim handle it is not for the row.
		if (!rowEl || e.target !== rowEl) return;
		const rect = rowEl.getBoundingClientRect();
		add(timeFromX(e.clientX - rect.left, rect.width));
	}
</script>

<div class="flex items-center gap-6">
	<!-- With a finger the buttons take the room: the owner goes on a line of its own over them. -->
	<div
		class="grid w-48 shrink-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-1 phone:w-40 touch:gap-x-0"
		title={label}
	>
		<!-- The owner on its own line: a long name never hides the param. -->
		{#if ownerName && paramName}
			<span class={['truncate text-xs leading-tight touch:col-span-3', dim]}>{ownerName}</span>
			<span
				class={[
					'truncate text-xs leading-tight phone:line-clamp-2 phone:whitespace-normal touch:line-clamp-2 touch:whitespace-normal',
					dim
				]}
			>
				{paramName}
			</span>
		{:else}
			<span class={['row-span-2 truncate text-xs touch:line-clamp-2 touch:whitespace-normal', dim]}>
				{label}
			</span>
		{/if}
		<Button
			bind:ref={addButton}
			variant="outline"
			size="sm"
			class="col-start-2 row-span-2 row-start-1 h-6 w-6 p-0 touch:row-start-2 touch:min-w-11"
			title={m.timeline_add_keyframe()}
			aria-label="{m.timeline_add_keyframe()} · {label}"
			onclick={() => add(animationState.progress)}
		>
			+
		</Button>
		<Button
			variant="ghost"
			size="sm"
			class="col-start-3 row-span-2 row-start-1 h-6 w-6 p-0 touch:row-start-2 touch:min-w-11"
			aria-label="{m.timeline_remove_track()} · {label}"
			title={m.timeline_remove_track()}
			data-testid="track-remove-{paramId}"
			onclick={() => onremove?.()}
		>
			×
		</Button>
	</div>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={rowEl}
		data-testid="track-{paramId}"
		class="relative h-8 flex-1 rounded-md bg-muted/40"
		ondblclick={onDblClick}
	>
		{#if hidden}
			<span
				class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs whitespace-nowrap text-muted-foreground"
			>
				{hiddenText(hidden)}
			</span>
		{/if}
		<!-- Over the trim handles: at either end of the track they are in the same place. -->
		{#each kfs as kf (kf.id)}
			<button
				type="button"
				data-testid="kf-{kf.id}"
				data-keyframe
				aria-label={m.timeline_keyframe_at({ time: timeOf(kf.time), label })}
				aria-pressed={kf.id === selectedId}
				class="absolute top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border bg-foreground {kf.id ===
				selectedId
					? 'ring-2 ring-signal-selection'
					: ''} {hidden ? 'opacity-40' : ''}"
				style="left: {percentOf(kf.time)}"
				onclick={() => onselect?.(kf.id)}
				onkeydown={(e) => onKeyframeKey(e, kf)}
				use:draggable={{
					onStart: (e) => {
						e.stopPropagation();
						onselect?.(kf.id);
					},
					onMove: (e) => {
						if (!rowEl) return;
						const rect = rowEl.getBoundingClientRect();
						keyframes.moveKeyframe(paramId, kf.id, {
							time: timeFromX(e.clientX - rect.left, rect.width)
						});
						refreshPreview();
					}
				}}
			></button>
		{/each}
		{#if inPoint > 0}
			<div
				data-testid="trimmed-before"
				class="pointer-events-none absolute top-0 bottom-0 left-0 rounded-l-md bg-background/60"
				style="width: {percentOf(inPoint)}"
			></div>
		{/if}
		{#if outPoint < 1}
			<div
				data-testid="trimmed-after"
				class="pointer-events-none absolute top-0 right-0 bottom-0 rounded-r-md bg-background/60"
				style="width: {percentOf(1 - outPoint)}"
			></div>
		{/if}
		<div
			data-testid="trim-in-{paramId}"
			role="slider"
			tabindex="0"
			aria-label="{m.timeline_trim_in()} · {label}"
			aria-valuemin={0}
			aria-valuemax={1}
			aria-valuenow={inPoint}
			aria-valuetext={timeOf(inPoint)}
			onkeydown={(e) => onTrimKey(e, inPoint, (point) => keyframes.setTrackInPoint(paramId, point))}
			class="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 cursor-ew-resize bg-signal-trim"
			style="left: {percentOf(inPoint)}"
			use:draggable={{
				onStart: (e) => e.stopPropagation(),
				onMove: (e) => {
					if (!rowEl) return;
					const rect = rowEl.getBoundingClientRect();
					keyframes.setTrackInPoint(paramId, timeFromX(e.clientX - rect.left, rect.width));
					refreshPreview();
				}
			}}
		></div>
		<div
			data-testid="trim-out-{paramId}"
			role="slider"
			tabindex="0"
			aria-label="{m.timeline_trim_out()} · {label}"
			aria-valuemin={0}
			aria-valuemax={1}
			aria-valuenow={outPoint}
			aria-valuetext={timeOf(outPoint)}
			onkeydown={(e) =>
				onTrimKey(e, outPoint, (point) => keyframes.setTrackOutPoint(paramId, point))}
			class="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 cursor-ew-resize bg-signal-trim"
			style="left: {percentOf(outPoint)}"
			use:draggable={{
				onStart: (e) => e.stopPropagation(),
				onMove: (e) => {
					if (!rowEl) return;
					const rect = rowEl.getBoundingClientRect();
					keyframes.setTrackOutPoint(paramId, timeFromX(e.clientX - rect.left, rect.width));
					refreshPreview();
				}
			}}
		></div>
		{#if selectedKf}
			<div
				class="pointer-events-none absolute top-0 bottom-0 w-px bg-signal-selection"
				style="left: {percentOf(selectedKf.time)}"
			></div>
			<span
				data-testid="kf-time"
				class="pointer-events-none absolute -top-4 z-30 -translate-x-1/2 rounded bg-signal-selection px-1 text-xs leading-tight text-foreground"
				style="left: {percentOf(selectedKf.time)}"
			>
				{timeOf(selectedKf.time)}
			</span>
		{/if}
	</div>
</div>
