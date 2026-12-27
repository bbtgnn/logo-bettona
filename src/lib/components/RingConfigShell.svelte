<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import { m } from '$lib/paraglide/messages';
	import { untrack, type Snippet } from 'svelte';

	let {
		title,
		badge = false,
		testid,
		startOpen = false,
		content
	}: {
		title: string;
		badge?: boolean;
		testid?: string;
		/** Open when it appears; then it is opened and closed by hand. */
		startOpen?: boolean;
		content: Snippet;
	} = $props();

	let open = $state(untrack(() => startOpen));
</script>

<div class="rounded border bg-background" data-testid={testid}>
	<Collapsible.Collapsible bind:open>
		<div class="flex items-center gap-1 px-2 py-1.5">
			<Collapsible.CollapsibleTrigger
				class="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium hover:text-foreground"
			>
				{#if open}
					<CaretDown size={14} class="shrink-0" />
				{:else}
					<CaretRight size={14} class="shrink-0" />
				{/if}
				<span class="min-w-0 truncate" {title}>{title}</span>
				{#if badge}
					<span
						class="ml-1 shrink-0 rounded bg-muted px-1 py-0.5 text-[10px] font-normal text-muted-foreground"
						>{m.mark_exception()}</span
					>
				{/if}
			</Collapsible.CollapsibleTrigger>
		</div>

		<Collapsible.CollapsibleContent class="space-y-3 px-3 pb-3">
			{@render content()}
		</Collapsible.CollapsibleContent>
	</Collapsible.Collapsible>
</div>
