<script lang="ts">
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { longHex, parseHex } from '$lib/color/apply';
	import { m } from '$lib/paraglide/messages';

	/**
	 * A colour to type or paste. It goes in a row that wraps (`flex flex-wrap`): what is wrong
	 * with a text takes a line of its own under it.
	 */
	let {
		value,
		label,
		onchange,
		testid
	}: {
		/** `#rgb` or `#rrggbb`. */
		value: string;
		label: string;
		/** Called with `#rrggbb`, in lower case. */
		onchange: (color: string) => void;
		testid: string;
	} = $props();

	const id = $props.id();

	// What is being typed, kept apart from the colour until it is committed.
	let draft = $state<string | null>(null);
	const color = $derived(longHex(value).toLowerCase());
	const shown = $derived(draft ?? color.toUpperCase());
	/** The last text that was not a colour, and the colour it left as it was. */
	let refused = $state.raw<{ text: string; color: string } | null>(null);
	const wrong = $derived(refused?.color === color ? refused.text : null);

	function commit() {
		if (draft === null) return;
		const text = draft.trim();
		draft = null;
		if (text === '') return;
		const next = parseHex(text);
		if (next === null) {
			refused = { text: text.length > 20 ? `${text.slice(0, 20)}…` : text, color };
		} else if (next !== color) onchange(next);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') commit();
		else if (e.key === 'Escape') draft = null;
	}
</script>

<Input
	type="text"
	value={shown}
	oninput={(e) => {
		draft = e.currentTarget.value;
		refused = null;
	}}
	onblur={commit}
	{onkeydown}
	autocomplete="off"
	spellcheck={false}
	aria-label={label}
	aria-invalid={wrong !== null || undefined}
	aria-describedby={wrong !== null ? `${id}-invalid` : undefined}
	class="h-7 w-[calc(7ch+1.25rem+2px)] font-mono text-xs"
	data-testid={testid}
/>
{#if wrong !== null}
	<p
		id="{id}-invalid"
		role="alert"
		class="order-last basis-full text-xs wrap-break-word text-destructive"
		data-testid="{testid}-invalid"
	>
		{m.colors_invalid({ word: wrong })}
	</p>
{/if}
