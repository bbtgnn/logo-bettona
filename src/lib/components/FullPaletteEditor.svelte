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
	import { focusSoon } from './return-focus';
	import { m } from '$lib/paraglide/messages';

	const active = $derived(activePaletteIndex());
	const activePalette = $derived(composition.fullPalettes[active]);
	const saved = $derived(activePalette?.colors.join(', ') ?? '');

	const errorId = $props.id();

	// What is being typed; the palette changes only on Enter or when the field is left, so a
	// colour written halfway never recolours the rings. A text with a word that is not a colour
	// stays here, with that word, until it is corrected. It is lost when the palette in the
	// field is another one, or has other colours: by choice, by deletion, by Undo.
	let draft = $derived.by<{ text: string; wrong: string | null } | null>(() => {
		void [active, saved];
		return null;
	});
	const shown = $derived(draft?.text ?? saved);

	function commit() {
		if (!draft) return;
		const { colors, wrong } = parseHexColors(draft.text);
		draft = wrong === null ? null : { ...draft, wrong };
		if (colors.length > 0) updateFullPalette(active, { colors });
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') commit();
		else if (e.key === 'Escape') draft = null;
	}

	let list = $state<HTMLElement>();

	function deletePalette(index: number) {
		deleteWithUndo(m.toast_palette_deleted(), () => removeFullPalette(index));
		focusSoon(() => list?.querySelector('[aria-pressed="true"]'));
	}

	/** The message keeps to two lines, whatever was pasted. */
	const shortened = (word: string) => (word.length > 20 ? `${word.slice(0, 20)}…` : word);
</script>

<div bind:this={list} class="flex flex-col gap-2">
	{#each composition.fullPalettes as palette, i (i)}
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
				class="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-1 rounded p-1.5 touch:min-h-11"
				aria-pressed={active === i}
				aria-label={m.colors_palette_name({ n: i + 1, count: palette.colors.length })}
				onclick={() => setActivePalette(i)}
			>
				{#each palette.colors as color, k (k)}
					<span
						class="h-5 w-5 flex-shrink-0 rounded border border-input"
						style="background-color: {color}"
					></span>
				{/each}
			</button>
			<Button
				variant="ghost"
				size="icon"
				class="size-6 flex-shrink-0 text-muted-foreground hover:text-destructive"
				disabled={composition.fullPalettes.length <= 1}
				onclick={() => deletePalette(i)}
				aria-label={m.colors_delete_palette_n({ n: i + 1 })}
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
				oninput={(e) => (draft = { text: e.currentTarget.value, wrong: null })}
				onblur={commit}
				{onkeydown}
				placeholder="#000000, #ffffff"
				aria-label={m.colors_field()}
				class="font-mono text-xs"
				data-testid="palette-colors-input"
				aria-invalid={draft?.wrong ? 'true' : undefined}
				aria-describedby={draft?.wrong ? errorId : undefined}
			/>
			<!-- The message takes the place of the swatches, in the same room: leaving the field
			     shows it, and the button being pressed below must not move away. -->
			<div class="grid min-h-8 *:[grid-area:1/1]">
				<div class={['flex flex-wrap content-start gap-1', draft?.wrong && 'invisible']}>
					{#each activePalette.colors as color, k (k)}
						<div
							class="h-5 w-5 rounded border border-input"
							style="background-color: {color}"
							title={color}
							data-testid="palette-swatch"
						></div>
					{/each}
				</div>
				{#if draft?.wrong}
					<p
						id={errorId}
						class="text-xs wrap-anywhere text-destructive"
						role="alert"
						data-testid="palette-colors-error"
					>
						{m.colors_invalid({ word: shortened(draft.wrong) })}
					</p>
				{/if}
			</div>
		</div>
	{/if}

	<Button variant="outline" size="sm" class="w-full gap-1 text-xs" onclick={() => addFullPalette()}>
		<Plus size={12} />
		{m.colors_new_palette()}
	</Button>
</div>
