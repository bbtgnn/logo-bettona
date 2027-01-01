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

<nav class="@container flex rounded-lg border bg-muted/40 p-0.5" data-testid="workspace-nav">
	<!-- Each tab takes the room of its name. Where the four names do not fit on a line with their
	     icons, the icon goes above. -->
	{#each tabs as tab (tab.href)}
		{@const active = pathname.startsWith(tab.href)}
		<a
			href={tab.href}
			data-testid={tab.testid}
			aria-current={active ? 'page' : undefined}
			class="relative isolate flex flex-auto items-center justify-center gap-1 rounded-md py-1.5 text-xs whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary-foreground @max-[26rem]:flex-col @max-[26rem]:gap-0.5 @max-[22rem]:tracking-tight touch:min-h-11"
		>
			{#if active}
				<!-- One name for the block, in whichever tab it is: the change of section slides it. -->
				<span
					aria-hidden="true"
					class="absolute inset-0 -z-10 rounded-md bg-primary shadow-sm"
					style="view-transition-name: sidebar-nav-pill"
				></span>
			{/if}
			<tab.Icon size={12} class="shrink-0" />
			{tab.label()}
		</a>
	{/each}
</nav>
