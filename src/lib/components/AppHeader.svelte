<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SidebarIcon from 'phosphor-svelte/lib/Sidebar';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import RecordingStatus from '$lib/components/RecordingStatus.svelte';
	import LanguageSwitcher from '$lib/components/LanguageSwitcher.svelte';
	import UndoRedoControls from '$lib/components/UndoRedoControls.svelte';
	import { m } from '$lib/paraglide/messages';
	import { takeRingsLinked } from '$lib/state/composition-persistence.svelte';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { showToast } from '$lib/state/toasts.svelte';

	let { panelOpen, ontoggle }: { panelOpen: boolean; ontoggle: () => void } = $props();

	// Longer than the other notices: it explains how curves work now, and appears once.
	const RINGS_LINKED_DURATION_MS = 15_000;

	onMount(() => {
		if (!takeRingsLinked()) return;
		showToast({ message: m.toast_rings_linked(), durationMs: RINGS_LINKED_DURATION_MS });
	});
</script>

<!-- On a phone the content scrolls under it (AppShell). -->
<header
	class="flex items-center gap-2 border-b bg-background p-4 phone:sticky phone:top-0 phone:z-40"
>
	<Button
		variant="ghost"
		size="icon-sm"
		data-testid="panel-toggle"
		aria-label={m.header_panel()}
		title={m.header_panel()}
		aria-expanded={panelOpen}
		aria-controls="app-panel"
		onclick={ontoggle}
	>
		<SidebarIcon />
	</Button>
	<!-- What is left out is locked while a video is recorded. -->
	{#if exportStatus.rendering}
		<RecordingStatus />
	{:else}
		<div class="ml-auto flex items-center gap-3">
			<UndoRedoControls />
			<LanguageSwitcher />
			<a
				href={resolve('/about')}
				class="text-sm text-muted-foreground hover:text-foreground"
				data-testid="header-about-link"
			>
				{m.header_about()}
			</a>
		</div>
	{/if}
</header>
