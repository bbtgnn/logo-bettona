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
	import { m } from '$lib/paraglide/messages';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import SliderField from './SliderField.svelte';
</script>

<!-- The mark decides; each ring may make an exception in its card. -->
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
			/>
			<SliderField
				label={m.editor_base_radius()}
				value={composition.baseRadius}
				min={1}
				max={20}
				step={0.5}
				decimals={1}
				onchange={setBaseRadius}
				testid="mark-radius"
			/>
			<SliderField
				label={m.mark_spacing()}
				value={composition.ringIncrement}
				min={0}
				max={10}
				step={0.5}
				decimals={1}
				onchange={setRingIncrement}
				testid="mark-spacing"
			/>
			<SliderField
				label={m.mark_ring_height()}
				value={composition.ringHeight}
				min={0.02}
				max={1}
				step={0.01}
				decimals={2}
				onchange={setRingHeight}
				testid="mark-height"
			/>
		</div>
		<div class="mt-3 flex gap-2">
			<Button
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
				onclick={clearMark}
			>
				{m.mark_clear()}
			</Button>
		</div>
	{/snippet}
</SidebarCollapsible>
