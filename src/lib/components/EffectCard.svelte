<script lang="ts">
	import type { Snippet } from 'svelte';
	import { animationState, setLayerEnabled, type AnimationLayer } from '$lib/state/animation';
	import { m } from '$lib/paraglide/messages';
	import PanelDisclosure from './PanelDisclosure.svelte';

	/**
	 * One effect of Animazione: its switch, its main controls, and the rest under Avanzate.
	 * The controls stay in sight while the effect is off, so it can be set up first.
	 */
	let {
		layer,
		title,
		note,
		disabled = false,
		advancedOpen = $bindable(false),
		children,
		advanced
	}: {
		layer: AnimationLayer;
		title: string;
		/** Short text on the title line. */
		note?: string;
		disabled?: boolean;
		advancedOpen?: boolean;
		children?: Snippet;
		advanced?: Snippet;
	} = $props();
</script>

<div class="flex flex-col gap-3 rounded border p-2" data-testid="effect-card-{layer}">
	<!-- With little room the note goes under the title. -->
	<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
		<label class="flex grow items-center gap-2 font-medium" class:opacity-50={disabled}>
			<input
				type="checkbox"
				data-testid="layer-toggle-{layer}"
				checked={!disabled && animationState.layers[layer]}
				{disabled}
				onchange={(e) => setLayerEnabled(layer, (e.target as HTMLInputElement).checked)}
			/>
			{title}
		</label>
		{#if note}
			<span class="text-[11px] text-muted-foreground">{note}</span>
		{/if}
	</div>

	{@render children?.()}

	{#if advanced}
		<PanelDisclosure
			label={m.common_advanced()}
			of={title}
			testid="effect-advanced-{layer}"
			bind:open={advancedOpen}
		>
			{@render advanced()}
		</PanelDisclosure>
	{/if}
</div>
