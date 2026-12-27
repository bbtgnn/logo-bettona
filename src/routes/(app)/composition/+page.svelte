<script lang="ts">
	import CanvasSection from '$lib/components/CanvasSection.svelte';
	import LayoutModeSwitch from '$lib/components/LayoutModeSwitch.svelte';
	import BackgroundSection from '$lib/components/BackgroundSection.svelte';
	import ExportSection from '$lib/components/ExportSection.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

<svelte:head><title>{m.composition_page_title()}</title></svelte:head>

<CanvasSection />

<LayoutModeSwitch />

<BackgroundSection />

<ExportSection />
