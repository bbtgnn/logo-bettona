<script lang="ts">
	import { tick } from 'svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { exportStill } from '$lib/export/export-still';
	import type { StillKind } from '$lib/export/file-name';
	import { stillFrameSec, stopAnimation } from '$lib/state/animation';
	import { background } from '$lib/state/background.svelte';
	import { composition } from '$lib/state/composition';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { LAYOUT_LABELS, layout } from '$lib/state/layout.svelte';
	import { formatSeconds } from '$lib/state/locale.svelte';
	import { m } from '$lib/paraglide/messages';
	import PanelFoot from './PanelFoot.svelte';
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

	const contents = $derived.by(() => {
		const layoutName = LAYOUT_LABELS[layout.mode]();
		return background.include
			? m.export_contents({ layout: layoutName, color: background.color.toUpperCase() })
			: m.export_contents_transparent({ layout: layoutName });
	});
	const frameSec = $derived(stillFrameSec());
	const empty = $derived(composition.rings.length === 0);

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

	let buttons = $state<HTMLElement | null>(null);
	/** Its own button goes away with the line: the focus goes to the next one. */
	async function toFirstFrame() {
		stopAnimation();
		await tick();
		buttons?.querySelector('button')?.focus();
	}
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.composition_export()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-3">
			<div class="flex flex-col gap-1 text-xs">
				<p data-testid="export-summary">{summary}</p>
				<p data-testid="export-contents">{contents}</p>
			</div>
			{#if frameSec !== null}
				<div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
					<p data-testid="export-frame">{m.export_frame({ seconds: formatSeconds(frameSec) })}</p>
					<Button variant="outline" size="xs" onclick={toFirstFrame}>
						{m.export_frame_start()}
					</Button>
				</div>
			{/if}
			<p class="text-xs text-muted-foreground">{m.composition_export_hint()}</p>
		</div>
	{/snippet}
</SidebarCollapsible>

<PanelFoot>
	<div class="flex gap-2" bind:this={buttons}>
		{#each KINDS as { kind, label } (kind)}
			<Button
				variant="outline"
				class="flex-1"
				disabled={empty || exportStatus.rendering || exportStatus.preparing !== null}
				onclick={(e) => start(kind, e.currentTarget)}
			>
				{exportStatus.preparing === kind ? m.export_preparing() : label()}
			</Button>
		{/each}
	</div>
	<!-- Always there, for a screen reader to notice what appears in it. -->
	<p role="status" class="mt-1.5 text-xs font-medium empty:mt-0">
		{#if empty}{m.export_empty()}{/if}
	</p>
</PanelFoot>
