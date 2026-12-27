<script lang="ts">
	import { animationState, getAudioZonesParams } from '$lib/state/animation';
	import { composition } from '$lib/state/composition';
	import { m } from '$lib/paraglide/messages';
	import AnimatableSlider from './AnimatableSlider.svelte';
	import EffectCard from './EffectCard.svelte';
	import RingZoneConfigItem from './RingZoneConfigItem.svelte';

	const params = getAudioZonesParams();

	// Open at mount when a ring has its own intensities, so what changes it is in sight.
	let advancedOpen = $state(composition.rings.some((ring) => ring.zoneConfig != null));
</script>

{#snippet ringExceptions()}
	<div class="flex flex-col gap-1">
		<p class="text-[11px] font-medium text-muted-foreground">{m.animate_ring_exceptions()}</p>
		{#each composition.rings as ring, i (ring.id)}
			<RingZoneConfigItem
				{ring}
				index={i}
				globalDefault={animationState.audioZones.defaultIntensity}
			/>
		{/each}
	</div>
{/snippet}

<EffectCard
	layer="audioZones"
	title={m.animate_layer_audio_zones()}
	bind:advancedOpen
	advanced={composition.rings.length > 0 ? ringExceptions : undefined}
>
	{#each params as param (param.id)}
		<AnimatableSlider {param} />
	{/each}
</EffectCard>
