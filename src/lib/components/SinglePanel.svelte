<script lang="ts">
	import PanelDisclosure from './PanelDisclosure.svelte';
	import SliderField from './SliderField.svelte';
	import {
		layout,
		setSingleOffsetX,
		setSingleOffsetY,
		setSingleSize
	} from '$lib/state/layout.svelte';
	import { OFFSET_LIMIT, SIZE_MIN, SIZE_SLIDER_MAX } from '$lib/geometry/placement';
	import { percent } from '$lib/percent';
	import { m } from '$lib/paraglide/messages';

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
		unit="%"
		testid="single-size"
	/>

	<PanelDisclosure
		label={m.layout_single_offset()}
		testid="single-offset-toggle"
		bind:open={offsetOpen}
	>
		<SliderField
			label={m.layout_offset_x()}
			value={percent(layout.single.offsetX)}
			min={-percent(OFFSET_LIMIT)}
			max={percent(OFFSET_LIMIT)}
			step={1}
			onchange={(v) => setSingleOffsetX(v / 100)}
			unit="%"
			testid="single-offset-x"
		/>
		<SliderField
			label={m.layout_offset_y()}
			value={percent(layout.single.offsetY)}
			min={-percent(OFFSET_LIMIT)}
			max={percent(OFFSET_LIMIT)}
			step={1}
			onchange={(v) => setSingleOffsetY(v / 100)}
			unit="%"
			testid="single-offset-y"
		/>
	</PanelDisclosure>
</div>
