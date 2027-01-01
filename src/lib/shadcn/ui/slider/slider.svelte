<script lang="ts">
	import { Slider as SliderPrimitive } from 'bits-ui';
	import { cn, type WithoutChildrenOrChild } from '$lib/shadcn/utils.js';

	let {
		ref = $bindable(null),
		value = $bindable(),
		orientation = 'horizontal',
		class: className,
		thumbLabel,
		thumbValueText,
		thumbDescribedby,
		...restProps
	}: WithoutChildrenOrChild<SliderPrimitive.RootProps> & {
		/** The accessible name of the thumb, which is what a screen reader announces. */
		thumbLabel?: string;
		/** What it says for its value, when the number alone is not enough. */
		thumbValueText?: string;
		/** The id of what explains its value. */
		thumbDescribedby?: string;
	} = $props();
</script>

<!--
Discriminated Unions + Destructing (required for bindable) do not
get along, so we shut typescript up by casting `value` to `never`.
-->
<SliderPrimitive.Root
	bind:ref
	bind:value={value as never}
	data-slot="slider"
	{orientation}
	class={cn(
		'relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col',
		className
	)}
	{...restProps}
>
	{#snippet children({ thumbItems })}
		<span
			data-slot="slider-track"
			data-orientation={orientation}
			class={cn(
				'relative grow rounded bg-input data-horizontal:my-px data-horizontal:h-0.5 data-horizontal:w-full data-vertical:mx-px data-vertical:h-full data-vertical:w-0.5'
			)}
		>
			<SliderPrimitive.Range
				data-slot="slider-range"
				class={cn(
					'absolute rounded bg-primary select-none data-horizontal:-inset-y-px data-vertical:-inset-x-px'
				)}
			/>
		</span>
		<!-- By index: the items are new objects at every value, and a new thumb would lose the focus. -->
		{#each thumbItems as thumb (thumb.index)}
			<SliderPrimitive.Thumb
				data-slot="slider-thumb"
				index={thumb.index}
				aria-label={thumbLabel}
				aria-valuetext={thumbValueText}
				aria-describedby={thumbDescribedby}
				class="relative block size-3 shrink-0 rounded border border-foreground bg-white ring-ring/50 transition-[color,box-shadow] select-none after:absolute after:-inset-2 hover:ring-1 active:ring-1 disabled:pointer-events-none disabled:opacity-50 touch:after:-inset-[17px]"
			/>
		{/each}
	{/snippet}
</SliderPrimitive.Root>
