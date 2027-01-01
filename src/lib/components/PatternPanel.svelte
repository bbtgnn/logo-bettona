<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import PanelDisclosure from './PanelDisclosure.svelte';
	import SliderField from './SliderField.svelte';
	import {
		layout,
		setPatternArrangement,
		setPatternMarkRotation,
		setPatternOffsetX,
		setPatternOffsetY,
		setPatternRotation,
		setPatternRowShift,
		setPatternSize,
		setPatternSpacing,
		setPatternSpacingY
	} from '$lib/state/layout.svelte';
	import {
		ARRANGEMENTS,
		DEFAULT_PATTERN,
		SPACING_SLIDER_MAX,
		type Arrangement
	} from '$lib/geometry/pattern';
	import { OFFSET_LIMIT, SIZE_MIN, SIZE_SLIDER_MAX } from '$lib/geometry/placement';
	import { percent } from '$lib/percent';
	import { m } from '$lib/paraglide/messages';

	const LABELS: Record<Arrangement, () => string> = {
		grid: m.layout_pattern_grid,
		bricks: m.layout_pattern_bricks,
		hexagons: m.layout_pattern_hexagons
	};

	const separate = $derived(layout.pattern.spacingY !== null);

	/** The row shift is kept in the other arrangements too, but only Mattoni uses and shows it. */
	const rowShiftInUse = () =>
		layout.pattern.arrangement === 'bricks' && layout.pattern.rowShift !== DEFAULT_PATTERN.rowShift;
	/** Whether a control of the advanced part, among those shown, is away from its start. */
	function advancedInUse(): boolean {
		const fields = ['spacingY', 'markRotation', 'rotation', 'offsetX', 'offsetY'] as const;
		return (
			fields.some((field) => layout.pattern[field] !== DEFAULT_PATTERN[field]) || rowShiftInUse()
		);
	}
	// Open at mount when in use, so what changes the pattern is in sight.
	let advancedOpen = $state(advancedInUse());

	function chooseArrangement(arrangement: Arrangement) {
		setPatternArrangement(arrangement);
		// Back in Mattoni a kept row shift changes the pattern again: show it.
		if (rowShiftInUse()) advancedOpen = true;
	}
</script>

<div class="flex flex-col gap-3">
	<div class="flex flex-col gap-1.5">
		<span class="text-xs">{m.layout_pattern_arrangement()}</span>
		<div class="flex gap-1" role="group" aria-label={m.layout_pattern_arrangement()}>
			{#each ARRANGEMENTS as arrangement (arrangement)}
				<Button
					variant={layout.pattern.arrangement === arrangement ? 'default' : 'outline'}
					size="sm"
					class="flex-1"
					aria-pressed={layout.pattern.arrangement === arrangement}
					data-testid="pattern-arrangement-{arrangement}"
					onclick={() => chooseArrangement(arrangement)}
				>
					{LABELS[arrangement]()}
				</Button>
			{/each}
		</div>
	</div>

	<SliderField
		label={m.layout_pattern_size()}
		value={percent(layout.pattern.size)}
		min={percent(SIZE_MIN)}
		max={percent(SIZE_SLIDER_MAX)}
		step={1}
		onchange={(v) => setPatternSize(v / 100)}
		unit="%"
		testid="pattern-size"
	/>
	<SliderField
		label={separate ? m.layout_pattern_spacing_x() : m.layout_pattern_spacing()}
		value={percent(layout.pattern.spacing)}
		min={0}
		max={percent(SPACING_SLIDER_MAX)}
		step={1}
		onchange={(v) => setPatternSpacing(v / 100)}
		unit="%"
		testid="pattern-spacing"
	/>

	<PanelDisclosure
		label={m.common_advanced()}
		testid="pattern-advanced-toggle"
		bind:open={advancedOpen}
	>
		<label class="flex items-center gap-2 text-xs">
			<input
				type="checkbox"
				checked={separate}
				data-testid="pattern-spacing-separate"
				onchange={() => setPatternSpacingY(separate ? null : layout.pattern.spacing)}
			/>
			{m.layout_pattern_spacing_separate()}
		</label>
		{#if layout.pattern.spacingY !== null}
			<SliderField
				label={m.layout_pattern_spacing_y()}
				value={percent(layout.pattern.spacingY)}
				min={0}
				max={percent(SPACING_SLIDER_MAX)}
				step={1}
				onchange={(v) => setPatternSpacingY(v / 100)}
				unit="%"
				testid="pattern-spacing-y"
			/>
		{/if}
		{#if layout.pattern.arrangement === 'bricks'}
			<SliderField
				label={m.layout_pattern_row_shift()}
				value={percent(layout.pattern.rowShift)}
				min={0}
				max={100}
				step={1}
				onchange={(v) => setPatternRowShift(v / 100)}
				unit="%"
				testid="pattern-row-shift"
			/>
		{/if}
		<SliderField
			label={m.layout_pattern_mark_rotation()}
			value={layout.pattern.markRotation}
			min={0}
			max={360}
			step={1}
			onchange={setPatternMarkRotation}
			unit="°"
			wraps
			testid="pattern-mark-rotation"
		/>
		<SliderField
			label={m.layout_pattern_rotation()}
			value={layout.pattern.rotation}
			min={0}
			max={360}
			step={1}
			onchange={setPatternRotation}
			unit="°"
			wraps
			testid="pattern-rotation"
		/>
		<SliderField
			label={m.layout_offset_x()}
			value={percent(layout.pattern.offsetX)}
			min={-percent(OFFSET_LIMIT)}
			max={percent(OFFSET_LIMIT)}
			step={1}
			onchange={(v) => setPatternOffsetX(v / 100)}
			unit="%"
			testid="pattern-offset-x"
		/>
		<SliderField
			label={m.layout_offset_y()}
			value={percent(layout.pattern.offsetY)}
			min={-percent(OFFSET_LIMIT)}
			max={percent(OFFSET_LIMIT)}
			step={1}
			onchange={(v) => setPatternOffsetY(v / 100)}
			unit="%"
			testid="pattern-offset-y"
		/>
	</PanelDisclosure>
</div>
