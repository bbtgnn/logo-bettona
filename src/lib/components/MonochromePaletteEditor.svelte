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
	import { judgeColors } from '$lib/actions/judge-colors';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { focusSoon } from './return-focus';
	import { m } from '$lib/paraglide/messages';

	const id = $props.id();
	const active = $derived(activePaletteIndex());

	let list = $state<HTMLElement>();

	function deletePalette(index: number) {
		deleteWithUndo(m.toast_palette_deleted(), () => removeMonochromePalette(index));
		focusSoon(() => list?.querySelector('[aria-pressed="true"]'));
	}
</script>

<div bind:this={list} class="flex flex-col gap-2">
	{#each composition.monochromePalettes as palette, i (i)}
		<!-- The bin is beside the button of its palette, not in it. -->
		<div
			class={[
				'flex items-center rounded border pr-1 transition-colors touch:pr-0',
				active === i ? 'border-foreground bg-muted' : 'border-border hover:border-muted-foreground'
			]}
			data-testid="palette-row-{i}"
		>
			<button
				type="button"
				class="flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded p-1.5 touch:min-h-11"
				aria-pressed={active === i}
				aria-label={m.colors_palette_name({ n: i + 1, count: 3 })}
				onclick={() => setActivePalette(i)}
			>
				<span
					class="h-5 w-5 flex-shrink-0 rounded border border-input"
					style="background-color: {palette.primary}"
					title={m.colors_primary()}
				></span>
				<span
					class="h-5 w-5 flex-shrink-0 rounded border border-input"
					style="background-color: {palette.secondary}"
					title={m.colors_secondary()}
				></span>
				<span
					class="h-5 w-5 flex-shrink-0 rounded border border-input"
					style="background-color: {palette.background}"
					title={m.colors_background()}
				></span>
			</button>
			<Button
				variant="ghost"
				size="icon"
				class="size-6 flex-shrink-0 text-muted-foreground hover:text-destructive"
				disabled={composition.monochromePalettes.length <= 1}
				onclick={() => deletePalette(i)}
				aria-label={m.colors_delete_palette_n({ n: i + 1 })}
				data-testid="palette-delete-{i}"
			>
				<Trash size={12} />
			</Button>
		</div>
	{/each}

	{#if composition.monochromePalettes[active]}
		{@const palette = composition.monochromePalettes[active]}
		<div class="flex flex-col gap-2 pt-1">
			<div {@attach judgeColors} class="flex gap-3">
				<div class="flex flex-col gap-1">
					<Label for="{id}-primary" class="text-xs">{m.colors_primary()}</Label>
					<input
						id="{id}-primary"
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
					<Label for="{id}-secondary" class="text-xs">{m.colors_secondary()}</Label>
					<input
						id="{id}-secondary"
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
					<Label for="{id}-background" class="text-xs">{m.colors_background()}</Label>
					<input
						id="{id}-background"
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
			<p class="text-xs text-muted-foreground">{m.colors_background_hint()}</p>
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
