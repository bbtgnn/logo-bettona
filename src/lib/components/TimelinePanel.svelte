<script lang="ts">
	import { tick } from 'svelte';
	import { CaretDown, CaretRight, Minus, Plus, Trash } from 'phosphor-svelte';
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
		animatableGroups,
		playProblem
	} from '$lib/state/animation';
	import {
		percentOf,
		timeFromX,
		slideByFrames,
		snapProgressToFps,
		formatMinutes,
		formatTimecode,
		parseTimecode
	} from '$lib/animation/timeline-geometry';
	import { m } from '$lib/paraglide/messages';
	import type { Interp } from '$lib/animation/keyframes';
	import { slideOf } from '$lib/actions/arrow-keys';
	import { draggable } from '$lib/actions/draggable';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { allowedValue, type AnimatableParam } from '$lib/state/animatable-params';
	import { selection as marked } from '$lib/state/selection.svelte';
	import { MAX_DURATION_SEC } from '$lib/state/animation-persistence';
	import { showToast } from '$lib/state/toasts.svelte';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { stayOn } from './return-focus';
	import AnimateParamMenu from './AnimateParamMenu.svelte';
	import SliderField from './SliderField.svelte';
	import TimelineRuler from './TimelineRuler.svelte';
	import TimelineTrack from './TimelineTrack.svelte';
	import KeyframeGraphEditor from './KeyframeGraphEditor.svelte';

	let open = $state(true);
	let view = $state<'tracks' | 'graph'>('tracks');
	let graphParamId = $state<string | null>(null);

	const FPS_OPTIONS = [25, 30, 50, 60];

	// Horizontal zoom of the stage, tracks or graph. The stage width is zoom×100% inside a scroll
	// container, so the ruler, keyframes and playhead all scale (each is placed in its own
	// lane) and frame ticks pass their density threshold as zoom grows.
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

	// A Play that would move nothing does not start: it says what to do, until something moves.
	let refused = $state(false);
	const problem = $derived(refused ? playProblem() : null);
	$effect(() => {
		if (refused && playProblem() === null) refused = false;
	});
	function play() {
		refused = !animationState.isPlaying && playProblem() !== null;
		if (!refused) togglePlay();
	}

	// Not `:focus-visible`: any key turns it on, also after a click, before Space gets here.
	let movedByTab = false;
	const onPointerDown = () => (movedByTab = false);
	const onTab = (e: KeyboardEvent) => {
		if (e.key === 'Tab') movedByTab = true;
	};

	/** A field or a menu: the keys typed there are its own. */
	function takesKeys(target: EventTarget | null): boolean {
		if (!(target instanceof HTMLElement)) return false;
		if (target.isContentEditable || target.closest('select, textarea, [role="menu"]')) return true;
		return target instanceof HTMLInputElement && !['checkbox', 'range'].includes(target.type);
	}

	/** Space is also for a control the designer reached with Tab. */
	const takesSpace = (target: EventTarget | null) =>
		takesKeys(target) ||
		(movedByTab && target instanceof HTMLElement && target.matches('button, a, input, [role]'));

	let panelEl = $state<HTMLElement>();
	/** Delete is for the chosen keyframe only from here, or with the focus on nothing. */
	function deletesKeyframe(e: KeyboardEvent): boolean {
		if (!open || !selected || e.metaKey || e.ctrlKey || e.altKey) return false;
		// The points editor leaves the focus on the page: there the points chosen are its own.
		if (marked.editedArrivalId !== null) return false;
		const onPage = e.target === document.body || e.target === document.documentElement;
		return (onPage || !!panelEl?.contains(e.target as Node)) && !takesKeys(e.target);
	}

	// Elsewhere Space is Play, also after a click on a button. Window-level so the timeline
	// panel owns the shortcuts without needing canvas focus.
	function onKeydown(e: KeyboardEvent) {
		if (exportStatus.rendering || e.defaultPrevented) return;
		if (e.key === ' ' || e.code === 'Space') {
			if (takesSpace(e.target)) return;
			e.preventDefault();
			play();
		} else if ((e.key === 'Delete' || e.key === 'Backspace') && deletesKeyframe(e)) {
			e.preventDefault();
			deleteSelected();
		}
	}

	$effect(() => {
		window.addEventListener('keydown', onKeydown);
		window.addEventListener('keydown', onTab, { capture: true });
		window.addEventListener('pointerdown', onPointerDown, { capture: true });
		return () => {
			window.removeEventListener('keydown', onKeydown);
			window.removeEventListener('keydown', onTab, { capture: true });
			window.removeEventListener('pointerdown', onPointerDown, { capture: true });
		};
	});

	let laneColEl = $state<HTMLDivElement>();
	let selection = $state<{ paramId: string; keyframeId: string } | null>(null);

	const rows = $derived(
		animatableGroups().flatMap(({ params, hidden }) =>
			params.filter((p) => keyframes.tracks[p.id]?.enabled).map((param) => ({ param, hidden }))
		)
	);
	const armedParams = $derived(rows.map((row) => row.param));

	// The selected keyframe, resolved against live state (null once it or its track is gone).
	const selected = $derived.by(() => {
		const param = armedParams.find((p) => p.id === selection?.paramId);
		const kf =
			param && keyframes.tracks[param.id].keyframes.find((k) => k.id === selection?.keyframeId);
		return kf ? { param, kf } : null;
	});

	// The graph shows the parameter of the chosen keyframe, so that the choice is in sight in
	// both views.
	function selectKeyframe(paramId: string, keyframeId: string | null) {
		selection = keyframeId ? { paramId, keyframeId } : null;
		if (keyframeId) graphParamId = paramId;
	}

	function showInGraph(paramId: string) {
		graphParamId = paramId;
		if (selection?.paramId !== paramId) selection = null;
	}

	function onAdded(param: AnimatableParam, keyframeId: string | null) {
		selectKeyframe(param.id, keyframeId);
		graphParamId = param.id;
		void showTrack(param.id);
	}

	function showTracks() {
		view = 'tracks';
		if (selection) void showTrack(selection.paramId);
	}

	const trackEls = $state<Record<string, HTMLElement | null>>({});
	/** Many tracks do not fit: what was chosen elsewhere than on its row is brought into sight. */
	async function showTrack(paramId: string) {
		await tick();
		trackEls[paramId]?.scrollIntoView({ block: 'nearest' });
	}

	let animateMenu = $state<ReturnType<typeof AnimateParamMenu>>();
	function removeTrack(param: AnimatableParam) {
		deleteWithUndo(m.timeline_track_removed({ label: param.label }), () =>
			keyframes.deleteTrack(param.id)
		);
		// Its button is gone with it.
		animateMenu?.focus();
	}

	// For one keyframe: a value typed for it is confirmed by a click that selects another.
	const setValueOf = (param: AnimatableParam, keyframeId: string) => (value: number) => {
		keyframes.moveKeyframe(param.id, keyframeId, { value: allowedValue(param, value) });
		refreshPreview();
	};

	function setSelectedInterp(value: string) {
		if (!selection) return;
		keyframes.setKeyframeInterp(selection.paramId, selection.keyframeId, value as Interp);
		refreshPreview();
	}

	function deleteKeyframe(param: AnimatableParam, keyframeId: string) {
		deleteWithUndo(m.timeline_keyframe_deleted({ label: param.label }), () => {
			keyframes.deleteKeyframe(param.id, keyframeId);
			refreshPreview();
		});
		if (selection?.keyframeId === keyframeId) selection = null;
	}

	/** The focus stays on the points while there are any. */
	function deleteInGraph(param: AnimatableParam, keyframeId: string) {
		deleteKeyframe(param, keyframeId);
		if (keyframes.tracks[param.id].keyframes.length === 0) animateMenu?.focus();
	}

	function deleteSelected() {
		if (!selected) return;
		deleteKeyframe(selected.param, selected.kf.id);
		animateMenu?.focus();
	}

	// Dragging the playhead handle scrubs against the lane column (same column the ruler
	// and tracks measure, so the playhead, ticks and keyframes stay in register). Shift
	// snaps to the nearest frame, like the ruler.
	function playheadTimeFromClientX(clientX: number, shiftKey: boolean): number {
		const rect = laneColEl?.getBoundingClientRect();
		if (!rect) return animationState.progress;
		const p = timeFromX(clientX - rect.left, rect.width);
		return shiftKey ? snapProgressToFps(p, animationState.durationSec, animationState.fps) : p;
	}

	function onPlayheadKey(e: KeyboardEvent & { currentTarget: HTMLElement }) {
		const slide = slideOf(e);
		if (slide === null) return;
		e.preventDefault(); // the timeline does not scroll
		const { progress, durationSec, fps } = animationState;
		scrubTo(slideByFrames(progress, slide, durationSec, fps));
		stayOn(e.currentTarget);
	}

	// Read when confirmed: a new duration starts mark and song over, and a number halfway
	// through typing is not one. The field then shows what was kept.
	function commitDuration(e: Event) {
		const field = e.target as HTMLInputElement;
		if (field.value !== '') setAnimationDurationSec(Number(field.value));
		if (Number(field.value) > MAX_DURATION_SEC) showToast({ message: m.timeline_duration_max() });
		field.value = String(animationState.durationSec);
	}

	// Editable current-time field. While not focused it mirrors the live
	// playhead time; on focus it switches to an edit buffer; committing jumps via scrubTo.
	const id = $props.id();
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
		const { durationSec, fps } = animationState;
		if (parsed === null) {
			const text = timeBuffer.trim();
			if (text !== '') showToast({ message: m.timeline_time_invalid({ text }) });
			return;
		}
		if (durationSec <= 0) return;
		// The end as it is written, in whole frames, may be a little past the end itself.
		if (parsed > durationSec + 0.5 / fps) {
			showToast({ message: m.timeline_time_past_end({ time: formatTimecode(durationSec, fps) }) });
		}
		scrubTo(Math.min(parsed, durationSec) / durationSec);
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

<!-- Locked while a video is recorded: a pause or another duration would end up in it. -->
<section
	bind:this={panelEl}
	data-testid="timeline-panel"
	inert={exportStatus.rendering}
	class={['w-full border-t bg-background', exportStatus.rendering && 'opacity-50']}
>
	<!-- Both rows wrap: the bar never decides how wide the page is. -->
	<div class="flex flex-col gap-2 p-3">
		<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
			<button
				type="button"
				aria-label={m.timeline_toggle()}
				class="flex min-h-6 items-center gap-1.5 text-sm font-medium text-foreground touch:min-h-11"
				onclick={() => (open = !open)}
			>
				{#if open}<CaretDown size={14} />{:else}<CaretRight size={14} />{/if}
				{m.timeline_title()}
			</button>
			{#if open}
				<div class="flex items-center gap-2">
					<Button
						onclick={play}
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
						class="h-7 w-20 rounded border border-input bg-background px-1 text-center text-xs tabular-nums"
						value={editingTime ? timeBuffer : formatTimecode(currentSec, animationState.fps)}
						onfocus={onTimeFocus}
						oninput={(e) => (timeBuffer = (e.target as HTMLInputElement).value)}
						onkeydown={onTimeKeydown}
						onblur={commitTime}
						aria-describedby="{id}-time-format"
					/>
					<!-- One over the other: the bar stays as wide as it was. -->
					<span class="grid *:[grid-area:1/1]">
						<span class={{ invisible: editingTime }} data-testid="timeline-total">
							/ {formatTimecode(animationState.durationSec, animationState.fps)}
						</span>
						<span id="{id}-time-format" class={{ invisible: !editingTime }}>
							{m.timeline_time_format()}
						</span>
					</span>
				</span>
				<label class="flex items-center gap-1 text-xs text-muted-foreground">
					{m.timeline_duration_label()}
					<Input
						type="number"
						min="0.1"
						max={MAX_DURATION_SEC}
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
			<!-- Always there, for a screen reader to notice what appears in it; also with the
			     timeline closed, where Space still plays. -->
			<p role="status" data-testid="timeline-notice" class="text-xs font-medium">
				{#if problem}
					{problem === 'nothing' ? m.timeline_nothing() : m.timeline_one_keyframe()}
				{/if}
			</p>
		</div>
		{#if open}
			<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
				<AnimateParamMenu bind:this={animateMenu} onadded={onAdded} />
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
						aria-pressed={view === 'tracks'}
						onclick={showTracks}
					>
						{m.timeline_view_tracks()}
					</Button>
					<Button
						variant={view === 'graph' ? 'default' : 'ghost'}
						size="sm"
						aria-pressed={view === 'graph'}
						onclick={() => (view = 'graph')}
					>
						{m.timeline_view_graph()}
					</Button>
				</div>

				{#if armedParams.length > 0}
					<div class="flex items-center gap-1">
						<Button
							variant="ghost"
							size="sm"
							class="touch:min-w-11"
							aria-label={m.timeline_zoom_out()}
							onclick={zoomOut}
							disabled={zoom <= ZOOM_MIN}
						>
							<Minus size={12} />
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
							class="touch:min-w-11"
							aria-label={m.timeline_zoom_in()}
							onclick={zoomIn}
							disabled={zoom >= ZOOM_MAX}
						>
							<Plus size={12} />
						</Button>
					</div>
				{/if}
			</div>
		{/if}
	</div>

	{#if open}
		<!-- One height whatever it shows: the preview above does not change size while working. -->
		<div
			data-testid="timeline-body"
			class="flex h-[260px] flex-col gap-2 px-3 pb-3 touch:h-[300px]"
		>
			{#if armedParams.length === 0}
				<p data-testid="timeline-empty" class="p-2 text-xs text-muted-foreground">
					{playProblem() && !problem ? m.timeline_nothing() : m.timeline_no_tracks()}
				</p>
			{:else}
				<!-- `scroll-pt` is the ruler: what is scrolled into sight does not stop under it. The
				     padding is the room of the line around what has the focus at the edges. -->
				<div
					class="-m-1 min-h-0 flex-1 scroll-p-1 scroll-pt-10 overflow-auto p-1 touch:scroll-pt-14"
				>
					<!-- The room on the right, as that before the lane, is for the trims and for what the
					keyframes at the ends answer. -->
					<div
						data-testid={view === 'graph' ? 'timeline-graph' : 'timeline-tracks'}
						class="relative flex flex-col gap-1.5 pr-6"
						style="width: {zoom * 100}%"
					>
						<!-- In sight while the tracks scroll, over their keyframes and, on the right, over the
						     trims past the end: it takes the room of the stage there. -->
						<div
							class="sticky -top-1 z-20 -mt-1 -mr-6 flex items-center gap-6 bg-background pt-1 pr-6"
						>
							<div class="w-48 shrink-0 phone:w-40">
								<!-- In the place of the names of the tracks: in the bar it would take one
								     more line, and the preview would change size. -->
								{#if view === 'graph'}
									<select
										aria-label={m.timeline_graph_param()}
										class="block h-7 w-full rounded border bg-background py-1 pr-6 pl-2 text-xs/4"
										value={graphParam?.id ?? ''}
										onchange={(e) => showInGraph((e.target as HTMLSelectElement).value)}
									>
										{#each armedParams as p (p.id)}
											<option value={p.id}>{p.label}</option>
										{/each}
									</select>
								{/if}
							</div>
							<div bind:this={laneColEl} class="flex-1">
								<TimelineRuler />
							</div>
						</div>
						{#if view === 'graph' && graphParam}
							<KeyframeGraphEditor
								param={graphParam}
								selectedId={selection?.paramId === graphParam.id ? selection.keyframeId : null}
								onselect={(id) => selectKeyframe(graphParam.id, id)}
								ondelete={(id) => deleteInGraph(graphParam, id)}
							/>
						{:else}
							{#each rows as { param, hidden } (param.id)}
								<div bind:this={trackEls[param.id]}>
									<TimelineTrack
										{param}
										{hidden}
										selectedId={selection?.paramId === param.id ? selection.keyframeId : null}
										onselect={(id) => selectKeyframe(param.id, id)}
										ondelete={(id) => deleteKeyframe(param, id)}
										onremove={() => removeTrack(param)}
									/>
								</div>
							{/each}
						{/if}
						<!-- One playhead over ruler and lanes, in a lane of its own laid out like theirs, so
						that its place is a share of the same width (docs/adr/0004). -->
						<div class="pointer-events-none absolute inset-0 flex gap-6 pr-6">
							<span class="w-48 shrink-0 phone:w-40"></span>
							<div class="relative flex-1">
								<div
									data-testid="playhead"
									class="absolute top-0 bottom-0 w-px bg-primary"
									style="left: {percentOf(animationState.progress)}"
								>
									<!-- The only grabbable part of the playhead: a handle spanning the ruler
									band (h-7), and staying there with it, so it never covers the keyframe
									lanes/diamonds below. The 1px line itself stays pointer-events-none. -->
									<button
										type="button"
										data-testid="playhead-handle"
										role="slider"
										aria-label={m.timeline_scrub_playhead()}
										aria-valuemin={0}
										aria-valuemax={animationState.durationSec}
										aria-valuenow={currentSec}
										aria-valuetext={formatTimecode(currentSec, animationState.fps)}
										onkeydown={onPlayheadKey}
										class="pointer-events-auto sticky top-0 z-30 block h-7 w-3 -translate-x-1/2 cursor-grab touch:h-11"
										use:draggable={{
											onStart: (e) => {
												e.stopPropagation();
												scrubTo(playheadTimeFromClientX(e.clientX, e.shiftKey));
											},
											onMove: (e) => scrubTo(playheadTimeFromClientX(e.clientX, e.shiftKey))
										}}
									>
										<span class="absolute top-0 left-1/2 h-full w-px bg-primary"></span>
										<span
											class="absolute top-0 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 rounded-sm bg-primary"
										></span>
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
				<!-- Out of the zoomed stage, so it stays in sight. Its room is there also with nothing
				chosen: a row must not go under it, nor its buttons under the pointer, at a press. -->
				<div class="@container h-10 shrink-0 touch:h-19">
					{#if selected}
						<div data-testid="timeline-inspector" class="flex items-end gap-3 phone:gap-2">
							<div class="w-56 min-w-0">
								<SliderField
									label={m.timeline_value()}
									value={selected.kf.value}
									min={selected.param.min}
									max={selected.param.max}
									step={selected.param.step}
									unit={selected.param.unit}
									onchange={setValueOf(selected.param, selected.kf.id)}
									testid="timeline-value"
								/>
							</div>
							<select
								aria-label={m.timeline_interp_aria()}
								class="h-7 shrink-0 rounded border bg-background py-1 text-xs"
								value={selected.kf.interp}
								onchange={(e) => setSelectedInterp((e.target as HTMLSelectElement).value)}
							>
								<option value="linear">{m.timeline_interp_linear()}</option>
								<option value="bezier">{m.timeline_interp_bezier()}</option>
								<option value="hold">{m.timeline_interp_hold()}</option>
							</select>
							<Button
								variant="ghost"
								size="sm"
								class="touch:min-w-11"
								title={m.timeline_delete_keyframe()}
								onclick={deleteSelected}
							>
								<Trash size={14} aria-hidden="true" />
								<span class="@max-lg:sr-only">{m.timeline_delete_keyframe()}</span>
							</Button>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</section>
