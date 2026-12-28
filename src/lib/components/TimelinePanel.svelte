<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { keyframes } from '$lib/state/keyframes.svelte';
	import {
		animationState,
		audioShows,
		refreshPreview,
		togglePlay,
		stopAnimation,
		scrubTo,
		setAnimationAlternate,
		setAnimationDurationSec,
		setAnimationFps,
		setAnimationLoop,
		getAllAnimatableParams
	} from '$lib/state/animation';
	import {
		xFromTime,
		timeFromX,
		snapProgressToFps,
		formatMinutes,
		formatTimecode,
		parseTimecode
	} from '$lib/animation/timeline-geometry';
	import { m } from '$lib/paraglide/messages';
	import type { Interp } from '$lib/animation/keyframes';
	import { draggable } from '$lib/actions/draggable';
	import TimelineRuler from './TimelineRuler.svelte';
	import TimelineTrack from './TimelineTrack.svelte';
	import KeyframeGraphEditor from './KeyframeGraphEditor.svelte';

	let open = $state(true);
	let view = $state<'tracks' | 'graph'>('tracks');
	let graphParamId = $state<string | null>(null);

	const FPS_OPTIONS = [25, 30, 50, 60];

	// Horizontal zoom of the tracks stage. The stage width is zoom×100% inside a scroll
	// container, so the ruler, keyframes and playhead all scale (they measure their own
	// width) and frame ticks pass their density threshold as zoom grows.
	const ZOOM_MIN = 1;
	const ZOOM_MAX = 8;
	let zoom = $state(1);
	const zoomPercent = $derived(Math.round(zoom * 100));
	function zoomIn() {
		zoom = Math.min(ZOOM_MAX, zoom * 1.5);
	}
	function zoomOut() {
		zoom = Math.max(ZOOM_MIN, zoom / 1.5);
	}

	// Spacebar toggles play, except while typing in a field. Window-level so the
	// timeline panel owns the shortcut without needing canvas focus.
	function onKeydown(e: KeyboardEvent) {
		if (e.key !== ' ' && e.code !== 'Space') return;
		const t = e.target as HTMLElement | null;
		const tag = t?.tagName;
		if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || t?.isContentEditable) return;
		e.preventDefault();
		togglePlay();
	}

	$effect(() => {
		window.addEventListener('keydown', onKeydown);
		return () => window.removeEventListener('keydown', onKeydown);
	});

	let laneColEl = $state<HTMLDivElement>();
	let selection = $state<{ paramId: string; keyframeId: string } | null>(null);

	const armedParams = $derived(
		getAllAnimatableParams().filter((p) => keyframes.tracks[p.id]?.enabled)
	);

	// The selected keyframe, resolved against live state (null once it's deleted).
	const selectedKf = $derived(
		selection
			? (keyframes.tracks[selection.paramId]?.keyframes.find(
					(k) => k.id === selection!.keyframeId
				) ?? null)
			: null
	);

	function selectKeyframe(paramId: string, keyframeId: string | null) {
		selection = keyframeId ? { paramId, keyframeId } : null;
	}

	function setSelectedInterp(value: string) {
		if (!selection) return;
		keyframes.setKeyframeInterp(selection.paramId, selection.keyframeId, value as Interp);
		refreshPreview();
	}

	function deleteSelected() {
		if (!selection) return;
		keyframes.deleteKeyframe(selection.paramId, selection.keyframeId);
		selection = null;
		refreshPreview();
	}

	// One continuous playhead overlaid across ruler + lanes: the lane column is
	// measured at runtime so the line needs no hardcoded gutter width.
	const playheadLeft = $derived(
		(laneColEl?.offsetLeft ?? 0) + xFromTime(animationState.progress, laneColEl?.clientWidth ?? 0)
	);

	// Dragging the playhead handle scrubs against the lane column (same column the ruler
	// and tracks measure, so the playhead, ticks and keyframes stay in register). Shift
	// snaps to the nearest frame, like the ruler.
	function playheadTimeFromClientX(clientX: number, shiftKey: boolean): number {
		const rect = laneColEl?.getBoundingClientRect();
		if (!rect) return animationState.progress;
		const p = timeFromX(clientX - rect.left, rect.width);
		return shiftKey ? snapProgressToFps(p, animationState.durationSec, animationState.fps) : p;
	}

	// Read when confirmed: a new duration starts mark and song over, and a number halfway
	// through typing is not one. The field then shows what was kept.
	function commitDuration(e: Event) {
		const field = e.target as HTMLInputElement;
		if (field.value !== '') setAnimationDurationSec(Number(field.value));
		field.value = String(animationState.durationSec);
	}

	// Editable current-time field. While not focused it mirrors the live
	// playhead time; on focus it switches to an edit buffer; committing jumps via scrubTo.
	let editingTime = $state(false);
	let timeBuffer = $state('');
	const currentSec = $derived(animationState.progress * animationState.durationSec);
	function onTimeFocus() {
		editingTime = true;
		timeBuffer = formatTimecode(currentSec, animationState.fps);
	}
	function commitTime() {
		if (!editingTime) return;
		const parsed = parseTimecode(timeBuffer, animationState.fps);
		editingTime = false;
		if (parsed === null || animationState.durationSec <= 0) return;
		const clamped = Math.max(0, Math.min(parsed, animationState.durationSec));
		scrubTo(clamped / animationState.durationSec);
	}
	function onTimeKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			(e.currentTarget as HTMLInputElement).blur();
		}
	}

	// Keep the graph selection valid. Prefer the explicit pick; otherwise default to
	// an armed param that already has keyframes (so the graph opens on a curve, not an
	// empty editor), then fall back to the first armed param.
	const graphParam = $derived(
		armedParams.find((p) => p.id === graphParamId) ??
			armedParams.find((p) => (keyframes.tracks[p.id]?.keyframes.length ?? 0) > 0) ??
			armedParams[0] ??
			null
	);
</script>

<section data-testid="timeline-panel" class="w-full border-t bg-background">
	<!-- Both rows wrap: the bar never decides how wide the page is. -->
	<div class="flex flex-col gap-2 p-3">
		<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
			<button
				type="button"
				aria-label={m.timeline_toggle()}
				class="flex items-center gap-1.5 text-sm font-medium text-foreground"
				onclick={() => (open = !open)}
			>
				<span
					class="inline-block text-muted-foreground transition-transform {open ? 'rotate-90' : ''}"
				>
					▸
				</span>
				{m.timeline_title()}
			</button>
			{#if open}
				<div class="flex items-center gap-2">
					<Button
						onclick={togglePlay}
						aria-pressed={animationState.isPlaying}
						size="sm"
						data-testid="timeline-play"
					>
						{animationState.isPlaying ? m.common_pause() : m.common_play()}
					</Button>
					<Button onclick={() => stopAnimation(true)} variant="ghost" size="sm"
						>{m.timeline_stop()}</Button
					>
				</div>
				<span class="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
					<input
						type="text"
						aria-label={m.timeline_current_time()}
						class="h-7 w-20 rounded border bg-background px-1 text-center text-xs tabular-nums"
						value={editingTime ? timeBuffer : formatTimecode(currentSec, animationState.fps)}
						onfocus={onTimeFocus}
						oninput={(e) => (timeBuffer = (e.target as HTMLInputElement).value)}
						onkeydown={onTimeKeydown}
						onblur={commitTime}
					/>
					/ {formatTimecode(animationState.durationSec, animationState.fps)}
				</span>
				<label class="flex items-center gap-1 text-xs text-muted-foreground">
					{m.timeline_duration_label()}
					<Input
						type="number"
						min="0.1"
						step="0.1"
						aria-label={m.timeline_duration_aria()}
						data-testid="timeline-duration"
						value={animationState.durationSec}
						onchange={commitDuration}
						class="h-7 w-16 text-xs"
					/>
					{m.timeline_seconds_unit()}
				</label>
				<label class="flex items-center gap-1 text-xs text-muted-foreground">
					{m.timeline_fps()}
					<select
						aria-label={m.timeline_fps_aria()}
						data-testid="timeline-fps"
						class="h-7 rounded border bg-background py-1 text-xs"
						value={animationState.fps}
						onchange={(e) => setAnimationFps(Number((e.target as HTMLSelectElement).value))}
					>
						{#each FPS_OPTIONS as f (f)}
							<option value={f}>{f}</option>
						{/each}
					</select>
				</label>
				<!-- The audio has no end: its clock goes on past the duration. -->
				{#if audioShows()}
					<span
						data-testid="timeline-elapsed"
						class="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
					>
						{m.timeline_elapsed()}
						{formatMinutes(animationState.elapsedMs / 1000)}
					</span>
				{/if}
			{/if}
		</div>
		{#if open}
			<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
				<label class="flex items-center gap-1.5 text-xs">
					<input
						type="checkbox"
						data-testid="timeline-loop"
						checked={animationState.loop}
						onchange={(e) => setAnimationLoop((e.target as HTMLInputElement).checked)}
						class="h-4 w-4"
					/>
					{m.timeline_loop()}
				</label>
				<label class="flex items-center gap-1.5 text-xs">
					<input
						type="checkbox"
						data-testid="timeline-alternate"
						checked={animationState.alternate}
						onchange={(e) => setAnimationAlternate((e.target as HTMLInputElement).checked)}
						class="h-4 w-4"
					/>
					{m.timeline_alternate()}
				</label>
				<div class="flex items-center gap-0.5 rounded-md bg-muted/40 p-0.5">
					<Button
						variant={view === 'tracks' ? 'default' : 'ghost'}
						size="sm"
						onclick={() => (view = 'tracks')}
					>
						{m.timeline_view_tracks()}
					</Button>
					<Button
						variant={view === 'graph' ? 'default' : 'ghost'}
						size="sm"
						onclick={() => (view = 'graph')}
					>
						{m.timeline_view_graph()}
					</Button>
				</div>

				{#if view === 'tracks' && armedParams.length > 0}
					<div class="flex items-center gap-1">
						<Button
							variant="ghost"
							size="sm"
							aria-label={m.timeline_zoom_out()}
							onclick={zoomOut}
							disabled={zoom <= ZOOM_MIN}
						>
							−
						</Button>
						<span
							data-testid="timeline-zoom"
							class="w-10 text-center text-xs text-muted-foreground tabular-nums"
						>
							{zoomPercent}%
						</span>
						<Button
							variant="ghost"
							size="sm"
							aria-label={m.timeline_zoom_in()}
							onclick={zoomIn}
							disabled={zoom >= ZOOM_MAX}
						>
							+
						</Button>
					</div>
				{/if}
			</div>
		{/if}
	</div>

	{#if open}
		<div data-testid="timeline-body" class="flex min-h-[220px] flex-col gap-2 px-3 pb-3">
			{#if armedParams.length === 0}
				<p data-testid="timeline-empty" class="p-2 text-xs text-muted-foreground">
					{m.timeline_empty_hint()}
				</p>
			{:else if view === 'graph'}
				<div data-testid="timeline-graph" class="flex flex-col gap-2">
					<select
						aria-label={m.timeline_graph_param()}
						class="h-7 w-fit rounded border bg-background py-1 text-xs"
						value={graphParam?.id ?? ''}
						onchange={(e) => (graphParamId = (e.target as HTMLSelectElement).value)}
					>
						{#each armedParams as p (p.id)}
							<option value={p.id}>{p.label}</option>
						{/each}
					</select>
					{#if graphParam}
						<KeyframeGraphEditor
							paramId={graphParam.id}
							min={graphParam.min}
							max={graphParam.max}
						/>
					{/if}
				</div>
			{:else}
				<div class="overflow-x-auto">
					<div
						data-testid="timeline-tracks"
						class="relative flex flex-col gap-1.5"
						style="width: {zoom * 100}%"
					>
						<div class="flex items-center gap-2">
							<span class="w-28 shrink-0"></span>
							<div bind:this={laneColEl} class="flex-1">
								<TimelineRuler />
							</div>
						</div>
						{#each armedParams as p (p.id)}
							<TimelineTrack
								param={p}
								selectedId={selection?.paramId === p.id ? selection.keyframeId : null}
								onselect={(id) => selectKeyframe(p.id, id)}
							/>
						{/each}
						<div
							data-testid="playhead"
							class="pointer-events-none absolute top-0 bottom-0 w-px bg-primary"
							style="left: {playheadLeft}px"
						>
							<!-- The only grabbable part of the playhead: a handle spanning the ruler
							band (h-7) so it never covers the keyframe lanes/diamonds below. The
							1px line itself stays pointer-events-none. -->
							<button
								type="button"
								data-testid="playhead-handle"
								aria-label={m.timeline_scrub_playhead()}
								class="pointer-events-auto absolute top-0 left-1/2 h-7 w-3 -translate-x-1/2 cursor-grab"
								use:draggable={{
									onStart: (e) => {
										e.stopPropagation();
										scrubTo(playheadTimeFromClientX(e.clientX, e.shiftKey));
									},
									onMove: (e) => scrubTo(playheadTimeFromClientX(e.clientX, e.shiftKey))
								}}
							>
								<span
									class="absolute top-0 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 rounded-sm bg-primary"
								></span>
							</button>
						</div>
						{#if selectedKf}
							<div data-testid="timeline-inspector" class="flex items-center gap-2 pt-2">
								<select
									aria-label={m.timeline_interp_aria()}
									class="h-7 rounded border bg-background py-1 text-xs"
									value={selectedKf.interp}
									onchange={(e) => setSelectedInterp((e.target as HTMLSelectElement).value)}
								>
									<option value="linear">{m.timeline_interp_linear()}</option>
									<option value="bezier">{m.timeline_interp_bezier()}</option>
									<option value="hold">{m.timeline_interp_hold()}</option>
								</select>
								<Button variant="ghost" size="sm" onclick={deleteSelected}
									>{m.timeline_delete_keyframe()}</Button
								>
							</div>
						{/if}
					</div>
				</div>
			{/if}
		</div>
	{/if}
</section>
