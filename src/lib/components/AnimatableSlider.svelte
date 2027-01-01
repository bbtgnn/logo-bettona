<script lang="ts">
	import { Timer } from 'phosphor-svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { animateParam, changeParam } from '$lib/state/animation';
	import { allowedValue, type AnimatableParam } from '$lib/state/animatable-params';
	import { m } from '$lib/paraglide/messages';
	import AnimatedNote from './AnimatedNote.svelte';
	import AnimatedTag from './AnimatedTag.svelte';
	import SliderField from './SliderField.svelte';

	/** Without `animatable` there is no stopwatch: the param is animated from the timeline. */
	let { param, animatable = true }: { param: AnimatableParam; animatable?: boolean } = $props();

	const id = $props.id();
	// While it plays, a ring's param is a new object at every frame: taken one by one, what did
	// not change (all but the value) is not drawn again.
	const { id: paramId, label, min, max, step, unit } = $derived(param);
	const shortLabel = $derived(param.paramName ?? param.label);
	/** Two decimals: between two keyframes a value has as many as it can. */
	const value = $derived(Number(param.get().toFixed(2)));
	const armed = $derived(keyframes.tracks[paramId]?.enabled ?? false);
	/** Changed here, but the timeline's: the slider says what that means. */
	const elsewhere = $derived(armed && !animatable);

	function change(next: number): number {
		const kept = allowedValue(param, next);
		changeParam(param, kept);
		return kept;
	}

	function toggle() {
		if (armed) keyframes.setTrackEnabled(param.id, false);
		else animateParam(param);
	}
</script>

{#snippet stopwatch()}
	<Button
		variant={armed ? 'default' : 'outline'}
		size="icon-xs"
		aria-label={m.editor_animate_param({ label })}
		aria-pressed={armed}
		title={armed ? m.editor_unanimate_this_param() : m.editor_animate_this_param()}
		onclick={toggle}
	>
		<Timer size={14} />
	</Button>
{/snippet}

{#snippet tag()}
	<AnimatedTag />
{/snippet}

{#snippet note()}
	<AnimatedNote id="{id}-note" />
{/snippet}

<SliderField
	label={shortLabel}
	name={label}
	{value}
	{min}
	{max}
	{step}
	{unit}
	onchange={change}
	describedby={elsewhere ? `${id}-note` : undefined}
	before={animatable ? stopwatch : undefined}
	adornment={elsewhere ? tag : undefined}
	after={elsewhere ? note : undefined}
	testid="param-{paramId}"
/>
