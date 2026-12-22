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
	import { m } from '$lib/paraglide/messages';

	let dragFromIndex: number | null = null;
	/** The ring whose shape is open in the editor panel: one at a time. */
	let editingRingId = $state<string | null>(null);

	function handleDragStart(index: number) {
		return (e: DragEvent) => {
			dragFromIndex = index;
			e.dataTransfer?.setData('text/plain', String(index));
		};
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

<MarkSection />

<SidebarCollapsible>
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
			<div class="space-y-0.5">
				{#each composition.rings as ring, i (ring.id)}
					<RingEditor
						{ring}
						index={i}
						ondragstart={handleDragStart(i)}
						ondragover={handleDragOver}
						ondrop={handleDrop(i)}
						onedit={(id) => (editingRingId = id)}
					/>
				{/each}
			</div>
		{/if}
		<!-- Rings are born from a curve: adding one starts in Tracciati. -->
		<Button
			variant="ghost"
			size="sm"
			class="w-full justify-start text-muted-foreground"
			onclick={() => goto(resolve('/paths'))}
			data-testid="rings-add"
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
