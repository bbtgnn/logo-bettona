<script lang="ts">
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { animateParam, changeParam } from '$lib/state/animation';
	import { m } from '$lib/paraglide/messages';
	import AnimatedNote from './AnimatedNote.svelte';
	import AnimatedTag from './AnimatedTag.svelte';
	import type { AnimatableParam } from '$lib/state/animatable-params';

	/** Without `animatable` there is no stopwatch: the param is animated from the timeline. */
	let { param, animatable = true }: { param: AnimatableParam; animatable?: boolean } = $props();

	const armed = $derived(keyframes.tracks[param.id]?.enabled ?? false);
	/** Changed here, but the timeline's: the slider says what that means. */
	const elsewhere = $derived(armed && !animatable);

	function toggle() {
		if (armed) keyframes.setTrackEnabled(param.id, false);
		else animateParam(param);
	}
</script>

<div class="flex flex-col gap-1">
	<div class="flex items-center gap-2">
		{#if animatable}
			<button
				type="button"
				aria-label={m.editor_animate_param({ label: param.label })}
				aria-pressed={armed}
				title={m.editor_animate_this_param()}
				class="grid size-6 shrink-0 place-items-center rounded text-xs touch:size-11 {armed
					? 'bg-primary text-primary-foreground'
					: 'bg-muted text-muted-foreground'}"
				onclick={toggle}
			>
				⏱
			</button>
		{/if}
		<!-- Plain span (NOT a <label for>) so the input's accessible name is the aria-label
		     EXACTLY (param.label), with no value text appended. Keeps exact-match label
		     queries unambiguous against the "Anima {label}" stopwatch button. -->
		<span class="text-xs">
			{param.paramName ?? param.label} ({Number(param.get().toFixed(2))})
		</span>
		{#if elsewhere}
			<AnimatedTag />
		{/if}
	</div>
	<input
		id="k-{param.id}"
		aria-label={param.label}
		aria-describedby={elsewhere ? `k-${param.id}-note` : undefined}
		type="range"
		min={param.min}
		max={param.max}
		step={param.step}
		value={param.get()}
		oninput={(e) => changeParam(param, Number((e.target as HTMLInputElement).value))}
	/>
	{#if elsewhere}
		<AnimatedNote id="k-{param.id}-note" />
	{/if}
</div>
