<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import SidebarNav from '$lib/components/SidebarNav.svelte';
	import PreviewCanvas from '$lib/components/PreviewCanvas.svelte';
	import TimelinePanel from '$lib/components/TimelinePanel.svelte';
	import AppShell from '$lib/components/AppShell.svelte';
	import EmptyMark from '$lib/components/EmptyMark.svelte';
	import { firstCurveTile, focusSoon } from '$lib/components/return-focus';
	import { composition } from '$lib/state/composition';
	import { selection, tryCurve } from '$lib/state/selection.svelte';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale } from '$lib/state/locale.svelte';

	let { children } = $props();

	// Out of the page that a change of language draws again.
	let panelOpen = $state(true);

	/** In Marchio, where the curves are: the first has the focus, and shows in the mark. */
	async function chooseFirstCurve() {
		panelOpen = true;
		await goto(resolve('/editor'));
		await focusSoon(firstCurveTile);
		const first = (document.activeElement as HTMLElement | null)?.dataset.curveTile;
		if (first) tryCurve(first);
	}

	const pathname = $derived(page.url?.pathname ?? '');
	const view = $derived(
		pathname.startsWith(resolve('/animate'))
			? 'animation'
			: pathname.startsWith(resolve('/composition'))
				? 'layout'
				: 'mark'
	);
	// A curve that is tried is a ring to see, though it is not there yet.
	const empty = $derived(
		composition.rings.length === 0 && (view !== 'mark' || selection.triedCurveId === null)
	);

	const sectionName = $derived(
		{ animation: m.nav_animate, layout: m.nav_composition, mark: m.nav_editor }[view]
	);
</script>

{#key currentLocale()}
	<AppShell bind:open={panelOpen}>
		{#snippet panel()}
			<div class="divide-y divide-border">
				<SidebarNav />
				{@render children()}
			</div>
		{/snippet}

		<main class="flex flex-1 items-center justify-center p-4" data-testid="app-canvas">
			<!-- Here and not in the panel, which can be closed. -->
			<h1 class="sr-only">{sectionName()}</h1>
			{#if empty}
				<EmptyMark onchoose={chooseFirstCurve} />
			{/if}
			<!-- Hidden, not removed: the canvas keeps its preview while the mark is empty. Under
			     this height the page scrolls. -->
			<div class="min-h-42 min-w-0 flex-1 self-stretch" hidden={empty}>
				<PreviewCanvas {view} />
			</div>
		</main>
		{#if view === 'animation'}
			<TimelinePanel />
		{/if}
	</AppShell>
{/key}
