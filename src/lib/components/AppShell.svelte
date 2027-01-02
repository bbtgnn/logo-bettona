<script lang="ts">
	import type { Snippet } from 'svelte';
	import AppHeader from './AppHeader.svelte';
	import { m } from '$lib/paraglide/messages';

	/**
	 * A section on every screen: the header, what it works on, and its panel. The panel is beside
	 * the content or, on a phone, below it; only CSS decides. Closed, it stays in the
	 * page: what is open, chosen or scrolled in it is there again when it comes back.
	 */
	let {
		open = $bindable(true),
		panel,
		children
	}: { open?: boolean; panel: Snippet; children: Snippet } = $props();

	let aside = $state<HTMLElement>();
	let content = $state<HTMLElement>();

	const toggle = () => (open = !open);

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'b' || !(event.metaKey || event.ctrlKey)) return;
		event.preventDefault();
		toggle();
	}

	// Before the panel becomes inert, which would drop the focus on the page's body.
	$effect.pre(() => {
		if (open || !aside?.contains(document.activeElement)) return;
		content?.querySelector<HTMLElement>('[aria-controls="app-panel"]')?.focus();
	});
</script>

<svelte:window {onkeydown} />

<!-- `--strip` is the height of the notice at the top of the page, when there is one
     (OutdatedTabNotice). -->
<div class="flex min-h-[calc(100svh-var(--strip,0px))] w-full">
	<!-- Positioned, unlike what scrolls in it: the points editor of a ring covers it whole. -->
	<aside
		bind:this={aside}
		id="app-panel"
		data-testid="app-panel"
		aria-label={m.header_panel()}
		inert={!open}
		class={[
			'fixed top-[var(--strip,0px)] left-0 z-10 flex h-[calc(100svh-var(--strip,0px))] w-(--panel-width) flex-col border-e bg-sidebar text-sidebar-foreground transition-[translate] duration-200 ease-linear phone:top-auto phone:bottom-0 phone:h-[55svh] phone:w-full phone:border-e-0 phone:border-t',
			!open && '-translate-x-full phone:translate-x-0 phone:translate-y-full'
		]}
	>
		<!-- `scroll-p` is the room of the line around what has the focus: scrolled into sight, it
		     is not cut at the edge, nor is it under the foot of the panel (PanelFoot). -->
		<div
			class="no-scrollbar flex min-h-0 flex-1 scroll-p-1 scroll-pb-[calc(var(--panel-foot,0px)+0.25rem)] flex-col overflow-auto"
			data-panel-scroller
			data-testid="sidebar-content"
		>
			{@render panel()}
		</div>
	</aside>
	<!-- The room of the panel, which is fixed so as not to scroll away with the page. It slides away
	     with the panel; a panel of another width, as with the points editor, has its room at once. -->
	<div
		class={[
			'w-(--panel-width) shrink-0 transition-[margin] duration-200 ease-linear phone:hidden',
			!open && '-ms-(--panel-width)'
		]}
	></div>

	<!-- As high as the window; what does not fit scrolls the page or, on a phone, scrolls between
	     the header and the panel. -->
	<div
		bind:this={content}
		data-testid="app-content"
		class={[
			'relative isolate flex h-[calc(100svh-var(--strip,0px))] min-w-0 flex-1 flex-col',
			open && 'phone:h-[calc(45svh-var(--strip,0px))]'
		]}
	>
		<AppHeader panelOpen={open} ontoggle={toggle} />
		<div
			data-testid="app-scroller"
			class="contents phone:relative phone:flex phone:min-h-0 phone:flex-1 phone:scroll-p-1 phone:flex-col phone:overflow-y-auto"
		>
			{@render children()}
		</div>
	</div>
</div>
