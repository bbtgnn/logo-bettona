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
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { m } from '$lib/paraglide/messages';

	const active = $derived(activePaletteIndex());
	const activePalette = $derived(composition.fullPalettes[active]);

	const errorId = $props.id();

	// What is being typed, and for which palette; the palette changes only on Enter or when the
	// field is left, so a colour written halfway never recolours the rings. A text with a word
	// that is not a colour stays here, with that word, until it is corrected or left behind.
	let typed = $state<{ palette: number; text: string; wrong: string | null } | null>(null);
	const draft = $derived(typed?.palette === active ? typed : null);
	const shown = $derived(draft?.text ?? activePalette?.colors.join(', ') ?? '');

	function commit() {
		if (!draft) return;
		const { colors, wrong } = parseHexColors(draft.text);
		typed = wrong === null ? null : { ...draft, wrong };
		if (colors.length > 0) updateFullPalette(active, { colors });
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') commit();
		else if (e.key === 'Escape') typed = null;
	}

	/** Goes to another palette: what was typed for this one does not follow, nor waits. */
	function leaveFor(change: () => void) {
		typed = null;
		change();
	}

	function deletePalette(index: number) {
		leaveFor(() => deleteWithUndo(m.toast_palette_deleted(), () => removeFullPalette(index)));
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
			data-testid="palette-row-{i}"
			tabindex="0"
			aria-pressed={active === i}
			onclick={() => leaveFor(() => setActivePalette(i))}
			onkeydown={(e) => {
				// Not when the key is for the bin inside the row.
				if (e.key === 'Enter' && e.target === e.currentTarget) leaveFor(() => setActivePalette(i));
			}}
		>
			<div class="flex flex-1 flex-wrap gap-1">
				{#each palette.colors as color, k (k)}
					<div
						class="h-5 w-5 flex-shrink-0 rounded border border-input"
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
					deletePalette(i);
				}}
				aria-label={m.colors_delete_palette()}
				data-testid="palette-delete-{i}"
			>
				<Trash size={12} />
			</Button>
		</div>
	{/each}

	{#if activePalette}
		<div class="flex flex-col gap-1.5 pt-1">
			<Input
				value={shown}
				oninput={(e) => (typed = { palette: active, text: e.currentTarget.value, wrong: null })}
				onblur={commit}
				{onkeydown}
				placeholder="#000000, #ffffff"
				class="font-mono text-xs"
				data-testid="palette-colors-input"
				aria-invalid={draft?.wrong ? 'true' : undefined}
				aria-describedby={draft?.wrong ? errorId : undefined}
			/>
			{#if draft?.wrong}
				<p
					id={errorId}
					class="text-xs wrap-anywhere text-destructive"
					role="alert"
					data-testid="palette-colors-error"
				>
					{m.colors_invalid({ word: draft.wrong })}
				</p>
			{/if}
			<div class="flex flex-wrap gap-1">
				{#each activePalette.colors as color, k (k)}
					<div
						class="h-5 w-5 rounded border border-input"
						style="background-color: {color}"
						title={color}
						data-testid="palette-swatch"
					></div>
				{/each}
			</div>
		</div>
	{/if}

	<Button
		variant="outline"
		size="sm"
		class="w-full gap-1 text-xs"
		onclick={() => leaveFor(addFullPalette)}
	>
		<Plus size={12} />
		{m.colors_new_palette()}
	</Button>
</div>
