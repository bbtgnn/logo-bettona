<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import SinglePanel from './SinglePanel.svelte';
	import PatternPanel from './PatternPanel.svelte';
	import KaleidoscopePanel from './KaleidoscopePanel.svelte';
	import { layout, setLayoutMode, type LayoutMode } from '$lib/state/layout.svelte';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { m } from '$lib/paraglide/messages';

	const MODES: { mode: LayoutMode; label: () => string }[] = [
		{ mode: 'single', label: m.composition_layout_single },
		{ mode: 'pattern', label: m.composition_layout_pattern },
		{ mode: 'kaleidoscope', label: m.composition_layout_kaleidoscope }
	];

	// A change of mode while a video records would switch who draws the canvas mid-recording.
	const locked = $derived(exportStatus.rendering);
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.composition_layout()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-1.5">
			<span class="text-xs">{m.composition_layout_mode()}</span>
			<div class="flex gap-1" role="group" aria-label={m.composition_layout_mode()}>
				{#each MODES as { mode, label } (mode)}
					<Button
						variant={layout.mode === mode ? 'default' : 'outline'}
						size="sm"
						class="flex-1"
						aria-pressed={layout.mode === mode}
						data-testid="layout-{mode}"
						disabled={locked}
						onclick={() => setLayoutMode(mode)}
					>
						{label()}
					</Button>
				{/each}
			</div>
		</div>

		{#if layout.mode === 'kaleidoscope'}
			<KaleidoscopePanel />
		{:else if layout.mode === 'pattern'}
			<PatternPanel />
		{:else}
			<SinglePanel />
		{/if}
	{/snippet}
</SidebarCollapsible>
