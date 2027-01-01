<script lang="ts">
	import {
		animationState,
		applyRingArrival,
		audioShows,
		createRingMorph,
		getRingMorphParam,
		morphStatus,
		removeRingMorph,
		setCombineMorph
	} from '$lib/state/animation';
	import { composition } from '$lib/state/composition';
	import { arrivalEqualsStart, detachRingCurve, findCurve } from '$lib/state/curve-links';
	import { ringLabel } from '$lib/state/ring-label';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import AnimatableSlider from './AnimatableSlider.svelte';
	import ArrivalPickerSheet from './ArrivalPickerSheet.svelte';
	import EffectCard from './EffectCard.svelte';
	import PathThumbnail from './PathThumbnail.svelte';
	import { focusSoon } from './return-focus';
	import RingCurveInfo from './RingCurveInfo.svelte';
	import { ArrowRight, Plus } from 'phosphor-svelte';
	import type { Path, Ring } from '$lib/types';

	/** `onedit` opens the points editor of a ring's arrival shape (by ring id), in the page's panel. */
	let { onedit }: { onedit?: (ringId: string) => void } = $props();

	const total = $derived(composition.rings.length);
	const count = $derived(composition.rings.filter((ring) => ring.arrivalCurveId != null).length);
	// Only what moves can be held back.
	const meetsAudio = $derived(count > 0 && animationState.layers.morph && audioShows());

	let pickerOpen = $state(false);
	let pickingRingId = $state<string | null>(null);

	function pick(ring: Ring) {
		pickingRingId = ring.id;
		pickerOpen = true;
	}

	const pickingIndex = () => composition.rings.findIndex((ring) => ring.id === pickingRingId);

	// The new arrival shape is a copy of the starting one: nothing moves until it is edited,
	// so its editor opens at once.
	function create() {
		const index = pickingIndex();
		if (index < 0) return;
		createRingMorph(index);
		onedit?.(composition.rings[index].id);
	}

	// When one curve is both shapes an edit would move them together, and the morph would still
	// stand still: the arrival shape gets a copy first. A base curve is copied by the edit itself.
	function editSame(ring: Ring, index: number) {
		if (ring.arrivalCurveId === ring.curveId && !findCurve(ring.curveId)?.builtin) {
			detachRingCurve(index, 'arrival');
		}
		onedit?.(ring.id);
	}

	/** The button that removed it goes with it: the focus goes to the one that makes another. */
	function removeArrival(ring: Ring, index: number) {
		const row = () => document.querySelector(`[data-ring-row="${CSS.escape(ring.id)}"]`);
		deleteWithUndo(m.toast_arrival_deleted({ ring: ringLabel(ring, index) }), () =>
			removeRingMorph(index)
		);
		focusSoon(() => row()?.querySelector('button'), row);
	}

	/** The same button is on every row: its accessible name adds the ring. */
	const named = (text: string, ring: Ring, index: number) => `${text} · ${ringLabel(ring, index)}`;
</script>

{#snippet thumbnail(path: Path, index: number, slot: 'start' | 'arrival')}
	<span
		class="flex size-7 shrink-0 items-center justify-center rounded border bg-muted/40"
		data-testid="morph-shape-{slot}-{index}"
	>
		<PathThumbnail {path} size={24} />
	</span>
{/snippet}

{#snippet arrivalShapes()}
	{#each composition.rings as ring, i (ring.id)}
		{#if ring.arrivalCurveId != null}
			<div class="flex flex-col gap-2 rounded border p-2" data-testid="ring-morph-config-{i}">
				<div class="flex items-center gap-2">
					<span class="min-w-0 flex-1 truncate text-xs font-medium" title={ringLabel(ring, i)}>
						{ringLabel(ring, i)}
					</span>
					<Button
						variant="ghost"
						size="sm"
						aria-label={named(m.editor_remove_morph(), ring, i)}
						data-testid="morph-remove-{i}"
						onclick={() => removeArrival(ring, i)}
					>
						{m.editor_remove_morph()}
					</Button>
				</div>
				<RingCurveInfo {ring} index={i} curveSlot="arrival">
					{#snippet actions()}
						<Button
							variant="outline"
							size="sm"
							aria-label={named(m.curve_change(), ring, i)}
							data-testid="morph-change-{i}"
							onclick={() => pick(ring)}
						>
							{m.curve_change()}
						</Button>
						<Button
							variant="outline"
							size="sm"
							aria-label={named(m.curve_edit(), ring, i)}
							data-testid="morph-edit-{i}"
							onclick={() => onedit?.(ring.id)}
						>
							{m.curve_edit()}
						</Button>
					{/snippet}
				</RingCurveInfo>
			</div>
		{/if}
	{/each}
{/snippet}

<EffectCard
	layer="morph"
	title={m.animate_layer_morph()}
	note={total > 0 ? m.animate_morph_count({ count, total }) : undefined}
	advanced={count > 0 ? arrivalShapes : undefined}
>
	<!-- Always there, so that a screen reader hears the notice when it appears. -->
	<div class="contents" role="status">
		{#if meetsAudio}
			{@const suspended = morphStatus() === 'suspended'}
			<div
				class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
				data-testid={suspended ? 'morph-suspended' : 'morph-combined'}
			>
				<span class="min-w-0 flex-1">
					{suspended ? m.animate_morph_suspended() : m.animate_morph_combined()}
				</span>
				<Button
					variant="outline"
					size="sm"
					data-testid={suspended ? 'morph-combine' : 'morph-hold'}
					onclick={() => setCombineMorph(suspended)}
				>
					{suspended ? m.animate_morph_combine() : m.animate_morph_hold()}
				</Button>
			</div>
		{/if}
	</div>

	{#if total === 0}
		<p class="text-xs text-muted-foreground">{m.animate_simple_empty()}</p>
	{/if}

	{#each composition.rings as ring, i (ring.id)}
		{@const start = findCurve(ring.curveId)?.path}
		{@const arrival = findCurve(ring.arrivalCurveId)?.path}
		{@const blend = getRingMorphParam(i)}
		<div
			class="flex flex-col gap-1.5 rounded"
			role="group"
			aria-label={ringLabel(ring, i)}
			tabindex="-1"
			data-ring-row={ring.id}
			data-testid="morph-row-{i}"
		>
			<div class="flex min-h-7 items-center gap-2 text-xs">
				<span class="min-w-0 flex-1 truncate" title={ringLabel(ring, i)}>{ringLabel(ring, i)}</span>
				{#if start && arrival}
					{@render thumbnail(start, i, 'start')}
					<ArrowRight size={12} class="shrink-0 text-muted-foreground" />
					{@render thumbnail(arrival, i, 'arrival')}
				{:else if start}
					<Button
						variant="outline"
						size="sm"
						aria-label={named(m.editor_add_morph(), ring, i)}
						data-testid="morph-create-{i}"
						onclick={() => pick(ring)}
					>
						<Plus size={12} />
						{m.editor_create_morph()}
					</Button>
				{:else}
					<span class="text-xs text-muted-foreground">{m.animate_preview_no_shape()}</span>
				{/if}
			</div>
			{#if arrivalEqualsStart(i)}
				<div
					class="flex items-center gap-2 text-xs text-muted-foreground"
					data-testid="morph-same-{i}"
				>
					<span class="min-w-0 flex-1">{m.animate_morph_same()}</span>
					<Button
						variant="outline"
						size="sm"
						aria-label={named(m.curve_edit(), ring, i)}
						onclick={() => editSame(ring, i)}
					>
						{m.curve_edit()}
					</Button>
				</div>
			{/if}
			{#if blend}
				<AnimatableSlider param={blend} />
			{/if}
		</div>
	{/each}
</EffectCard>

<ArrivalPickerSheet
	bind:open={pickerOpen}
	ringId={pickingRingId}
	onapply={(curveId) => applyRingArrival(pickingIndex(), curveId)}
	oncreate={create}
/>
