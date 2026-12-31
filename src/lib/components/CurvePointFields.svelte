<script lang="ts">
	import { tick } from 'svelte';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import type { Pt } from '$lib/geometry/grid-snap';

	/** X and Y of the chosen point of a curve, in the units of its plane, with one decimal. */
	let { name, x, y, onchange }: { name: string; x: number; y: number; onchange: (to: Pt) => void } =
		$props();

	const shown = $derived({ x: String(tenths(x)), y: String(tenths(y)) });
	const tenths = (value: number) => Math.round(value * 10) / 10 || 0; // never "-0"

	type Axis = 'x' | 'y';
	type Field = HTMLInputElement;
	// What is being typed, and the point it is typed for: a press on another point chooses that
	// one before the field is left.
	let draft = $state.raw<{ axis: Axis; text: string; report: (value: number) => void } | null>(
		null
	);

	function type(axis: Axis, text: string) {
		const [point, send] = [{ x, y }, onchange];
		const report = draft?.report ?? ((value: number) => send({ ...point, [axis]: value }));
		draft = { axis, text, report };
	}

	async function commit(axis: Axis, field: Field) {
		if (!draft) return;
		const { text, report } = draft;
		draft = null;
		const value = Number(text);
		if (text.trim() !== '' && Number.isFinite(value)) report(value);
		// Where the value stays as it was, Svelte has nothing to change in the field.
		await tick();
		if (!draft && field.value !== shown[axis]) field.value = shown[axis];
	}

	function onkeydown(e: KeyboardEvent & { currentTarget: Field }, axis: Axis) {
		if (e.key === 'Enter') commit(axis, e.currentTarget);
		else if (e.key === 'Escape' && draft) {
			e.stopPropagation(); // it takes back what was typed, and closes nothing
			draft = null;
		}
	}
</script>

<div class="flex flex-col gap-1" role="group" aria-label={name} data-testid="curve-point-fields">
	<!-- Whole, also over the button beside: its number is at the end. -->
	<p class="text-xs whitespace-nowrap" aria-hidden="true">{name}</p>
	<div class="flex gap-2">
		{#each ['x', 'y'] as const as axis (axis)}
			<label class="flex items-center gap-1 text-xs">
				{axis.toUpperCase()}
				<Input
					type="number"
					step="any"
					value={draft?.axis === axis ? draft.text : shown[axis]}
					oninput={(e) => type(axis, e.currentTarget.value)}
					onchange={(e) => commit(axis, e.currentTarget)}
					onblur={(e) => commit(axis, e.currentTarget)}
					onkeydown={(e) => onkeydown(e, axis)}
					class="h-7 w-16 px-1.5 text-xs"
					data-testid="curve-point-{axis}"
				/>
			</label>
		{/each}
	</div>
</div>
