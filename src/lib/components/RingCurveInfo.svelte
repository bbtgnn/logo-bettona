<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { composition } from '$lib/state/composition';
	import { curveUses, detachRingCurve, findCurve, type CurveSlot } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { ringLabel, ringNames } from '$lib/state/ring-label';
	import { m } from '$lib/paraglide/messages';
	import type { Ring } from '$lib/types';
	import type { Snippet } from 'svelte';
	import { focusSoon } from './return-focus';
	import PathThumbnail from './PathThumbnail.svelte';

	let {
		ring,
		index,
		curveSlot = 'shape',
		actions
	}: {
		ring: Ring;
		index: number;
		curveSlot?: CurveSlot;
		/** Buttons shown before "Make independent", e.g. Change and Edit in the ring card. */
		actions?: Snippet;
	} = $props();

	const testid = $derived(curveSlot === 'shape' ? 'ring' : 'morph');
	const curve = $derived(findCurve(curveSlot === 'shape' ? ring.curveId : ring.arrivalCurveId));
	const otherUses = $derived(
		curve ? curveUses(curve.id).filter((use) => use.index !== index || use.slot !== curveSlot) : []
	);
	const otherRings = $derived(
		ringNames(
			composition.rings,
			otherUses.map((use) => use.index).filter((i) => i !== index)
		)
	);
	const inBothShapes = $derived(otherUses.some((use) => use.index === index));
	const usedElsewhere = $derived(
		[
			otherRings && m.curve_also_used_by({ rings: otherRings }),
			inBothShapes && (curveSlot === 'shape' ? m.curve_also_arrival() : m.curve_also_start())
		]
			.filter(Boolean)
			.join(' · ')
	);

	const detachable = $derived(curve?.builtin || otherUses.length > 0);
	const id = $props.id();

	// Independent, the button goes off: the focus goes to the one before it.
	function detach(e: MouseEvent) {
		const before = (e.currentTarget as HTMLElement).previousElementSibling;
		detachRingCurve(index, curveSlot);
		focusSoon(() => before);
	}
</script>

{#if curve}
	<div class="flex flex-col gap-1.5" data-testid="{testid}-curve-info-{index}">
		<div class="flex items-center gap-2">
			<span
				class="flex size-7 shrink-0 items-center justify-center rounded border bg-muted/40"
				data-testid="{testid}-curve-thumbnail-{index}"
			>
				<PathThumbnail path={curve.path} size={24} />
			</span>
			<p class="min-w-0 flex-1 text-xs break-words">
				<span class="text-muted-foreground">
					{curveSlot === 'shape' ? m.curve_in_use_label() : m.curve_arrival_label()}
				</span>
				{curveName(curve)}
				{#if usedElsewhere}
					<span class="text-muted-foreground">· {usedElsewhere}</span>
				{/if}
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			{@render actions?.()}
			<Button
				variant="outline"
				size="sm"
				aria-label="{m.curve_detach()} · {ringLabel(ring, index)}"
				aria-describedby={detachable ? `${id}-detach` : undefined}
				disabled={!detachable}
				onclick={detach}
				data-testid="{testid}-detach-{index}"
			>
				{m.curve_detach()}
			</Button>
		</div>
		{#if detachable}
			<p id="{id}-detach" class="text-xs text-muted-foreground">{m.curve_detach_hint()}</p>
		{/if}
	</div>
{/if}
