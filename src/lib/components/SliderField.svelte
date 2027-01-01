<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { Slider } from '$lib/shadcn/ui/slider/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';

	/**
	 * A value set with a slider or typed. The field takes values the slider does not reach,
	 * and reports what was typed on Enter or on leaving it, and an arrow at once; the setter it
	 * reports to keeps the value within its own limits.
	 */
	let {
		label,
		value,
		min,
		max,
		step,
		onchange,
		testid,
		adornment
	}: {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		onchange: (value: number) => void;
		testid: string;
		/** Shown after the label, e.g. whether the value is inherited. */
		adornment?: Snippet;
	} = $props();

	const id = $props.id();

	// What the designer is typing, kept apart from the value until it is committed.
	let draft = $state<string | null>(null);
	// Whom it is typed for: the field can pass to another value before it is left.
	let report: ((value: number) => void) | null = null;
	// Float noise from steps (0.30000000000000004) is dropped; the stored value is not rounded.
	const shown = $derived(draft ?? String(Number(value.toPrecision(12))));

	async function commit(field: HTMLInputElement) {
		if (draft === null) return;
		const next = draft.trim() === '' ? Number.NaN : Number(draft);
		draft = null;
		if (Number.isFinite(next)) report?.(next);
		// When the value is kept as it was, nothing changes for Svelte, and the field would go
		// on showing what was asked for.
		await tick();
		if (draft === null && field.value !== shown) field.value = shown;
	}

	/** Typing, and taking it back, say how they change the text; the arrows of the field do not. */
	const isTyping = (e: Event) => /^(insert|delete|history)/.test((e as InputEvent).inputType ?? '');

	function oninput(e: Event & { currentTarget: HTMLInputElement }) {
		if (draft === null) report = onchange;
		draft = e.currentTarget.value;
		if (!isTyping(e)) commit(e.currentTarget);
	}

	function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (e.key === 'Enter') commit(e.currentTarget);
		else if (e.key === 'Escape') draft = null;
	}

	// The slider snaps a value off its step and reports it without being touched: only
	// what the designer does with it (pointer or keys) is reported.
	let touching = false;
</script>

<svelte:window onpointerup={() => (touching = false)} />

<div class="flex flex-col gap-1.5 touch:gap-0" data-slider-field>
	<div class="flex items-center gap-2">
		<label for={id} class="min-w-0 flex-1 truncate text-xs">{label}</label>
		{@render adornment?.()}
		<Input
			{id}
			type="number"
			{step}
			value={shown}
			{oninput}
			onblur={(e) => commit(e.currentTarget)}
			onchange={(e) => commit(e.currentTarget)}
			{onkeydown}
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
		onValueChange={(next) => {
			if (touching) onchange(next);
		}}
		onpointerdowncapture={() => (touching = true)}
		onkeydowncapture={() => (touching = true)}
		onkeyupcapture={() => (touching = false)}
		thumbLabel={label}
		class="touch:my-4 touch:mb-1"
		data-testid="{testid}-slider"
	/>
</div>
