<script lang="ts">
	import { changeParam, findParam } from '$lib/state/animation';
	import { composition, updateRing } from '$lib/state/composition';
	import { findCurve } from '$lib/state/curve-links';
	import { resolveRingHeight } from '$lib/geometry/ring-height';
	import { resolveWaveConfig } from '$lib/geometry/wave';
	import { m } from '$lib/paraglide/messages';
	import WavePreview from './WavePreview.svelte';
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { ringLabel } from '$lib/state/ring-label';
	import RingOverrideConfigItem from './RingOverrideConfigItem.svelte';
	import type { Ring, WaveConfig } from '$lib/types';

	let {
		ring,
		index,
		globalDefault
	}: {
		ring: Ring;
		index: number;
		globalDefault: WaveConfig;
	} = $props();

	const hasOverride = $derived(ring.waveConfig != null);
	const resolved = $derived(resolveWaveConfig(ring, globalDefault));

	function setOverride(enabled: boolean) {
		updateRing(index, { waveConfig: enabled ? { ...globalDefault } : null });
	}

	/** `key` is the last part of the param's id. */
	function slider(key: string, id: string, label: string) {
		const param = findParam(`ring.${ring.id}.wave.${key}`);
		if (!param) return [];
		return {
			id: `${id}-${index}`,
			label,
			min: param.min,
			max: param.max,
			step: param.step,
			snap: param.snap,
			value: param.get(),
			animated: keyframes.tracks[param.id]?.enabled ?? false,
			oninput: (value: number) => changeParam(param, value)
		};
	}

	const sliders = $derived(
		[
			slider('crests', 'ring-crests', m.animate_wave_crests()),
			slider('amplitudeGain', 'ring-amplitude', m.animate_amplitude_gain()),
			slider('phaseSpeed', 'ring-phase-speed', m.animate_phase_speed())
		].flat()
	);
</script>

<RingOverrideConfigItem
	title={ringLabel(ring, index)}
	{hasOverride}
	onToggle={setOverride}
	overrideId="wave-override-{index}"
	customizeLabel={m.animate_customize_wave()}
	{sliders}
>
	{#snippet preview()}
		<WavePreview
			template={findCurve(ring.curveId)?.path ?? null}
			copies={composition.copies}
			ringHeight={resolveRingHeight(ring, composition.ringHeight)}
			crests={resolved.crests}
			amplitude={resolved.amplitudeGain}
			phaseSpeed={resolved.phaseSpeed}
		/>
	{/snippet}
</RingOverrideConfigItem>
