<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { BezierCurve, PencilSimple, Stack, FilmStrip } from 'phosphor-svelte';

	const tabs = [
		{ href: resolve('/paths'), label: () => m.nav_paths(), testid: 'nav-paths', Icon: BezierCurve },
		{
			href: resolve('/editor'),
			label: () => m.nav_editor(),
			testid: 'nav-editor',
			Icon: PencilSimple
		},
		{
			href: resolve('/composition'),
			label: () => m.nav_composition(),
			testid: 'nav-composition',
			Icon: Stack
		},
		{
			href: resolve('/animate'),
			label: () => m.nav_animate(),
			testid: 'nav-animate',
			Icon: FilmStrip
		}
	];

	const pathname = $derived(page.url?.pathname ?? '');
</script>

<!-- Straight on the panel: whoever holds it draws the hairline under it. -->
<nav class="@container flex px-1" data-testid="workspace-nav">
	<!-- Each tab takes the room of its name. Where the four names do not fit on a line with their
	     icons, the icon goes above. -->
	{#each tabs as tab (tab.href)}
		{@const active = pathname.startsWith(tab.href)}
		<a
			href={tab.href}
			data-testid={tab.testid}
			aria-current={active ? 'page' : undefined}
			class="relative flex flex-auto items-center justify-center gap-1 py-2.5 text-xs whitespace-nowrap text-muted-foreground focus-inside transition-colors hover:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground @max-[26rem]:flex-col @max-[26rem]:gap-0.5 @max-[22rem]:tracking-tight touch:min-h-11"
		>
			{#if active}
				<!-- One name for the line, in whichever tab it is: the change of section slides it. -->
				<span
					aria-hidden="true"
					class="absolute inset-x-1 -bottom-px h-0.5 bg-primary"
					style="view-transition-name: sidebar-nav-line"
				></span>
			{/if}
			<tab.Icon size={12} class="shrink-0" />
			{tab.label()}
		</a>
	{/each}
</nav>
