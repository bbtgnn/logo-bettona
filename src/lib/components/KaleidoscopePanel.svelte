<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import AnimatableSlider from './AnimatableSlider.svelte';
	import { kaleidoscope, setCircularMask } from '$lib/state/kaleidoscope.svelte';
	import { KALEIDO_PARAM_BY_ID } from '$lib/state/kaleidoscope-params';
	import { KALEIDO_GLOBAL_ROTATION } from '$lib/state/keyframes.svelte';
	import { m } from '$lib/paraglide/messages';

	// The sliders stay as they are; only which ones show at once changes.
	const BASE = [
		'kaleidoscope.sectors',
		'kaleidoscope.repeat',
		'kaleidoscope.scale',
		KALEIDO_GLOBAL_ROTATION
	].map((id) => KALEIDO_PARAM_BY_ID[id]);
	const ADVANCED = [
		'kaleidoscope.tileRotation',
		'kaleidoscope.carpetRotation',
		'kaleidoscope.offsetDistance',
		'kaleidoscope.tileSize'
	].map((id) => KALEIDO_PARAM_BY_ID[id]);

	const checked = (e: Event) => (e.target as HTMLInputElement).checked;

	let advancedOpen = $state(false);
</script>

<div class="flex flex-col gap-3">
	{#each BASE as param (param.id)}
		<AnimatableSlider {param} animatable={false} />
	{/each}

	<Collapsible.Collapsible bind:open={advancedOpen}>
		<Collapsible.CollapsibleTrigger
			class="flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
			data-testid="kaleido-advanced-toggle"
		>
			{#if advancedOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
			{m.layout_kaleido_advanced()}
		</Collapsible.CollapsibleTrigger>
		<Collapsible.CollapsibleContent class="flex flex-col gap-3 pt-1.5">
			{#each ADVANCED as param (param.id)}
				<AnimatableSlider {param} animatable={false} />
			{/each}
			<label class="flex items-center gap-2 text-xs">
				<input
					type="checkbox"
					aria-label={m.editor_kaleido_circular_mask()}
					checked={kaleidoscope.circularMask}
					onchange={(e) => setCircularMask(checked(e))}
				/>
				{m.editor_kaleido_circular_mask()}
			</label>
		</Collapsible.CollapsibleContent>
	</Collapsible.Collapsible>
</div>
