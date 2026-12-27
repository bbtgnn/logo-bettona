<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import AudioBarsCard from './AudioBarsCard.svelte';
	import AudioZonesCard from './AudioZonesCard.svelte';
	import EffectCard from './EffectCard.svelte';
	import MorphCard from './MorphCard.svelte';
	import SidebarCollapsible from './SidebarCollapsible.svelte';

	/** `onedit` opens the points editor of a ring's arrival shape (by ring id). */
	let { onedit }: { onedit?: (ringId: string) => void } = $props();
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.animate_effects()}
	{/snippet}

	{#snippet content()}
		<MorphCard {onedit} />
		<AudioBarsCard />
		<AudioZonesCard />
		<EffectCard
			layer="dataSeries"
			title={m.animate_layer_data_series()}
			note={m.animate_data_series_unavailable()}
			disabled
		/>
	{/snippet}
</SidebarCollapsible>
