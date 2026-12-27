<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import SliderField from './SliderField.svelte';
	import {
		layout,
		setSingleOffsetX,
		setSingleOffsetY,
		setSingleSize
	} from '$lib/state/layout.svelte';
	import { OFFSET_LIMIT, SIZE_MIN, SIZE_SLIDER_MAX } from '$lib/geometry/placement';
	import { m } from '$lib/paraglide/messages';

	// Shares are shown and typed in percent.
	const percent = (share: number) => Math.round(share * 100);

	// Open at mount when the mark is moved, so the offset that moves it is in sight.
	let offsetOpen = $state(layout.single.offsetX !== 0 || layout.single.offsetY !== 0);
</script>

<div class="flex flex-col gap-3">
	<SliderField
		label={m.layout_single_size()}
		value={percent(layout.single.size)}
		min={percent(SIZE_MIN)}
		max={percent(SIZE_SLIDER_MAX)}
		step={1}
		onchange={(v) => setSingleSize(v / 100)}
		testid="single-size"
	/>

	<Collapsible.Collapsible bind:open={offsetOpen}>
		<Collapsible.CollapsibleTrigger
			class="flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
			data-testid="single-offset-toggle"
		>
			{#if offsetOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
			{m.layout_single_offset()}
		</Collapsible.CollapsibleTrigger>
		<Collapsible.CollapsibleContent class="flex flex-col gap-3 pt-1.5">
			<SliderField
				label={m.layout_single_offset_x()}
				value={percent(layout.single.offsetX)}
				min={-percent(OFFSET_LIMIT)}
				max={percent(OFFSET_LIMIT)}
				step={1}
				onchange={(v) => setSingleOffsetX(v / 100)}
				testid="single-offset-x"
			/>
			<SliderField
				label={m.layout_single_offset_y()}
				value={percent(layout.single.offsetY)}
				min={-percent(OFFSET_LIMIT)}
				max={percent(OFFSET_LIMIT)}
				step={1}
				onchange={(v) => setSingleOffsetY(v / 100)}
				testid="single-offset-y"
			/>
		</Collapsible.CollapsibleContent>
	</Collapsible.Collapsible>
</div>
