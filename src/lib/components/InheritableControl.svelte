<script lang="ts">
	import { ArrowCounterClockwise } from 'phosphor-svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import SliderField from './SliderField.svelte';
	import { m } from '$lib/paraglide/messages';

	/**
	 * A ring value that follows the mark until the designer changes it: then it is an
	 * exception ("*"), and ↺ brings the mark's value back.
	 */
	let {
		label,
		inherited,
		override,
		min,
		max,
		step,
		onchange,
		onreset,
		testid,
		decimals = 0
	}: {
		label: string;
		/** The mark's value. */
		inherited: number;
		/** The ring's own value; null or absent = inherits. */
		override: number | null | undefined;
		min: number;
		max: number;
		step: number;
		onchange: (value: number) => void;
		onreset: () => void;
		testid: string;
		decimals?: number;
	} = $props();

	const isException = $derived(override != null);
</script>

<SliderField
	{label}
	value={override ?? inherited}
	{min}
	{max}
	{step}
	{decimals}
	{onchange}
	{testid}
>
	{#snippet adornment()}
		<span
			class={['text-xs', isException ? 'font-semibold' : 'text-muted-foreground']}
			title={isException ? m.mark_exception() : undefined}
			data-testid="{testid}-state">{isException ? '*' : m.mark_inherits()}</span
		>
		{#if isException}
			<Button
				variant="ghost"
				size="icon"
				class="h-6 w-6"
				aria-label={m.mark_reset()}
				title={m.mark_reset()}
				onclick={onreset}
				data-testid="{testid}-reset"
			>
				<ArrowCounterClockwise size={12} />
			</Button>
		{/if}
	{/snippet}
</SliderField>
