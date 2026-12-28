<script lang="ts">
	import { tick } from 'svelte';
	import { cancelVideoExport, chosenVideoFormat, exportVideo } from '$lib/export/export-video';
	import { supportedVideoFormats, type VideoFormat } from '$lib/export/video-recorder';
	import { m } from '$lib/paraglide/messages';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import {
		animationState,
		audioPending,
		playProblem,
		setVideoFormat,
		turnSec
	} from '$lib/state/animation';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { currentLocale } from '$lib/state/locale.svelte';
	import { telaVideoSize } from '$lib/state/tela.svelte';
	import SidebarCollapsible from './SidebarCollapsible.svelte';

	const FORMAT_NAMES: Record<VideoFormat, string> = { mp4: 'MP4', webm: 'WebM' };
	const formats = supportedVideoFormats();

	const summary = $derived(
		m.export_video_summary({
			seconds: new Intl.NumberFormat(currentLocale(), {
				minimumFractionDigits: 1,
				maximumFractionDigits: 2
			}).format(turnSec()),
			fps: animationState.fps,
			...telaVideoSize()
		})
	);
	const audio = $derived.by(() => {
		const { audioSource, audioReady, audioFileName } = animationState;
		if (audioPending() === 'song') return m.animate_audio_loading();
		if (audioPending() === 'mic') return m.animate_mic_asking();
		if (audioSource === 'demo' || !audioReady) return m.export_video_silent();
		if (audioSource === 'mic') return m.export_video_with_mic();
		return m.export_video_with_song({ name: audioFileName ?? '' });
	});
	const percent = $derived(Math.round(Math.min(1, exportStatus.progress) * 100));

	// As Play in the timeline: it says what to do, until something moves.
	let refused = $state(false);
	const problem = $derived(refused ? playProblem() : null);
	$effect(() => {
		if (refused && playProblem() === null) refused = false;
	});

	let exportButton = $state<HTMLElement | null>(null);
	let cancelButton = $state<HTMLElement | null>(null);

	// The button in use goes off, and the one to stop comes and goes: the focus follows.
	async function start() {
		refused = playProblem() !== null;
		if (refused) return;
		const over = exportVideo();
		await tick();
		cancelButton?.focus();
		await over;
		await tick();
		if (document.activeElement === document.body) exportButton?.focus();
	}
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.export_video()}
	{/snippet}

	{#snippet content()}
		<div class="flex flex-col gap-2">
			<p class="text-xs" data-testid="export-video-summary">{summary}</p>
			{#if animationState.alternate}
				<p class="text-[11px] text-muted-foreground">{m.export_video_there_and_back()}</p>
			{/if}
			<p class="text-[11px] text-muted-foreground" data-testid="export-video-audio">{audio}</p>

			{#if formats.length > 1}
				<label class="flex items-center justify-between gap-2 text-xs">
					{m.export_video_format()}
					<select
						class="h-7 rounded border bg-background py-1 text-xs"
						data-testid="export-video-format"
						disabled={exportStatus.rendering}
						value={chosenVideoFormat()}
						onchange={(e) => setVideoFormat(e.currentTarget.value as VideoFormat)}
					>
						{#each formats as format (format)}
							<option value={format}>{FORMAT_NAMES[format]}</option>
						{/each}
					</select>
				</label>
			{/if}

			<Button
				bind:ref={exportButton}
				variant="outline"
				data-testid="export-video"
				disabled={exportStatus.rendering || formats.length === 0 || audioPending() !== null}
				onclick={start}
			>
				{m.export_video()}
			</Button>
			<!-- Always there, for a screen reader to notice what appears in it. -->
			<p role="status" class="text-xs font-medium">
				{#if problem}{problem === 'nothing' ? m.timeline_nothing() : m.timeline_one_keyframe()}{/if}
			</p>

			{#if exportStatus.rendering}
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
				<div class="flex items-center justify-between gap-2">
					<p class="text-[11px] text-muted-foreground tabular-nums">
						{m.export_video_progress({ pct: percent })}
					</p>
					<Button
						bind:ref={cancelButton}
						variant="ghost"
						size="sm"
						data-testid="export-video-cancel"
						onclick={cancelVideoExport}
					>
						{m.export_video_cancel()}
					</Button>
				</div>
			{/if}
			<p class="text-[10px] text-muted-foreground">
				{formats.length === 0 ? m.export_video_unsupported() : m.export_video_hint()}
			</p>
		</div>
	{/snippet}
</SidebarCollapsible>
