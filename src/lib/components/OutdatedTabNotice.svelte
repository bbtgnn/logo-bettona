<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale } from '$lib/state/locale.svelte';
	import { savedData } from '$lib/state/persisted.svelte';
</script>

{#if savedData.outdated}
	{#key currentLocale()}
		<div
			role="alert"
			class="outdated-tab sticky top-0 z-40 flex min-h-10 items-center justify-center gap-3 border-b border-border bg-popover px-4 py-1 text-xs text-popover-foreground"
		>
			<span>{m.outdated_tab_message()}</span>
			<Button variant="outline" size="xs" onclick={() => location.reload()}>
				{m.outdated_tab_reload()}
			</Button>
		</div>
	{/key}
{/if}

<style>
	/* The sidebar is fixed to the top of the window: it starts under the strip (min-h-10). */
	:global(body:has(.outdated-tab) [data-slot='sidebar-container']) {
		top: 2.5rem;
		height: calc(100svh - 2.5rem);
	}
</style>
