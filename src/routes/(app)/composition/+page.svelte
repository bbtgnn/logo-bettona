<script lang="ts">
	import CanvasSection from '$lib/components/CanvasSection.svelte';
	import LayoutModeSwitch from '$lib/components/LayoutModeSwitch.svelte';
	import KaleidoscopePanel from '$lib/components/KaleidoscopePanel.svelte';
	import BackgroundSection from '$lib/components/BackgroundSection.svelte';
	import ExportSection from '$lib/components/ExportSection.svelte';
	import { layout } from '$lib/state/layout.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

<svelte:head><title>{m.composition_page_title()}</title></svelte:head>

<CanvasSection />

<LayoutModeSwitch />

{#if layout.mode === 'kaleidoscope'}
	<KaleidoscopePanel />
{/if}

<BackgroundSection />

<ExportSection />
