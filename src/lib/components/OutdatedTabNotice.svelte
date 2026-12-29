<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale } from '$lib/state/locale.svelte';
	import { savedData } from '$lib/state/persisted.svelte';

	let height = $state(0);

	// On the body: panel, content (AppShell) and notices (Toaster) start under the strip.
	$effect(() => {
		if (height === 0) return;
		document.body.style.setProperty('--strip', `${height}px`);
		return () => document.body.style.removeProperty('--strip');
	});
</script>

{#if savedData.outdated}
	{#key currentLocale()}
		<div
			bind:offsetHeight={height}
			role="alert"
			class="sticky top-0 z-40 flex min-h-10 items-center justify-center gap-3 border-b border-border bg-popover px-4 py-1 text-xs text-popover-foreground"
		>
			<span>{m.outdated_tab_message()}</span>
			<Button variant="outline" size="xs" onclick={() => location.reload()}>
				{m.outdated_tab_reload()}
			</Button>
		</div>
	{/key}
{/if}
