<script lang="ts">
	import SliderField from './SliderField.svelte';
	import { layout, setPatternSize, setPatternSpacing } from '$lib/state/layout.svelte';
	import { SPACING_SLIDER_MAX } from '$lib/geometry/pattern';
	import { SIZE_MIN, SIZE_SLIDER_MAX } from '$lib/geometry/placement';
	import { m } from '$lib/paraglide/messages';

	// Shares are shown and typed in percent.
	const percent = (share: number) => Math.round(share * 100);
</script>

<div class="flex flex-col gap-3">
	<SliderField
		label={m.layout_pattern_size()}
		value={percent(layout.pattern.size)}
		min={percent(SIZE_MIN)}
		max={percent(SIZE_SLIDER_MAX)}
		step={1}
		onchange={(v) => setPatternSize(v / 100)}
		testid="pattern-size"
	/>
	<SliderField
		label={m.layout_pattern_spacing()}
		value={percent(layout.pattern.spacing)}
		min={0}
		max={percent(SPACING_SLIDER_MAX)}
		step={1}
		onchange={(v) => setPatternSpacing(v / 100)}
		testid="pattern-spacing"
	/>
</div>
