<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import * as SidebarUI from '$lib/shadcn/ui/sidebar/index.js';
	import LanguageSwitcher from '$lib/components/LanguageSwitcher.svelte';
	import UndoRedoControls from '$lib/components/UndoRedoControls.svelte';
	import { m } from '$lib/paraglide/messages';
	import { takeRingsLinked } from '$lib/state/composition-persistence.svelte';
	import { showToast } from '$lib/state/toasts.svelte';

	// Longer than the other notices: it explains how curves work now, and appears once.
	const RINGS_LINKED_DURATION_MS = 15_000;

	onMount(() => {
		if (!takeRingsLinked()) return;
		showToast({ message: m.toast_rings_linked(), durationMs: RINGS_LINKED_DURATION_MS });
	});
</script>

<header class="flex items-center gap-2 border-b p-4">
	<SidebarUI.SidebarTrigger />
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
</header>
