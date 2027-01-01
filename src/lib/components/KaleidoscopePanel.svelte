<script lang="ts">
	import AnimatableSlider from './AnimatableSlider.svelte';
	import PanelDisclosure from './PanelDisclosure.svelte';
	import {
		DEFAULT_KALEIDOSCOPE,
		kaleidoscope,
		setCircularMask
	} from '$lib/state/kaleidoscope.svelte';
	import { KALEIDO_PARAM_BY_ID } from '$lib/state/kaleidoscope-params';
	import { KALEIDO_GLOBAL_ROTATION, keyframes } from '$lib/state/keyframes.svelte';
	import { m } from '$lib/paraglide/messages';

	// The sliders stay as they are; only which ones show at once changes.
	const BASE = [
		'kaleidoscope.sectors',
		'kaleidoscope.repeat',
		'kaleidoscope.scale',
		KALEIDO_GLOBAL_ROTATION
	].map((id) => KALEIDO_PARAM_BY_ID[id]);
	const ADVANCED_KEYS = ['tileRotation', 'carpetRotation', 'offsetDistance', 'tileSize'] as const;
	const ADVANCED = ADVANCED_KEYS.map((key) => KALEIDO_PARAM_BY_ID[`kaleidoscope.${key}`]);

	/** Whether a control of the advanced part is away from its start, or animated. */
	const advancedInUse = () =>
		[...ADVANCED_KEYS, 'circularMask' as const].some(
			(key) => kaleidoscope[key] !== DEFAULT_KALEIDOSCOPE[key]
		) || ADVANCED.some((param) => keyframes.tracks[param.id]?.enabled);
	// Open at mount when in use, so what changes the kaleidoscope is in sight.
	let advancedOpen = $state(advancedInUse());

	const checked = (e: Event) => (e.target as HTMLInputElement).checked;
</script>

<div class="flex flex-col gap-3">
	{#each BASE as param (param.id)}
		<AnimatableSlider {param} animatable={false} />
	{/each}

	<PanelDisclosure
		label={m.common_advanced()}
		testid="kaleido-advanced-toggle"
		bind:open={advancedOpen}
	>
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
	</PanelDisclosure>
</div>
