<script lang="ts">
	import { allowedValue } from '$lib/state/animatable-params';
	import type { Snippet } from 'svelte';
	import AnimatedNote from './AnimatedNote.svelte';
	import AnimatedTag from './AnimatedTag.svelte';
	import RingConfigShell from './RingConfigShell.svelte';
	import SliderField from './SliderField.svelte';

	type SliderSpec = {
		id: string;
		label: string;
		min: number;
		max: number;
		step: number;
		/** The value it keeps, when it takes only some. */
		snap?: (value: number) => number;
		value: number;
		/** Its value comes from the timeline. */
		animated?: boolean;
		oninput: (value: number) => void;
	};

	let {
		title,
		hasOverride,
		onToggle,
		overrideId,
		customizeLabel,
		sliders,
		testid,
		preview
	}: {
		title: string;
		hasOverride: boolean;
		onToggle: (enabled: boolean) => void;
		overrideId: string;
		customizeLabel: string;
		sliders: SliderSpec[];
		testid?: string;
		preview: Snippet;
	} = $props();
</script>

<RingConfigShell {title} {testid} badge={hasOverride}>
	{#snippet content()}
		{@render preview()}

		<label class="flex cursor-pointer items-center gap-2 text-xs select-none">
			<input
				id={overrideId}
				type="checkbox"
				checked={hasOverride}
				onchange={(e) => onToggle((e.target as HTMLInputElement).checked)}
				class="h-4 w-4 cursor-pointer rounded border-input"
			/>
			{customizeLabel}
		</label>

		{#if hasOverride}
			{#each sliders as slider (slider.id)}
				{#snippet tag()}
					<AnimatedTag />
				{/snippet}
				{#snippet note()}
					<AnimatedNote id="{slider.id}-note" />
				{/snippet}
				<SliderField
					label={slider.label}
					name="{title} · {slider.label}"
					value={Number(slider.value.toFixed(2))}
					min={slider.min}
					max={slider.max}
					step={slider.step}
					onchange={(value) => {
						const kept = allowedValue(slider, value);
						slider.oninput(kept);
						return kept;
					}}
					describedby={slider.animated ? `${slider.id}-note` : undefined}
					adornment={slider.animated ? tag : undefined}
					after={slider.animated ? note : undefined}
					testid={slider.id}
				/>
			{/each}
		{/if}
	{/snippet}
</RingConfigShell>
