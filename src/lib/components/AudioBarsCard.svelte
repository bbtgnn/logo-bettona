<script lang="ts">
	import { animationState, getAudioBarsParams } from '$lib/state/animation';
	import { DEFAULT_ANIMATION_STATE } from '$lib/state/animation-persistence';
	import { composition } from '$lib/state/composition';
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { m } from '$lib/paraglide/messages';
	import AnimatableSlider from './AnimatableSlider.svelte';
	import EffectCard from './EffectCard.svelte';
	import RingWaveConfigItem from './RingWaveConfigItem.svelte';
	import type { WaveConfig } from '$lib/types';

	const params = getAudioBarsParams();
	const pick = (...keys: string[]) =>
		keys.map((key) => params.find((p) => p.id === `audioBars.${key}`)!);
	const baseParams = pick('waveAmplitudeGain', 'waveCrests');
	const ADVANCED = ['inputGain', 'wavePhaseSpeed', 'smoothing'] as const;
	const advancedParams = pick(...ADVANCED);

	/** Whether a control of the advanced part is away from its start, or animated. */
	const advancedInUse = () =>
		ADVANCED.some(
			(key) => animationState.audioBars[key] !== DEFAULT_ANIMATION_STATE.audioBars[key]
		) ||
		advancedParams.some((p) => keyframes.tracks[p.id]?.enabled) ||
		composition.rings.some((ring) => ring.waveConfig != null);
	// Open at mount when in use, so what changes the wave is in sight.
	let advancedOpen = $state(advancedInUse());

	const globalWaveDefault = $derived<WaveConfig>({
		crests: animationState.audioBars.waveCrests,
		amplitudeGain: animationState.audioBars.waveAmplitudeGain,
		phaseSpeed: animationState.audioBars.wavePhaseSpeed
	});
</script>

<EffectCard layer="audioBars" title={m.animate_layer_audio_bars()} bind:advancedOpen>
	{#each baseParams as param (param.id)}
		<AnimatableSlider {param} />
	{/each}

	{#snippet advanced()}
		{#each advancedParams as param (param.id)}
			<AnimatableSlider {param} />
		{/each}
		<p class="text-[11px] text-muted-foreground">{m.animate_input_hint()}</p>

		{#if composition.rings.length > 0}
			<div class="flex flex-col gap-1">
				<p class="text-[11px] font-medium text-muted-foreground">{m.animate_ring_exceptions()}</p>
				{#each composition.rings as ring, i (ring.id)}
					<RingWaveConfigItem {ring} index={i} globalDefault={globalWaveDefault} />
				{/each}
			</div>
		{/if}
	{/snippet}
</EffectCard>
