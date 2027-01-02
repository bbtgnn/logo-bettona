<script lang="ts">
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import {
		composition,
		renameRing,
		setRingColorOverride,
		setRingCopiesOverride,
		setRingHeightOverride,
		setRingIncrementOverride
	} from '$lib/state/composition';
	import { m } from '$lib/paraglide/messages';
	import type { Ring } from '$lib/types';
	import InheritableColor from './InheritableColor.svelte';
	import InheritableControl from './InheritableControl.svelte';

	/** The values of one ring: each follows the mark until the designer changes it. */
	let { ring, index }: { ring: Ring; index: number } = $props();
</script>

<div class="flex flex-col gap-3">
	<InheritableControl
		label={m.mark_ring_height()}
		inherited={composition.ringHeight}
		override={ring.ringHeightOverride}
		min={0.02}
		max={1}
		step={0.01}
		onchange={(v) => setRingHeightOverride(index, v)}
		onreset={() => setRingHeightOverride(index, null)}
		testid="ring-height-{index}"
	/>

	<InheritableControl
		label={m.editor_copies()}
		inherited={composition.copies}
		override={ring.copiesOverride}
		min={1}
		max={24}
		step={1}
		onchange={(v) => setRingCopiesOverride(index, v)}
		onreset={() => setRingCopiesOverride(index, null)}
		testid="ring-copies-{index}"
	/>

	<!-- The innermost ring sits at the base radius: it has no spacing. -->
	{#if index > 0}
		<InheritableControl
			label={m.mark_spacing()}
			inherited={composition.ringIncrement}
			override={ring.incrementOverride}
			min={0}
			max={10}
			step={0.5}
			onchange={(v) => setRingIncrementOverride(index, v)}
			onreset={() => setRingIncrementOverride(index, null)}
			testid="ring-spacing-{index}"
		/>
	{/if}

	<InheritableColor
		label={m.editor_color()}
		inherited={ring.color}
		override={ring.colorOverride}
		onchange={(color) => setRingColorOverride(index, color)}
		onreset={() => setRingColorOverride(index, null)}
		testid="ring-color-{index}"
	/>

	<div class="flex flex-col gap-1">
		<Label for="ring-name-{index}" class="text-xs">{m.editor_ring_name()}</Label>
		<Input
			id="ring-name-{index}"
			type="text"
			value={ring.name ?? ''}
			placeholder={m.editor_ring_label({ index: index + 1 })}
			oninput={(e) => renameRing(index, (e.target as HTMLInputElement).value)}
			data-testid="ring-name-{index}"
		/>
	</div>
</div>
