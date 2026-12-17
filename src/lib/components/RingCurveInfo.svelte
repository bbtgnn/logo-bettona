<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { composition } from '$lib/state/composition';
	import { curveUses, detachRingCurve, findCurve, type CurveSlot } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { ringNames } from '$lib/state/ring-label';
	import { m } from '$lib/paraglide/messages';
	import type { Ring } from '$lib/types';

	let {
		ring,
		index,
		curveSlot = 'shape'
	}: { ring: Ring; index: number; curveSlot?: CurveSlot } = $props();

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
</script>

{#if curve}
	<div class="flex items-center gap-2" data-testid="{testid}-curve-info-{index}">
		<p class="min-w-0 flex-1 text-xs break-words">
			<span class="text-muted-foreground">
				{curveSlot === 'shape' ? m.curve_in_use_label() : m.curve_arrival_label()}
			</span>
			{curveName(curve)}
			{#if usedElsewhere}
				<span class="text-muted-foreground">· {usedElsewhere}</span>
			{/if}
		</p>
		<Button
			variant="outline"
			size="sm"
			title={m.curve_detach_hint()}
			disabled={!curve.builtin && otherUses.length === 0}
			onclick={() => detachRingCurve(index, curveSlot)}
			data-testid="{testid}-detach-{index}"
		>
			{m.curve_detach()}
		</Button>
	</div>
{/if}
