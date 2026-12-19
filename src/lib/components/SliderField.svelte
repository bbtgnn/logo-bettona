<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Slider } from '$lib/shadcn/ui/slider/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';

	/**
	 * A value set with a slider or typed: the number field also takes values the slider
	 * does not reach, and the setter it reports to keeps them within its own limits.
	 */
	let {
		label,
		value,
		min,
		max,
		step,
		onchange,
		testid,
		decimals = 0,
		adornment
	}: {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		onchange: (value: number) => void;
		testid: string;
		decimals?: number;
		/** Shown after the label, e.g. whether the value is inherited. */
		adornment?: Snippet;
	} = $props();

	const id = $props.id();
	const shown = $derived(Number(value.toFixed(decimals)));

	function typed(e: Event) {
		const raw = (e.target as HTMLInputElement).value;
		if (raw.trim() === '') return;
		const next = Number(raw);
		if (Number.isFinite(next)) onchange(next);
	}
</script>

<div class="flex flex-col gap-1.5">
	<div class="flex items-center gap-2">
		<label for={id} class="min-w-0 flex-1 truncate text-xs">{label}</label>
		{@render adornment?.()}
		<Input
			{id}
			type="number"
			{step}
			value={shown}
			oninput={typed}
			class="h-7 w-20 text-xs"
			data-testid="{testid}-input"
		/>
	</div>
	<Slider
		type="single"
		{min}
		{max}
		{step}
		value={Math.min(max, Math.max(min, value))}
		onValueChange={onchange}
		aria-label={label}
		data-testid="{testid}-slider"
	/>
</div>
