<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import * as SidebarUI from '$lib/shadcn/ui/sidebar/index.js';
	import SidebarNav from '$lib/components/SidebarNav.svelte';
	import PreviewCanvas from '$lib/components/PreviewCanvas.svelte';
	import TimelinePanel from '$lib/components/TimelinePanel.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import EmptyMark from '$lib/components/EmptyMark.svelte';
	import { composition } from '$lib/state/composition';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale } from '$lib/state/locale.svelte';

	let { children } = $props();

	const pathname = $derived(page.url?.pathname ?? '');
	const view = $derived(
		pathname.startsWith(resolve('/animate'))
			? 'animation'
			: pathname.startsWith(resolve('/composition'))
				? 'layout'
				: 'mark'
	);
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

		<!-- As high as the window: the preview takes the room that header and timeline leave. -->
		<SidebarUI.SidebarInset class="h-svh min-w-0">
			<AppHeader />
			<main class="flex flex-1 items-center justify-center p-4" data-testid="app-canvas">
				{#if composition.rings.length === 0}
					<EmptyMark
						firstDoor={{
							label: m.empty_mark_choose_curve(),
							detail: m.empty_mark_choose_detail(),
							testid: 'empty-mark-choose-curve',
							onclick: () => goto(resolve('/paths'))
						}}
					/>
				{/if}
				<!-- Hidden, not removed: the canvas keeps its preview while the mark is empty. Under
				     this height the page scrolls. -->
				<div class="min-h-42 min-w-0 flex-1 self-stretch" hidden={composition.rings.length === 0}>
					<PreviewCanvas {view} />
				</div>
			</main>
			{#if view === 'animation'}
				<TimelinePanel />
			{/if}
		</SidebarUI.SidebarInset>
	</SidebarUI.SidebarProvider>
{/key}
