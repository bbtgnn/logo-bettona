<script lang="ts">
	import { ArrowsClockwise, Shuffle } from 'phosphor-svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { colorMode, reapplyScheme, setColorMode } from '$lib/state/composition';
	import type { ColorMode } from '$lib/types';
	import MonochromePaletteEditor from './MonochromePaletteEditor.svelte';
	import FullPaletteEditor from './FullPaletteEditor.svelte';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import { m } from '$lib/paraglide/messages';

	const modes: ColorMode[] = ['monochrome', 'palette'];

	function modeLabel(mode: ColorMode): string {
		return mode === 'monochrome' ? m.editor_color_monochrome() : m.editor_color_palette();
	}
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.editor_colors()}
	{/snippet}

	{#snippet content()}
		<div class="flex items-center gap-2">
			<span class="text-xs text-muted-foreground">{m.colors_scheme()}</span>
			<div class="flex flex-1 rounded-md border border-input text-xs">
				{#each modes as mode (mode)}
					<button
						class="flex-1 py-1 transition-colors first:rounded-l-[3px] last:rounded-r-[3px] touch:min-h-11 {colorMode.mode ===
						mode
							? 'bg-foreground text-background'
							: 'hover:bg-muted'}"
						aria-pressed={colorMode.mode === mode}
						onclick={() => setColorMode(mode)}
						data-testid="colors-mode-{mode}"
					>
						{modeLabel(mode)}
					</button>
				{/each}
			</div>
		</div>

		{#if colorMode.mode === 'monochrome'}
			<MonochromePaletteEditor />
			<Button
				variant="outline"
				size="sm"
				class="w-full gap-1 text-xs"
				onclick={reapplyScheme}
				data-testid="colors-reapply"
			>
				<ArrowsClockwise size={12} />
				{m.colors_reapply()}
			</Button>
		{:else}
			<FullPaletteEditor />
			<Button
				variant="outline"
				size="sm"
				class="w-full gap-1 text-xs"
				onclick={reapplyScheme}
				data-testid="colors-reshuffle"
			>
				<Shuffle size={12} />
				{m.colors_reshuffle()}
			</Button>
		{/if}
	{/snippet}
</SidebarCollapsible>
