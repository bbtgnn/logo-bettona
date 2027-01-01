<script lang="ts">
	import { CANVAS_COLORS } from '$lib/color/canvas-colors';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { animationState, audioSource, loadAudioFile, removeSong } from '$lib/state/animation';
	import { showToast } from '$lib/state/toasts.svelte';
	import { m } from '$lib/paraglide/messages';
	import { slideOf } from '$lib/actions/arrow-keys';
	import { draggable } from '$lib/actions/draggable';
	import { formatMinutes } from '$lib/animation/timeline-geometry';
	import PanelDisclosure from './PanelDisclosure.svelte';
	import { focusSoon } from './return-focus';

	// Shown only while File is the source: ready means that a song is loaded.
	const hasSong = $derived(animationState.audioReady);

	// audioSource is a plain closure, its getters are not reactive: what the panel shows of
	// it is copied here, once per frame.
	let canvasEl: HTMLCanvasElement | undefined = $state();
	let duration = $state(audioSource.getDuration());
	let region = $state.raw(audioSource.getRegion());
	let isLooping = $state(audioSource.isLoopRegion());
	/** Where the song is, in whole seconds: what a screen reader says. */
	let position = $state(Math.floor(audioSource.getCurrentTime()));

	// Closed until asked, unless it holds the reason why only a part of the song is heard.
	let advancedOpen = $state(isPartial(audioSource.getRegion(), audioSource.getDuration()));

	let fileInputEl: HTMLInputElement | undefined = $state();
	let zone = $state<HTMLElement>();
	let replaceButton = $state<HTMLElement | null>(null);
	let isLoading = $state(false);
	let isDragOver = $state(false);
	let loadFailed = $state(false);
	let latestLoad = 0;

	function isPartial(part: { start: number; end: number }, whole: number): boolean {
		return part.start > 0 || part.end < whole;
	}

	$effect(() => {
		if (!hasSong) return;
		let raf = requestAnimationFrame(function loop() {
			duration = audioSource.getDuration();
			isLooping = audioSource.isLoopRegion();
			position = Math.floor(audioSource.getCurrentTime());
			const next = audioSource.getRegion();
			if (next.start !== region.start || next.end !== region.end) region = next;
			drawCanvas();
			raf = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(raf);
	});

	// ── canvas resize observer ───────────────────────────────────────────────
	$effect(() => {
		if (!canvasEl) return;
		const observer = new ResizeObserver(() => {
			if (!canvasEl) return;
			canvasEl.width = canvasEl.offsetWidth || 400;
			canvasEl.height = canvasEl.offsetHeight || 64;
			drawCanvas();
		});
		observer.observe(canvasEl);
		return () => observer.disconnect();
	});

	function drawCanvas() {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;
		const { width, height } = canvasEl;
		ctx.clearRect(0, 0, width, height);

		const peaks = audioSource.getPeaks();
		if (peaks.length === 0 || duration === 0) return;

		const rs = (region.start / duration) * width;
		const re = (region.end / duration) * width;

		// region highlight
		ctx.globalAlpha = 0.15;
		ctx.fillStyle = CANVAS_COLORS.selection;
		ctx.fillRect(rs, 0, re - rs, height);
		ctx.globalAlpha = 1;

		// waveform peaks
		const midY = height / 2;
		const bucketW = width / peaks.length;
		ctx.fillStyle = CANVAS_COLORS.line;
		for (let b = 0; b < peaks.length; b++) {
			const x = Math.floor(b * bucketW);
			const topY = midY * (1 - peaks[b].max);
			const botY = midY * (1 - peaks[b].min);
			ctx.fillRect(x, topY, Math.max(1, Math.ceil(bucketW)), botY - topY);
		}

		// playhead
		const px = (audioSource.getCurrentTime() / duration) * width;
		ctx.strokeStyle = CANVAS_COLORS.ink;
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.moveTo(px, 0);
		ctx.lineTo(px, height);
		ctx.stroke();

		// region handles
		const handleW = 3;
		ctx.fillStyle = CANVAS_COLORS.selection;
		ctx.fillRect(rs - handleW / 2, 0, handleW, height);
		ctx.fillRect(re - handleW / 2, 0, handleW, height);
	}

	// ── canvas pointer interaction ───────────────────────────────────────────
	const HANDLE_HIT_PX = 10;
	let dragMode: 'start' | 'end' | 'seek' | null = null;

	function canvasXToTime(clientX: number): number {
		if (!canvasEl) return 0;
		const rect = canvasEl.getBoundingClientRect();
		const x = ((clientX - rect.left) / rect.width) * canvasEl.width;
		return (x / canvasEl.width) * audioSource.getDuration();
	}

	function onDragStart(e: PointerEvent) {
		const duration = audioSource.getDuration();
		if (duration === 0 || !canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		const x = ((e.clientX - rect.left) / rect.width) * canvasEl.width;
		const region = audioSource.getRegion();
		const startX = (region.start / duration) * canvasEl.width;
		const endX = (region.end / duration) * canvasEl.width;
		if (Math.abs(x - startX) <= HANDLE_HIT_PX) {
			dragMode = 'start';
		} else if (Math.abs(x - endX) <= HANDLE_HIT_PX) {
			dragMode = 'end';
		} else {
			dragMode = 'seek';
			audioSource.seek(canvasXToTime(e.clientX));
		}
	}

	function onDragMove(e: PointerEvent) {
		if (!dragMode) return;
		const t = canvasXToTime(e.clientX);
		const region = audioSource.getRegion();
		if (dragMode === 'start') {
			audioSource.setRegion(t, region.end);
		} else if (dragMode === 'end') {
			audioSource.setRegion(region.start, t);
		} else {
			audioSource.seek(t);
		}
	}

	function onDragEnd() {
		dragMode = null;
	}

	/** The arrows go on by a second, or by ten with Shift; Home and End to the ends of the region. */
	function onSeekKey(e: KeyboardEvent) {
		const slide = slideOf(e);
		if (slide === null) return;
		e.preventDefault(); // the panel does not scroll
		const region = audioSource.getRegion();
		audioSource.seek(
			typeof slide === 'number' ? audioSource.getCurrentTime() + slide : region[slide]
		);
	}

	// ── region fields ────────────────────────────────────────────────────────
	const seconds = (value: number) => Math.round(value * 10) / 10;

	function commitField(e: Event, apply: (value: number) => void, shown: () => number) {
		const field = e.currentTarget as HTMLInputElement;
		if (Number.isFinite(field.valueAsNumber)) apply(field.valueAsNumber);
		// The region has its own limits: show what it became.
		region = audioSource.getRegion();
		field.value = String(seconds(shown()));
	}

	/** The whole piece moves. One that reaches the end of the song keeps reaching it. */
	function moveRegion(value: number) {
		const start = Math.max(0, value);
		const { start: from, end } = audioSource.getRegion();
		const toSongEnd = end >= audioSource.getDuration();
		audioSource.setRegion(start, toSongEnd ? end : start + (end - from));
	}

	function setRegionLength(length: number) {
		const { start } = audioSource.getRegion();
		audioSource.setRegion(start, start + Math.max(0, length));
	}

	// ── file load ────────────────────────────────────────────────────────────
	async function handleFileSelected(file: File) {
		const load = ++latestLoad;
		// Both go away or off while the song loads.
		const had = document.activeElement;
		const fromHere = had !== null && (had === zone || had === replaceButton);
		isLoading = true;
		loadFailed = false;
		let failed = false;
		try {
			await loadAudioFile(file);
		} catch {
			failed = true;
		}
		if (load !== latestLoad) return; // another file was chosen meanwhile
		isLoading = false;
		loadFailed = failed;
		const now = document.activeElement;
		if (fromHere && (now === had || now === document.body)) {
			focusSoon(
				() => replaceButton,
				() => zone
			);
		}
	}

	function handleFileInputChange(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		// Emptied, or choosing the same file again would not count as a change.
		input.value = '';
		if (file) handleFileSelected(file);
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		isDragOver = false;
		const file = e.dataTransfer?.files[0];
		if (file) handleFileSelected(file);
	}

	function handleRemove() {
		loadFailed = false;
		const name = animationState.audioFileName ?? '';
		const { restore, canRestore } = removeSong();
		focusSoon(() => zone);
		showToast({
			message: m.toast_song_removed({ name }),
			action: {
				label: m.toast_undo(),
				run: () => restore().catch(() => showToast({ message: m.animate_audio_decode_error() })),
				available: canRestore
			}
		});
	}
</script>

<div class="flex flex-col gap-2">
	{#if !hasSong}
		{#if animationState.audioFileName}
			<p class="text-xs text-muted-foreground">
				{m.animate_audio_choose_again({ name: animationState.audioFileName })}
			</p>
		{/if}
		<button
			bind:this={zone}
			type="button"
			onclick={() => fileInputEl?.click()}
			class="flex cursor-pointer flex-col items-center justify-center gap-1 rounded border-2 border-dashed px-3 py-4 text-xs transition-colors {isDragOver
				? 'border-primary bg-primary/5'
				: 'border-border hover:border-muted-foreground'}"
			ondragover={(e) => {
				e.preventDefault();
				isDragOver = true;
			}}
			ondragleave={() => (isDragOver = false)}
			ondrop={handleDrop}
		>
			<span class="text-muted-foreground">
				{isLoading ? m.animate_audio_loading() : m.animate_audio_drop()}
			</span>
		</button>
	{:else}
		<div class="flex items-center justify-between gap-2 rounded border border-border px-2 py-1.5">
			<p class="flex min-w-0 flex-1 text-xs" data-testid="audio-song">
				<span class="truncate font-medium" title={animationState.audioFileName}
					>{animationState.audioFileName}</span
				>
				<span class="shrink-0 whitespace-pre text-muted-foreground tabular-nums">
					{` · ${formatMinutes(duration)}`}
				</span>
			</p>
			<div class="flex shrink-0 gap-1">
				<Button
					bind:ref={replaceButton}
					variant="ghost"
					class="h-6 px-2 text-xs"
					disabled={isLoading}
					onclick={() => fileInputEl?.click()}
				>
					{isLoading ? m.animate_audio_loading() : m.animate_audio_replace()}
				</Button>
				<Button variant="ghost" class="h-6 px-2 text-xs" onclick={handleRemove}>
					{m.common_remove()}
				</Button>
			</div>
		</div>
	{/if}

	{#if loadFailed}
		<p class="text-xs text-destructive" role="alert">{m.animate_audio_decode_error()}</p>
	{/if}

	{#if hasSong}
		<p class="text-xs text-muted-foreground">{m.animate_audio_play_hint()}</p>

		<PanelDisclosure
			label={m.common_advanced()}
			testid="audio-advanced-toggle"
			bind:open={advancedOpen}
		>
			<canvas
				bind:this={canvasEl}
				role="slider"
				tabindex="0"
				aria-label={m.animate_audio_position()}
				aria-valuemin={Math.floor(region.start)}
				aria-valuemax={Math.floor(region.end)}
				aria-valuenow={position}
				aria-valuetext={formatMinutes(position)}
				onkeydown={onSeekKey}
				class="h-16 w-full cursor-crosshair rounded border border-border bg-muted/30"
				use:draggable={{ onStart: onDragStart, onMove: onDragMove, onEnd: onDragEnd }}
			></canvas>

			<div class="flex items-end gap-2">
				<label class="flex min-w-0 flex-1 flex-col gap-1 text-xs">
					{m.animate_audio_region_start()}
					<input
						type="number"
						min="0"
						step="0.1"
						class="h-7 w-full rounded-md border border-input bg-background px-2 text-xs"
						data-testid="audio-region-start"
						value={seconds(region.start)}
						onchange={(e) => commitField(e, moveRegion, () => region.start)}
					/>
				</label>
				<label class="flex min-w-0 flex-1 flex-col gap-1 text-xs">
					{m.animate_audio_region_length()}
					<input
						type="number"
						min="0.1"
						step="0.1"
						class="h-7 w-full rounded-md border border-input bg-background px-2 text-xs"
						data-testid="audio-region-length"
						value={seconds(region.end - region.start)}
						onchange={(e) => commitField(e, setRegionLength, () => region.end - region.start)}
					/>
				</label>
				<label class="flex h-7 shrink-0 items-center gap-1 text-xs">
					<input
						type="checkbox"
						data-testid="audio-region-repeat"
						checked={isLooping}
						onchange={(e) => audioSource.setLoopRegion(e.currentTarget.checked)}
					/>
					{m.animate_audio_loop()}
				</label>
			</div>
		</PanelDisclosure>
	{/if}

	<input
		id="audio-file-input"
		bind:this={fileInputEl}
		type="file"
		accept="audio/*"
		class="hidden"
		onchange={handleFileInputChange}
	/>
</div>
