<script lang="ts">
	import { tick } from 'svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { exportStill } from '$lib/export/export-still';
	import type { StillKind } from '$lib/export/file-name';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { m } from '$lib/paraglide/messages';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import { tela, telaMmLabel, telaPixelSize } from '$lib/state/tela.svelte';

	const png = $derived(telaPixelSize());
	const summary = $derived.by(() => {
		if (tela.destination !== 'print') return m.composition_export_summary_screen(png);
		const mm = telaMmLabel();
		return m.composition_export_summary_print({
			...png,
			mmWidth: mm.width,
			mmHeight: mm.height
		});
	});

	const KINDS = [
		{ kind: 'svg', label: m.preview_export_svg },
		{ kind: 'png', label: m.preview_export_png }
	] as const;

	/** The button goes off while the file is made, and loses the focus: it has it back after. */
	async function start(kind: StillKind, button: HTMLElement) {
		await exportStill(kind);
		await tick();
		if (document.activeElement === document.body) button.focus();
	}
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.composition_export()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-3">
			<p class="text-xs" data-testid="export-summary">{summary}</p>

			<div class="flex gap-2">
				{#each KINDS as { kind, label } (kind)}
					<Button
						variant="outline"
						class="flex-1"
						disabled={exportStatus.rendering || exportStatus.preparing !== null}
						onclick={(e) => start(kind, e.currentTarget)}
					>
						{exportStatus.preparing === kind ? m.export_preparing() : label()}
					</Button>
				{/each}
			</div>
			<p class="text-[10px] text-muted-foreground">{m.composition_export_hint()}</p>
		</div>
	{/snippet}
</SidebarCollapsible>
