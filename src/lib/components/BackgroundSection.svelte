<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import HexField from './HexField.svelte';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import {
		background,
		paletteBackground,
		setBackgroundColor,
		setIncludeBackground,
		useBackgroundFromPalette
	} from '$lib/state/background.svelte';

	// Tavolozza palettes carry no background: there is nothing to propose.
	const proposed = $derived(paletteBackground());
	const id = $props.id();
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.composition_background()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-3">
			<label class="flex items-center gap-1.5 text-xs">
				<input
					type="checkbox"
					checked={background.include}
					onchange={(e) => setIncludeBackground((e.target as HTMLInputElement).checked)}
					aria-label={m.preview_include_background()}
				/>
				{m.preview_include_background()}
			</label>
			<p class="-mt-2 text-xs text-muted-foreground">{m.composition_background_hint()}</p>

			<div class="flex flex-wrap items-center gap-2 text-xs">
				<label class="flex items-center gap-2">
					{m.composition_background_color()}
					<input
						type="color"
						aria-label={m.composition_background_color()}
						class="h-7 w-10 rounded border border-input bg-background"
						value={background.color}
						oninput={(e) => setBackgroundColor((e.target as HTMLInputElement).value)}
					/>
				</label>
				<HexField
					value={background.color}
					label="{m.composition_background_color()} · hex"
					onchange={setBackgroundColor}
					testid="background-hex"
				/>
			</div>

			<div class="flex flex-col items-start gap-1.5">
				<Button
					variant="outline"
					size="sm"
					data-testid="background-use-palette"
					disabled={proposed === null}
					aria-describedby={proposed === null ? `${id}-no-palette` : undefined}
					onclick={useBackgroundFromPalette}
				>
					{m.composition_background_use_palette()}
				</Button>
				{#if proposed === null}
					<p id="{id}-no-palette" class="text-xs text-muted-foreground">
						{m.composition_background_no_palette()}
					</p>
				{/if}
			</div>
		</div>
	{/snippet}
</SidebarCollapsible>
