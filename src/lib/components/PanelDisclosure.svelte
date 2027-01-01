<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';

	/** The part of a panel with its less used controls, closed until asked. */
	let {
		label,
		of,
		testid,
		open = $bindable(false),
		children
	}: {
		label: string;
		/** What it belongs to, added to its accessible name where several share a label. */
		of?: string;
		testid: string;
		open?: boolean;
		children: Snippet;
	} = $props();
</script>

<Collapsible.Collapsible bind:open>
	<Collapsible.CollapsibleTrigger
		class="-mt-1 flex min-h-6 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground touch:mt-0 touch:min-h-11"
		aria-label={of ? `${label} · ${of}` : undefined}
		data-testid={testid}
	>
		{#if open}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
		{label}
	</Collapsible.CollapsibleTrigger>
	<Collapsible.CollapsibleContent class="flex flex-col gap-3 pt-0.5 touch:pt-0">
		{@render children()}
	</Collapsible.CollapsibleContent>
</Collapsible.Collapsible>
