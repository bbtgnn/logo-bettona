<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import * as SidebarUI from '$lib/shadcn/ui/sidebar/index.js';
	import SidebarNav from '$lib/components/SidebarNav.svelte';
	import PreviewCanvas from '$lib/components/PreviewCanvas.svelte';
	import TimelinePanel from '$lib/components/TimelinePanel.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import { currentLocale } from '$lib/state/locale.svelte';

	let { children } = $props();

	const isAnimate = $derived((page.url?.pathname ?? '').startsWith(resolve('/animate')));
</script>

{#key currentLocale()}
	<SidebarUI.SidebarProvider>
		<SidebarUI.Sidebar>
			<SidebarUI.SidebarContent class="divide-y divide-border" data-testid="sidebar-content">
				<div class="p-2">
					<SidebarNav />
				</div>
				{@render children()}
			</SidebarUI.SidebarContent>
		</SidebarUI.Sidebar>

		<SidebarUI.SidebarInset>
			<AppHeader />
			<main class="flex flex-1 items-center justify-center p-8" data-testid="app-canvas">
				<PreviewCanvas animate={isAnimate} />
			</main>
			{#if isAnimate}
				<TimelinePanel />
			{/if}
		</SidebarUI.SidebarInset>
	</SidebarUI.SidebarProvider>
{/key}
