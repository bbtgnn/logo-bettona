<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import SidebarNav from '$lib/components/SidebarNav.svelte';
	import PreviewCanvas from '$lib/components/PreviewCanvas.svelte';
	import TimelinePanel from '$lib/components/TimelinePanel.svelte';
	import AppShell from '$lib/components/AppShell.svelte';
	import EmptyMark from '$lib/components/EmptyMark.svelte';
	import { composition } from '$lib/state/composition';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale } from '$lib/state/locale.svelte';

	let { children } = $props();

	// Out of the page that a change of language draws again.
	let panelOpen = $state(true);

	const pathname = $derived(page.url?.pathname ?? '');
	const view = $derived(
		pathname.startsWith(resolve('/animate'))
			? 'animation'
			: pathname.startsWith(resolve('/composition'))
				? 'layout'
				: 'mark'
	);
	const sectionName = $derived(
		{ animation: m.nav_animate, layout: m.nav_composition, mark: m.nav_editor }[view]
	);
</script>

{#key currentLocale()}
	<AppShell bind:open={panelOpen}>
		{#snippet panel()}
			<div class="divide-y divide-border">
				<div class="p-2">
					<SidebarNav />
				</div>
				{@render children()}
			</div>
		{/snippet}

		<main class="flex flex-1 items-center justify-center p-4" data-testid="app-canvas">
			<!-- Here and not in the panel, which can be closed. -->
			<h1 class="sr-only">{sectionName()}</h1>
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
	</AppShell>
{/key}
