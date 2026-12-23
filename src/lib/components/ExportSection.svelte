<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { previewPresenter } from './preview-presenter.svelte';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { m } from '$lib/paraglide/messages';
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import { background } from '$lib/state/background.svelte';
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
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.composition_export()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-3">
			<p class="text-xs" data-testid="export-summary">{summary}</p>

			<div class="flex gap-2">
				<Button
					variant="outline"
					class="flex-1"
					disabled={exportStatus.rendering}
					onclick={() => previewPresenter.exportSvg({ includeBackground: background.include })}
				>
					{m.preview_export_svg()}
				</Button>
				<Button
					variant="outline"
					class="flex-1"
					disabled={exportStatus.rendering}
					onclick={() => previewPresenter.exportPng({ includeBackground: background.include })}
				>
					{m.preview_export_png()}
				</Button>
			</div>
			<p class="text-[10px] text-muted-foreground">{m.composition_export_hint()}</p>
		</div>
	{/snippet}
</SidebarCollapsible>
