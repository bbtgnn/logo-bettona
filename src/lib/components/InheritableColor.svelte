<script lang="ts">
	import { LinkSimple } from 'phosphor-svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import { judgeColors } from '$lib/actions/judge-colors';
	import { longHex } from '$lib/color/apply';
	import HexField from './HexField.svelte';
	import { focusSoon } from './return-focus';
	import { m } from '$lib/paraglide/messages';

	/**
	 * A ring colour that follows the scheme until the designer picks one: then it is an
	 * exception ("*"), and the link brings the scheme's colour back.
	 */
	let {
		label,
		inherited,
		override,
		onchange,
		onreset,
		testid
	}: {
		label: string;
		/** The colour the scheme gives the ring. */
		inherited: string;
		/** The ring's own colour; null or absent = follows the scheme. */
		override: string | null | undefined;
		onchange: (color: string) => void;
		onreset: () => void;
		testid: string;
	} = $props();

	const isException = $derived(override != null);
	const shown = $derived(override ?? inherited);

	let field = $state<HTMLInputElement>();

	// The link goes away with the exception.
	function reset() {
		onreset();
		focusSoon(() => field);
	}
</script>

<div class="flex flex-col gap-1">
	<Label for="{testid}-input" class="text-xs">{label}</Label>
	<div {@attach judgeColors} class="flex flex-wrap items-center gap-2">
		<input
			bind:this={field}
			id="{testid}-input"
			type="color"
			value={longHex(shown)}
			oninput={(e) => onchange(e.currentTarget.value)}
			class="h-8 w-8 cursor-pointer rounded border border-input bg-transparent p-0.5"
			data-testid="{testid}-input"
		/>
		<HexField value={shown} label="{label} · hex" {onchange} testid="{testid}-hex" />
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
				aria-label={m.colors_reset()}
				title={m.colors_reset()}
				onclick={reset}
				data-testid="{testid}-reset"
			>
				<LinkSimple size={12} />
			</Button>
		{/if}
	</div>
</div>
