<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import { Trash, Plus } from 'phosphor-svelte';
	import {
		composition,
		activePaletteIndex,
		setActivePalette,
		addMonochromePalette,
		updateMonochromePalette,
		removeMonochromePalette
	} from '$lib/state/composition';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { m } from '$lib/paraglide/messages';

	const active = $derived(activePaletteIndex());
</script>

<div class="flex flex-col gap-2">
	{#each composition.monochromePalettes as palette, i (i)}
		<div
			class="flex cursor-pointer items-center gap-2 rounded border p-1.5 transition-colors {active ===
			i
				? 'border-foreground bg-muted'
				: 'border-border hover:border-muted-foreground'}"
			role="button"
			tabindex="0"
			aria-pressed={active === i}
			onclick={() => setActivePalette(i)}
			onkeydown={(e) => {
				// Not when the key is for the bin inside the row.
				if (e.key === 'Enter' && e.target === e.currentTarget) setActivePalette(i);
			}}
		>
			<div class="flex flex-1 gap-1">
				<div
					class="h-5 w-5 flex-shrink-0 rounded border border-input"
					style="background-color: {palette.primary}"
					title={m.colors_primary()}
				></div>
				<div
					class="h-5 w-5 flex-shrink-0 rounded border border-input"
					style="background-color: {palette.secondary}"
					title={m.colors_secondary()}
				></div>
				<div
					class="h-5 w-5 flex-shrink-0 rounded border border-input"
					style="background-color: {palette.background}"
					title={m.colors_background()}
				></div>
			</div>
			<Button
				variant="ghost"
				size="icon"
				class="h-5 w-5 flex-shrink-0 text-muted-foreground hover:text-destructive"
				disabled={composition.monochromePalettes.length <= 1}
				onclick={(e) => {
					e.stopPropagation();
					deleteWithUndo(m.toast_palette_deleted(), () => removeMonochromePalette(i));
				}}
				aria-label={m.colors_delete_palette()}
				data-testid="palette-delete-{i}"
			>
				<Trash size={12} />
			</Button>
		</div>
	{/each}

	{#if composition.monochromePalettes[active]}
		{@const palette = composition.monochromePalettes[active]}
		<div class="flex flex-col gap-2 pt-1">
			<div class="flex gap-3">
				<div class="flex flex-col gap-1">
					<Label class="text-xs">{m.colors_primary()}</Label>
					<input
						type="color"
						value={palette.primary}
						oninput={(e) =>
							updateMonochromePalette(active, {
								primary: (e.target as HTMLInputElement).value
							})}
						class="h-8 w-8 cursor-pointer rounded border border-input bg-transparent p-0.5"
					/>
				</div>
				<div class="flex flex-col gap-1">
					<Label class="text-xs">{m.colors_secondary()}</Label>
					<input
						type="color"
						value={palette.secondary}
						oninput={(e) =>
							updateMonochromePalette(active, {
								secondary: (e.target as HTMLInputElement).value
							})}
						class="h-8 w-8 cursor-pointer rounded border border-input bg-transparent p-0.5"
					/>
				</div>
				<div class="flex flex-col gap-1">
					<Label class="text-xs">{m.colors_background()}</Label>
					<input
						type="color"
						value={palette.background}
						oninput={(e) =>
							updateMonochromePalette(active, {
								background: (e.target as HTMLInputElement).value
							})}
						class="h-8 w-8 cursor-pointer rounded border border-input bg-transparent p-0.5"
					/>
				</div>
			</div>
			<p class="text-[10px] text-muted-foreground">{m.colors_background_hint()}</p>
		</div>
	{/if}

	<Button
		variant="outline"
		size="sm"
		class="w-full gap-1 text-xs"
		onclick={() => addMonochromePalette()}
	>
		<Plus size={12} />
		{m.colors_new_palette()}
	</Button>
</div>
