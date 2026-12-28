<script lang="ts">
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import type { Snippet } from 'svelte';
	import AnimatedTag from './AnimatedTag.svelte';
	import RingConfigShell from './RingConfigShell.svelte';

	type SliderSpec = {
		id: string;
		label: string;
		min: number;
		max: number;
		step: number;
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

		<div class="flex items-center gap-2">
			<input
				id={overrideId}
				type="checkbox"
				checked={hasOverride}
				onchange={(e) => onToggle((e.target as HTMLInputElement).checked)}
				class="h-4 w-4 cursor-pointer rounded border-input"
			/>
			<Label for={overrideId} class="cursor-pointer text-xs">{customizeLabel}</Label>
		</div>

		{#if hasOverride}
			{#each sliders as slider (slider.id)}
				<div class="flex flex-col gap-1">
					<div class="flex items-center gap-2">
						<Label for={slider.id} class="text-xs">{slider.label}</Label>
						{#if slider.animated}
							<AnimatedTag />
						{/if}
					</div>
					<input
						id={slider.id}
						type="range"
						min={slider.min}
						max={slider.max}
						step={slider.step}
						value={slider.value}
						oninput={(e) => slider.oninput(Number((e.target as HTMLInputElement).value))}
					/>
				</div>
			{/each}
		{/if}
	{/snippet}
</RingConfigShell>
