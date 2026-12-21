<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { Trash, Plus } from 'phosphor-svelte';
	import {
		composition,
		activePaletteIndex,
		setActivePalette,
		addFullPalette,
		updateFullPalette,
		removeFullPalette
	} from '$lib/state/composition';
	import { parseHexColors } from '$lib/color/apply';
	import { m } from '$lib/paraglide/messages';

	const active = $derived(activePaletteIndex());
	const activePalette = $derived(composition.fullPalettes[active]);

	// What is being typed; the palette changes only on Enter or when the field is left,
	// so a colour written halfway never recolours the rings.
	let draft = $state<string | null>(null);
	const shown = $derived(draft ?? activePalette?.colors.join(', ') ?? '');

	function commit() {
		if (draft === null) return;
		const colors = parseHexColors(draft);
		draft = null;
		updateFullPalette(active, { colors });
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') commit();
		else if (e.key === 'Escape') draft = null;
	}
</script>

<div class="flex flex-col gap-2">
	{#each composition.fullPalettes as palette, i (i)}
		<div
			class="flex cursor-pointer items-center gap-2 rounded border p-1.5 transition-colors {active ===
			i
				? 'border-foreground bg-muted'
				: 'border-border hover:border-muted-foreground'}"
			role="button"
			tabindex="0"
			aria-pressed={active === i}
			onclick={() => setActivePalette(i)}
			onkeydown={(e) => e.key === 'Enter' && setActivePalette(i)}
		>
			<div class="flex flex-1 flex-wrap gap-1">
				{#each palette.colors as color, k (k)}
					<div
						class="h-5 w-5 flex-shrink-0 rounded-sm border border-border"
						style="background-color: {color}"
					></div>
				{/each}
			</div>
			<Button
				variant="ghost"
				size="icon"
				class="h-5 w-5 flex-shrink-0 text-muted-foreground hover:text-destructive"
				disabled={composition.fullPalettes.length <= 1}
				onclick={(e) => {
					e.stopPropagation();
					removeFullPalette(i);
				}}
				aria-label={m.colors_delete_palette()}
			>
				<Trash size={12} />
			</Button>
		</div>
	{/each}

	{#if activePalette}
		<div class="flex flex-col gap-1.5 pt-1">
			<Input
				value={shown}
				oninput={(e) => (draft = e.currentTarget.value)}
				onblur={commit}
				{onkeydown}
				placeholder="#000000, #ffffff"
				class="font-mono text-xs"
				data-testid="palette-colors-input"
			/>
			<div class="flex flex-wrap gap-1">
				{#each activePalette.colors as color, k (k)}
					<div
						class="h-5 w-5 rounded-sm border border-border"
						style="background-color: {color}"
						title={color}
						data-testid="palette-swatch"
					></div>
				{/each}
			</div>
		</div>
	{/if}

	<Button variant="outline" size="sm" class="w-full gap-1 text-xs" onclick={() => addFullPalette()}>
		<Plus size={12} />
		{m.colors_new_palette()}
	</Button>
</div>
