<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { Slider } from '$lib/shadcn/ui/slider/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { formatNumber } from '$lib/state/locale.svelte';
	import { showToast } from '$lib/state/toasts.svelte';
	import { m } from '$lib/paraglide/messages';

	/**
	 * A value set with a slider or typed. The field takes values the slider does not reach,
	 * and reports what was typed on Enter or on leaving it, and an arrow at once; the setter it
	 * reports to keeps the value within its own limits, and a notice says when it did.
	 */
	let {
		label,
		value,
		min,
		max,
		step,
		onchange,
		testid,
		unit,
		name = label,
		describedby,
		before,
		adornment,
		after
	}: {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		onchange: (value: number) => void;
		testid: string;
		/** What the value is counted in, written inside the field. */
		unit?: '%' | '°';
		/** The accessible name, when the label is shorter: whose value it is is told around it. */
		name?: string;
		/** The id of what explains the value, for a screen reader. */
		describedby?: string;
		/** Before the label, e.g. the stopwatch. */
		before?: Snippet;
		/** Shown after the label, e.g. whether the value is inherited. */
		adornment?: Snippet;
		/** Under the slider. */
		after?: Snippet;
	} = $props();

	const id = $props.id();

	// What the designer is typing, kept apart from the value until it is committed.
	let draft = $state<string | null>(null);
	// Whom it is typed for: the field can pass to another value before it is left.
	let report: ((value: number) => void) | null = null;
	// Float noise from steps (0.30000000000000004) is dropped; the stored value is not rounded.
	const shown = $derived(draft ?? String(Number(value.toPrecision(12))));

	const withUnit = (number: string) => (unit === '%' ? `${number} %` : number + (unit ?? ''));

	/** How far what was kept is from what was asked: a full turn is no distance. */
	function distance(asked: number, kept: number): number {
		const gap = Math.abs(asked - kept);
		return unit === '°' ? Math.min(gap % 360, 360 - (gap % 360)) : gap;
	}

	async function commit(field: HTMLInputElement, typed = true) {
		if (draft === null) return;
		const next = draft.trim() === '' ? Number.NaN : Number(draft);
		draft = null;
		const isReported = Number.isFinite(next);
		// The field may be of another value by now, whose own says nothing of this one.
		const isMine = report === onchange;
		if (isReported) report?.(next);
		// When the value is kept as it was, nothing changes for Svelte, and the field would go
		// on showing what was asked for.
		await tick();
		if (draft === null && field.value !== shown) field.value = shown;
		// Less than a step away it is rounding, and an arrow at the end of the range needs no words.
		if (typed && isReported && isMine && distance(next, value) > step * (1 - 1e-6)) {
			const [asked, kept] = [next, value].map((n) => withUnit(formatNumber(n)));
			showToast({ message: m.toast_value_kept({ label: name, asked, kept }) });
		}
	}

	/** Typing, and taking it back, say how they change the text; the arrows of the field do not. */
	const isTyping = (e: Event) => /^(insert|delete|history)/.test((e as InputEvent).inputType ?? '');

	function oninput(e: Event & { currentTarget: HTMLInputElement }) {
		if (draft === null) report = onchange;
		draft = e.currentTarget.value;
		if (!isTyping(e)) commit(e.currentTarget, false);
	}

	function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (e.key === 'Enter') commit(e.currentTarget);
		else if (e.key === 'Escape') draft = null;
	}

	// In a closed part the slider has no width to keep its handle within, and would not measure
	// it again when the part opens: the change of positioning makes it.
	let width = $state(0);

	// The slider snaps a value off its step and reports it without being touched: only
	// what the designer does with it (pointer or keys) is reported.
	let touching = false;
</script>

<svelte:window onpointerup={() => (touching = false)} />

<!-- What is before the label is right over a handle at the lowest value: a little more room keeps
     their targets apart. -->
<div
	class={['flex flex-col touch:gap-0', before ? 'gap-2.5' : 'gap-1.5']}
	data-slider-field
	bind:clientWidth={width}
>
	<div class="flex items-center gap-2">
		{@render before?.()}
		<label for={id} class="min-w-0 flex-1 truncate text-xs">{label}</label>
		{@render adornment?.()}
		<div class="relative">
			<Input
				{id}
				type="number"
				{step}
				value={shown}
				{oninput}
				onblur={(e) => commit(e.currentTarget)}
				onchange={(e) => commit(e.currentTarget)}
				{onkeydown}
				aria-label={name === label ? undefined : name}
				aria-describedby={[unit && `${id}-unit`, describedby].filter(Boolean).join(' ') ||
					undefined}
				class={['h-7 w-20 text-xs', unit && 'pr-6']}
				data-testid="{testid}-input"
			/>
			{#if unit}
				<span
					id="{id}-unit"
					class="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground"
					>{unit}</span
				>
			{/if}
		</div>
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
		thumbPositioning={width === 0 ? 'exact' : 'contain'}
		thumbLabel={name}
		thumbDescribedby={describedby}
		thumbValueText={unit && withUnit(formatNumber(value))}
		class={['touch:mb-1', before ? 'touch:mt-5' : 'touch:mt-4']}
		data-testid="{testid}-slider"
	/>
	{@render after?.()}
</div>
