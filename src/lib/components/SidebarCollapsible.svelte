<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import type { Snippet } from 'svelte';

	type Props = {
		open?: boolean;
		contentTestid?: string;
		trigger: Snippet<[{ open: boolean }]>;
		content: Snippet<[{ open: boolean }]>;
	};

	let { open = $bindable(true), contentTestid, trigger, content }: Props = $props();
</script>

<Collapsible.Collapsible bind:open>
	<h2>
		<Collapsible.CollapsibleTrigger
			class="flex w-full flex-1 items-center gap-1 px-2 py-4 text-left text-sm font-medium focus-inside hover:bg-sidebar-accent hover:text-foreground"
		>
			{#if open}
				<CaretDown size={14} />
			{:else}
				<CaretRight size={14} />
			{/if}
			{@render trigger?.({ open })}
		</Collapsible.CollapsibleTrigger>
	</h2>

	<Collapsible.CollapsibleContent class="flex flex-col gap-3 px-3 pb-3" data-testid={contentTestid}>
		{@render content?.({ open })}
	</Collapsible.CollapsibleContent>
</Collapsible.Collapsible>
