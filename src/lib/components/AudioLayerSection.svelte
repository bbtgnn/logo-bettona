<script lang="ts">
	import { animationState, setLayerEnabled } from '$lib/state/animation';
	import { m } from '$lib/paraglide/messages';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import AnimatableSlider from './AnimatableSlider.svelte';
	import type { AnimatableParam } from '$lib/state/animatable-params';
	import type { Snippet } from 'svelte';

	let {
		layerKey,
		title,
		params,
		paramsLabel,
		perRing
	}: {
		layerKey: 'audioBars' | 'audioZones';
		title: string;
		params: AnimatableParam[];
		paramsLabel?: string;
		perRing: Snippet;
	} = $props();
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{title}
	{/snippet}

	{#snippet content()}
		<div class="space-y-3">
			<label class="flex items-center gap-2 text-xs font-medium">
				<input
					type="checkbox"
					data-testid="layer-toggle-{layerKey}"
					aria-label={m.animate_layer_toggle()}
					checked={animationState.layers[layerKey]}
					onchange={(e) => setLayerEnabled(layerKey, (e.target as HTMLInputElement).checked)}
				/>
				{title}
			</label>

			<div class="flex flex-col gap-2 rounded border border-border p-2">
				{#if paramsLabel}
					<div class="flex flex-col gap-2">
						<p class="text-[11px] font-medium text-muted-foreground">{paramsLabel}</p>
						{#each params as param (param.id)}
							<AnimatableSlider {param} />
						{/each}
					</div>
				{:else}
					{#each params as param (param.id)}
						<AnimatableSlider {param} />
					{/each}
				{/if}

				{@render perRing()}
			</div>
		</div>
	{/snippet}
</SidebarCollapsible>
