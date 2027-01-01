<script lang="ts">
	import { tick } from 'svelte';
	import { chosenVideoFormat, exportVideo } from '$lib/export/export-video';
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
	import { composition } from '$lib/state/composition';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { formatSeconds } from '$lib/state/locale.svelte';
	import { telaVideoSize } from '$lib/state/tela.svelte';
	import PanelFoot from './PanelFoot.svelte';
	import SidebarCollapsible from './SidebarCollapsible.svelte';

	const FORMAT_NAMES: Record<VideoFormat, string> = { mp4: 'MP4', webm: 'WebM' };
	const formats = supportedVideoFormats();

	const summary = $derived(
		m.export_video_summary({
			seconds: formatSeconds(turnSec()),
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

	const chosenFormat = $derived(chosenVideoFormat());
	const empty = $derived(composition.rings.length === 0);
	// As Play in the timeline: it says what to do, until something moves.
	let refused = $state(false);
	const problem = $derived(refused ? playProblem() : null);
	$effect(() => {
		if (refused && playProblem() === null) refused = false;
	});

	let exportButton = $state<HTMLElement | null>(null);

	// The focus goes to the button that stops the recording (RecordingStatus), and comes back here
	// at the end or, with the panel closed meanwhile, to the button that opens it.
	async function start() {
		refused = playProblem() !== null;
		if (refused) return;
		await exportVideo();
		await tick();
		const focusLost = () => document.activeElement === document.body;
		if (focusLost()) exportButton?.focus();
		if (focusLost()) document.querySelector<HTMLElement>('[aria-controls="app-panel"]')?.focus();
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
				<p class="text-xs text-muted-foreground">{m.export_video_there_and_back()}</p>
			{/if}
			<p class="text-xs text-muted-foreground" data-testid="export-video-audio">{audio}</p>

			{#if formats.length > 1}
				<label class="flex items-center justify-between gap-2 text-xs">
					{m.export_video_format()}
					<select
						class="h-7 rounded border bg-background py-1 text-xs"
						data-testid="export-video-format"
						disabled={exportStatus.rendering}
						value={chosenFormat}
						onchange={(e) => setVideoFormat(e.currentTarget.value as VideoFormat)}
					>
						{#each formats as format (format)}
							<option value={format}>{FORMAT_NAMES[format]}</option>
						{/each}
					</select>
				</label>
			{/if}

			<p class="text-xs text-muted-foreground">
				{m.export_video_hint()}
			</p>
		</div>
	{/snippet}
</SidebarCollapsible>

<PanelFoot>
	<Button
		bind:ref={exportButton}
		variant="outline"
		class="w-full"
		aria-label={chosenFormat && `${m.export_video()} · ${FORMAT_NAMES[chosenFormat]}`}
		data-testid="export-video"
		disabled={empty || exportStatus.rendering || formats.length === 0 || audioPending() !== null}
		onclick={start}
	>
		{m.export_video()}
	</Button>
	<!-- Always there, for a screen reader to notice what appears in it. -->
	<p role="status" class="mt-1.5 text-xs font-medium empty:mt-0">
		{#if formats.length === 0}
			{m.export_video_unsupported()}
		{:else if empty}
			{m.export_empty()}
		{:else if problem}
			{problem === 'nothing' ? m.timeline_nothing() : m.timeline_one_keyframe()}
		{/if}
	</p>
</PanelFoot>
