<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import { ASPECT_RATIOS } from '$lib/geometry/aspect-ratio';
	import { PRINT_FORMATS, type Orientation, type PrintFormatId } from '$lib/geometry/print-format';
	import { SCREEN_FORMATS, type ScreenFormatId } from '$lib/geometry/screen-format';
	import {
		DPI_PRESETS,
		setDestination,
		setDpi,
		setFreeRatio,
		setOrientation,
		setPrintFormat,
		setScreenFormat,
		tela,
		telaMmLabel,
		telaPixelSize,
		type Destination,
		type Dpi
	} from '$lib/state/tela.svelte';
	import type { AspectRatio } from '$lib/types';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { m } from '$lib/paraglide/messages';
	import SidebarCollapsible from './SidebarCollapsible.svelte';

	const FORMAT_NAMES: Record<ScreenFormatId, () => string> = {
		'post-portrait': m.tela_format_post_portrait,
		'post-square': m.tela_format_post_square,
		story: m.tela_format_story,
		landscape: m.tela_format_landscape
	};

	const DESTINATIONS: { id: Destination; label: () => string }[] = [
		{ id: 'screen', label: m.tela_destination_screen },
		{ id: 'print', label: m.tela_destination_print }
	];

	const ORIENTATIONS: { id: Orientation; label: () => string }[] = [
		{ id: 'portrait', label: m.composition_orientation_portrait },
		{ id: 'landscape', label: m.composition_orientation_landscape }
	];

	// Open at mount when the tela already is in free proportions; then the person decides.
	let freeOpen = $state(tela.screenFormat === 'free');

	const png = $derived(telaPixelSize());
	const mm = $derived(telaMmLabel());
	const locked = $derived(exportStatus.rendering);
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.editor_canvas()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-3">
			<div class="flex flex-col gap-1">
				<span class="text-xs">{m.tela_destination()}</span>
				<div class="flex gap-1" role="group" aria-label={m.tela_destination()}>
					{#each DESTINATIONS as d (d.id)}
						<Button
							variant={tela.destination === d.id ? 'default' : 'outline'}
							size="sm"
							class="flex-1"
							aria-pressed={tela.destination === d.id}
							data-testid="tela-destination-{d.id}"
							disabled={locked}
							onclick={() => setDestination(d.id)}
						>
							{d.label()}
						</Button>
					{/each}
				</div>
			</div>

			{#if tela.destination === 'screen'}
				<div class="flex flex-col gap-1">
					<Label for="tela-screen-format" class="text-xs">{m.tela_format()}</Label>
					<select
						id="tela-screen-format"
						class="h-9 w-full rounded-md border border-input bg-background py-1 text-xs disabled:opacity-50"
						value={tela.screenFormat}
						disabled={locked}
						onchange={(e) =>
							setScreenFormat((e.target as HTMLSelectElement).value as ScreenFormatId)}
					>
						{#each SCREEN_FORMATS as f (f.id)}
							<option value={f.id}>{f.width}×{f.height} · {FORMAT_NAMES[f.id]()}</option>
						{/each}
						{#if tela.screenFormat === 'free'}
							<option value="free" disabled>{m.tela_free()} · {tela.freeRatio}</option>
						{/if}
					</select>
				</div>

				<Collapsible.Collapsible bind:open={freeOpen}>
					<Collapsible.CollapsibleTrigger
						class="-mt-1 flex min-h-6 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50 touch:mt-0 touch:min-h-11"
						data-testid="tela-free-toggle"
						disabled={locked}
					>
						{#if freeOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
						{m.tela_free()}
					</Collapsible.CollapsibleTrigger>
					<Collapsible.CollapsibleContent class="flex flex-col gap-1 pt-0.5 touch:pt-0">
						<Label for="tela-free-ratio" class="text-xs">{m.tela_free_ratio()}</Label>
						<select
							id="tela-free-ratio"
							class="h-9 w-full rounded-md border border-input bg-background py-1 text-xs disabled:opacity-50"
							value={tela.screenFormat === 'free' ? tela.freeRatio : ''}
							disabled={locked}
							onchange={(e) => setFreeRatio((e.target as HTMLSelectElement).value as AspectRatio)}
						>
							{#if tela.screenFormat !== 'free'}
								<option value="" disabled>—</option>
							{/if}
							{#each ASPECT_RATIOS as ratio (ratio)}
								<option value={ratio}>{ratio}</option>
							{/each}
						</select>
					</Collapsible.CollapsibleContent>
				</Collapsible.Collapsible>

				<p class="text-xs text-muted-foreground">{m.tela_png_size(png)}</p>
			{:else}
				<div class="flex flex-col gap-1">
					<Label for="tela-print-format" class="text-xs">{m.tela_format()}</Label>
					<select
						id="tela-print-format"
						class="h-9 w-full rounded-md border border-input bg-background py-1 text-xs disabled:opacity-50"
						value={tela.printFormat}
						disabled={locked}
						onchange={(e) => setPrintFormat((e.target as HTMLSelectElement).value as PrintFormatId)}
					>
						{#each PRINT_FORMATS as f (f.id)}
							<option value={f.id}>{f.label}</option>
						{/each}
					</select>
				</div>

				<div class="flex flex-col gap-1">
					<span class="text-xs">{m.composition_orientation()}</span>
					<div class="flex gap-1" role="group" aria-label={m.composition_orientation()}>
						{#each ORIENTATIONS as o (o.id)}
							<Button
								variant={tela.orientation === o.id ? 'default' : 'outline'}
								size="sm"
								class="flex-1"
								aria-pressed={tela.orientation === o.id}
								data-testid="tela-orientation-{o.id}"
								disabled={locked}
								onclick={() => setOrientation(o.id)}
							>
								{o.label()}
							</Button>
						{/each}
					</div>
				</div>

				<div class="flex flex-col gap-1">
					<Label for="tela-dpi" class="text-xs">{m.tela_resolution()}</Label>
					<div class="flex items-center gap-2">
						<select
							id="tela-dpi"
							class="h-9 rounded-md border border-input bg-background py-1 text-xs disabled:opacity-50"
							value={tela.dpi}
							disabled={locked}
							onchange={(e) => setDpi(Number((e.target as HTMLSelectElement).value) as Dpi)}
						>
							{#each DPI_PRESETS as dpi (dpi)}
								<option value={dpi}>{dpi} DPI</option>
							{/each}
						</select>
						<span class="text-xs text-muted-foreground">{m.tela_print_px(png)}</span>
					</div>
				</div>

				<p class="text-xs text-muted-foreground">{m.tela_svg_mm(mm)}</p>
			{/if}
		</div>
	{/snippet}
</SidebarCollapsible>
