<script lang="ts">
	import {
		animationState,
		audioShows,
		createRingMorph,
		getRingMorphParam,
		morphStatus,
		setCombineMorph
	} from '$lib/state/animation';
	import { composition } from '$lib/state/composition';
	import { findCurve } from '$lib/state/curve-links';
	import { ringLabel } from '$lib/state/ring-label';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import AnimatableSlider from './AnimatableSlider.svelte';
	import EffectCard from './EffectCard.svelte';
	import PathThumbnail from './PathThumbnail.svelte';
	import RingMorphConfigItem from './RingMorphConfigItem.svelte';
	import { ArrowRight } from 'phosphor-svelte';
	import type { Path } from '$lib/types';

	const total = $derived(composition.rings.length);
	const count = $derived(composition.rings.filter((ring) => ring.arrivalCurveId != null).length);
	// Only what moves can be held back.
	const meetsAudio = $derived(count > 0 && animationState.layers.morph && audioShows());

	let advancedOpen = $state(false);
	let createdRingId = $state<string | null>(null);

	// The new arrival shape is a copy of the starting one: nothing moves until it is edited,
	// so its editor opens at once.
	function create(index: number) {
		createRingMorph(index);
		createdRingId = composition.rings[index].id;
		advancedOpen = true;
	}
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
			<RingMorphConfigItem {ring} index={i} startOpen={ring.id === createdRingId} />
		{/if}
	{/each}
{/snippet}

<EffectCard
	layer="morph"
	title={m.animate_layer_morph()}
	note={total > 0 ? m.animate_morph_count({ count, total }) : undefined}
	bind:advancedOpen
	advanced={count > 0 ? arrivalShapes : undefined}
>
	{#if meetsAudio}
		{@const suspended = morphStatus() === 'suspended'}
		<div
			class="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground"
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

	{#if total === 0}
		<p class="text-[11px] text-muted-foreground">{m.animate_simple_empty()}</p>
	{/if}

	{#each composition.rings as ring, i (ring.id)}
		{@const start = findCurve(ring.curveId)?.path}
		{@const arrival = findCurve(ring.arrivalCurveId)?.path}
		{@const blend = getRingMorphParam(i)}
		<div class="flex flex-col gap-1.5" data-testid="morph-row-{i}">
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
						data-testid="morph-create-{i}"
						onclick={() => create(i)}
					>
						{m.editor_create_morph()}
					</Button>
				{:else}
					<span class="text-[11px] text-muted-foreground">{m.animate_preview_no_shape()}</span>
				{/if}
			</div>
			{#if blend}
				<AnimatableSlider param={blend} />
			{/if}
		</div>
	{/each}
</EffectCard>
