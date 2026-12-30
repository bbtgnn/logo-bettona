<script lang="ts">
	import { cancelVideoExport } from '$lib/export/export-video';
	import { m } from '$lib/paraglide/messages';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { exportStatus } from '$lib/state/export-status.svelte';

	/** The recording that goes on: how far it is, and the only way to stop it. */

	const percent = $derived(Math.round(Math.min(1, exportStatus.progress) * 100));

	// The button that started it goes off: the focus comes to the one that stops it.
	let cancelButton = $state<HTMLElement | null>(null);
	$effect(() => cancelButton?.focus());
</script>

<div class="flex min-w-0 grow items-center justify-end gap-3">
	<div class="flex max-w-80 min-w-0 grow flex-col gap-1">
		<!-- On two lines, on the narrowest phone, it still takes no more room than the button. -->
		<p class="text-[11px]/none text-muted-foreground tabular-nums">
			{exportStatus.progress >= 1
				? m.export_video_saving()
				: m.export_video_progress({ pct: percent })}
		</p>
		<div
			class="h-1.5 overflow-hidden rounded bg-muted"
			role="progressbar"
			aria-label={m.export_video()}
			aria-valuemin="0"
			aria-valuemax="100"
			aria-valuenow={percent}
		>
			<div class="h-full bg-foreground" style:width="{percent}%"></div>
		</div>
	</div>
	<Button
		bind:ref={cancelButton}
		variant="outline"
		data-testid="export-video-cancel"
		onclick={cancelVideoExport}
	>
		{m.export_video_cancel()}
	</Button>
</div>
