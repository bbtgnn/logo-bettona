<script lang="ts">
	import MarkSection from '$lib/components/MarkSection.svelte';
	import RingEditor from '$lib/components/RingEditor.svelte';
	import ColorsSection from '$lib/components/ColorsSection.svelte';
	import SidebarCollapsible from '$lib/components/SidebarCollapsible.svelte';
	import CurveEditorPanel from '$lib/components/CurveEditorPanel.svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Plus } from 'phosphor-svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { composition, reorderRings } from '$lib/state/composition';
	import { findCurve } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { history } from '$lib/state/history.svelte';
	import { ringLabelWithCurve } from '$lib/state/ring-label';
	import { m } from '$lib/paraglide/messages';
	import { selectRing, selection } from '$lib/state/selection.svelte';

	let dragFromIndex: number | null = null;
	/** The ring whose shape is open in the editor panel: one at a time. */
	let editingRingId = $state<string | null>(null);

	// Like the other sections, Rings is open at each visit.
	selection.ringsOpen = true;

	const order = $derived(composition.rings.map((ring) => ring.id).join());
	/** Where the ring moved without the mouse is now, for a screen reader. */
	let moved = $state.raw({ text: '', order: '' });

	function moveRing(from: number, to: number) {
		// Each move is a step of Undo, however quick.
		history.commit();
		reorderRings(from, to);
		const ring = composition.rings[to];
		const curve = findCurve(ring.curveId);
		const text = m.editor_ring_moved({
			name: ringLabelWithCurve(ring, to, curve && curveName(curve)),
			n: to + 1,
			total: composition.rings.length
		});
		moved = { text, order };
	}

	function handleDragStart(index: number) {
		return (e: DragEvent) => {
			dragFromIndex = index;
			e.dataTransfer?.setData('text/plain', String(index));
		};
	}

	// Escape lets go of the selected ring, so the whole mark shows again. A field, menu or
	// panel that handles Escape itself keeps it.
	function handleKeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
		selectRing(null);
	}

	function handleDragOver(e: DragEvent) {
		e.preventDefault();
	}

	function handleDrop(toIndex: number) {
		return (e: DragEvent) => {
			e.preventDefault();
			if (dragFromIndex !== null && dragFromIndex !== toIndex) {
				reorderRings(dragFromIndex, toIndex);
			}
			dragFromIndex = null;
		};
	}
</script>

<svelte:head><title>{m.editor_page_title()}</title></svelte:head>
<svelte:window onkeydown={handleKeydown} />

<MarkSection />

<SidebarCollapsible bind:open={selection.ringsOpen}>
	{#snippet trigger()}
		{m.editor_rings()}
		<span class="font-normal text-muted-foreground">({m.editor_rings_order()})</span>
	{/snippet}

	{#snippet content()}
		{#if composition.rings.length === 0}
			<p class="py-8 text-center text-xs text-muted-foreground">
				{m.editor_no_rings()}
			</p>
		{:else}
			<div class="space-y-0.5" role="list">
				{#each composition.rings as ring, i (ring.id)}
					<RingEditor
						{ring}
						index={i}
						last={i === composition.rings.length - 1}
						onmove={(to) => moveRing(i, to)}
						ondragstart={handleDragStart(i)}
						ondragover={handleDragOver}
						ondrop={handleDrop(i)}
						onedit={(id) => (editingRingId = id)}
					/>
				{/each}
			</div>
		{/if}
		<!-- Always there, for a screen reader to notice what appears in it. -->
		<p role="status" class="sr-only">
			<!-- Gone when it is no longer true, as after Undo; new at each move, or the same words
			     would not be read again. -->
			{#key moved}
				{#if moved.order === order}<span>{moved.text}</span>{/if}
			{/key}
		</p>
		<!-- Rings are born from a curve: adding one starts in Tracciati. -->
		<Button
			variant="ghost"
			size="sm"
			class="w-full justify-start text-muted-foreground"
			onclick={() => goto(resolve('/paths'))}
			data-testid="rings-add"
			data-add-ring
		>
			<Plus size={14} />
			{m.editor_ring_add()}
		</Button>
	{/snippet}
</SidebarCollapsible>

<ColorsSection />

{#if editingRingId}
	<CurveEditorPanel ringId={editingRingId} onclose={() => (editingRingId = null)} />
{/if}
