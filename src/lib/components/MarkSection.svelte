<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import {
		composition,
		setBaseRadius,
		setCopies,
		setRingHeight,
		setRingIncrement
	} from '$lib/state/composition';
	import { clearMark, startFromBettona } from '$lib/state/presets';
	import { ringsWithException, type MarkValue } from '$lib/state/ring-exceptions';
	import { ringNames } from '$lib/state/ring-label';
	import { openRings } from '$lib/state/selection.svelte';
	import { m } from '$lib/paraglide/messages';
	import { focusSoon, keepFocus, ringTitle } from './return-focus';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import SliderField from './SliderField.svelte';

	let loadButton = $state<HTMLElement | null>(null);

	function openExceptions(rings: number[]) {
		const ids = rings.map((index) => composition.rings[index].id);
		openRings(ids);
		focusSoon(ringTitle(ids[0]));
	}

	function clear() {
		keepFocus(() => loadButton);
		clearMark();
	}
</script>

<!-- The mark decides; each ring may make an exception in its card. Here, who does: such a
     ring does not follow the slider. -->
{#snippet exceptions(value: MarkValue, label: string)}
	{@const rings = ringsWithException(composition.rings, value)}
	{#if rings.length > 0}
		{@const text = m.editor_ring_exceptions({ count: rings.length })}
		<Button
			variant="outline"
			size="xs"
			aria-label="{label} · {text}"
			title={m.mark_exceptions_of({ rings: ringNames(composition.rings, rings) })}
			onclick={() => openExceptions(rings)}
			data-testid="mark-exceptions-{value}"
		>
			{text}
		</Button>
	{/if}
{/snippet}

<SidebarCollapsible>
	{#snippet trigger()}
		{m.mark_title()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-3">
			<SliderField
				label={m.editor_copies()}
				value={composition.copies}
				min={1}
				max={24}
				step={1}
				onchange={setCopies}
				testid="mark-copies"
			>
				{#snippet adornment()}{@render exceptions('copies', m.editor_copies())}{/snippet}
			</SliderField>
			<SliderField
				label={m.editor_base_radius()}
				value={composition.baseRadius}
				min={1}
				max={20}
				step={0.5}
				onchange={setBaseRadius}
				testid="mark-radius"
			/>
			<SliderField
				label={m.mark_spacing()}
				value={composition.ringIncrement}
				min={0}
				max={10}
				step={0.5}
				onchange={setRingIncrement}
				testid="mark-spacing"
			>
				{#snippet adornment()}{@render exceptions('spacing', m.mark_spacing())}{/snippet}
			</SliderField>
			<SliderField
				label={m.mark_ring_height()}
				value={composition.ringHeight}
				min={0.02}
				max={1}
				step={0.01}
				onchange={setRingHeight}
				testid="mark-height"
			>
				{#snippet adornment()}{@render exceptions('height', m.mark_ring_height())}{/snippet}
			</SliderField>
		</div>
		<div class="mt-3 flex flex-wrap gap-2">
			<Button
				bind:ref={loadButton}
				variant="outline"
				size="sm"
				class="flex-1"
				data-testid="mark-load-bettona"
				onclick={startFromBettona}
			>
				{m.mark_load_bettona()}
			</Button>
			<Button
				variant="outline"
				size="sm"
				class="flex-1"
				data-testid="mark-clear"
				disabled={composition.rings.length === 0}
				onclick={clear}
			>
				{m.mark_clear()}
			</Button>
		</div>
	{/snippet}
</SidebarCollapsible>
