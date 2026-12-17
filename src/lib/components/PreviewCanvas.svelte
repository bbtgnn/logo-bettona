<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { previewPresenter, type PreviewView } from './preview-presenter.svelte';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { m } from '$lib/paraglide/messages';

	// `view` is set by the (app) layout from the route. Animation export captures a timed
	// animation, so it belongs to the animation view. Static PNG/SVG export lives in the
	// Composition sidebar (ExportSection).
	let { view = 'layout' }: { view?: PreviewView } = $props();

	const progressPercent = $derived(
		Math.round(Math.max(0, Math.min(1, previewPresenter.exportProgress)) * 100)
	);
</script>

<div class="flex shrink-0 flex-col items-center gap-3">
	<canvas
		{@attach (canvas) => previewPresenter.attach(canvas, () => view)}
		width="600"
		height="600"
		class="rounded-lg border"
	></canvas>

	{#if view === 'animation'}
		<div class="flex w-full max-w-[600px] flex-col gap-2">
			<Button
				variant="outline"
				onclick={previewPresenter.exportAnimation}
				disabled={exportStatus.rendering || !previewPresenter.animationExportSupported}
				class="w-full"
			>
				{m.preview_export_animation()}
			</Button>

			{#if exportStatus.rendering}
				<div class="space-y-1">
					<div
						class="h-1.5 rounded bg-muted"
						role="progressbar"
						aria-label={m.preview_rendering_progress()}
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={progressPercent}
					>
						<div
							class="h-full rounded bg-foreground transition-all"
							style:width={`${progressPercent}%`}
						></div>
					</div>
					<p class="text-[10px] text-muted-foreground">
						{m.preview_rendering({ pct: progressPercent })}
					</p>
				</div>
			{/if}

			{#if !previewPresenter.animationExportSupported}
				<p class="text-[10px] text-muted-foreground">
					{m.preview_export_unsupported()}
				</p>
			{/if}
		</div>
	{/if}
</div>
