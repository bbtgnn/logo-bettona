<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { animationState, audioSource, setAudioSource } from '$lib/state/animation';
	import type { MicProblem } from '$lib/state/animation-drivers/audio-source';
	import { m } from '$lib/paraglide/messages';
	import AudioFilePanel from './AudioFilePanel.svelte';
	import SidebarCollapsible from './SidebarCollapsible.svelte';

	type Source = typeof animationState.audioSource;

	const SOURCES: { source: Source; label: () => string }[] = [
		{ source: 'demo', label: m.animate_source_demo },
		{ source: 'mic', label: m.animate_source_microphone },
		{ source: 'file', label: m.animate_source_file }
	];
	const PROBLEMS: Record<MicProblem, () => string> = {
		denied: m.animate_mic_denied,
		missing: m.animate_mic_missing,
		failed: m.animate_mic_failed
	};

	// The browser's question about the microphone, and why the last one went wrong. An answer
	// that comes after another choice is ignored.
	let asking = $state(false);
	let problem = $state<MicProblem | null>(null);
	let latestChoice = 0;

	async function choose(source: Source) {
		problem = null;
		const inUse = source === animationState.audioSource && animationState.audioReady;
		if (inUse && !asking) return;
		const choice = ++latestChoice;
		asking = source === 'mic';
		const result = await setAudioSource(source);
		if (choice !== latestChoice) return;
		asking = false;
		problem = result;
	}

	const source = $derived(animationState.audioSource);
	const live = $derived(source !== 'demo' && animationState.audioReady);
	const micInactive = $derived(source === 'mic' && !animationState.audioReady);
	const audioEffectOn = $derived(
		animationState.layers.audioBars || animationState.layers.audioZones
	);

	// Moves in pause too: it answers "is the source heard?".
	let level = $state(0);
	$effect(() => {
		if (!live) return;
		let raf = requestAnimationFrame(function loop() {
			level = audioSource.readLevel();
			raf = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(raf);
	});
	const levelPercent = $derived(Math.round(Math.max(0, Math.min(1, level)) * 100));
</script>

<SidebarCollapsible>
	{#snippet trigger()}
		{m.animate_audio_source()}
	{/snippet}

	{#snippet content()}
		<div class="flex gap-1" role="group" aria-label={m.animate_audio_source()}>
			{#each SOURCES as { source: option, label } (option)}
				<Button
					variant={source === option ? 'default' : 'outline'}
					size="sm"
					class="flex-1"
					aria-pressed={source === option}
					data-testid="audio-source-{option}"
					onclick={() => choose(option)}
				>
					{label()}
				</Button>
			{/each}
		</div>

		{#if asking}
			<p class="text-xs text-muted-foreground" role="status">{m.animate_mic_asking()}</p>
		{:else if problem}
			<p class="text-xs text-destructive" role="alert" data-testid="audio-source-problem">
				{PROBLEMS[problem]()}
			</p>
		{:else if micInactive}
			<p class="text-xs text-muted-foreground">{m.animate_mic_inactive()}</p>
		{/if}
		{#if micInactive}
			<Button
				variant="outline"
				size="sm"
				class="self-start"
				disabled={asking}
				data-testid="audio-mic-reactivate"
				onclick={() => choose('mic')}
			>
				{m.animate_mic_reactivate()}
			</Button>
		{/if}

		{#if live}
			<div class="flex items-center gap-2" data-testid="audio-source-level">
				<span class="shrink-0 text-xs">{m.animate_input_level()}</span>
				<div
					class="h-1.5 flex-1 rounded bg-muted"
					role="meter"
					aria-label={m.animate_input_level_aria()}
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={levelPercent}
				>
					<div class="h-full rounded bg-green-500" style:width="{levelPercent}%"></div>
				</div>
			</div>
		{/if}

		{#if source === 'file'}
			<AudioFilePanel />
		{/if}

		{#if live && !audioEffectOn}
			<p class="text-[11px] text-muted-foreground">{m.animate_audio_needs_effect()}</p>
		{:else if live && source === 'mic'}
			<p class="text-[11px] text-muted-foreground">{m.animate_mic_listening()}</p>
		{/if}
	{/snippet}
</SidebarCollapsible>
