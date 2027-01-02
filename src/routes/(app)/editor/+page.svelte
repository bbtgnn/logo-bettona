<script lang="ts">
	import ColorsSection from '$lib/components/ColorsSection.svelte';
	import CurveChooser from '$lib/components/CurveChooser.svelte';
	import CurveEditorPanel from '$lib/components/CurveEditorPanel.svelte';
	import MarkSection from '$lib/components/MarkSection.svelte';
	import RingValues from '$lib/components/RingValues.svelte';
	import SidebarCollapsible from '$lib/components/SidebarCollapsible.svelte';
	import WorkList from '$lib/components/WorkList.svelte';
	import { addRingButton, keepFocus, wholeMark } from '$lib/components/return-focus';
	import { onDestroy } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import { composition } from '$lib/state/composition';
	import { editPoints, selectRing, selection, target } from '$lib/state/selection.svelte';

	const where = $derived(target());
	const editingRingId = $derived(selection.editing ? selection.selectedId : null);
	// The editor does not wait here for who comes back from elsewhere.
	onDestroy(() => editPoints(false));

	// Escape lets go of the ring, so the whole mark shows again. A field or menu that handles
	// Escape itself keeps it; the points editor closes, and its ring is still the one in use.
	function handleKeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || editingRingId) return;
		const field = (e.target as HTMLElement | null)?.closest(
			'input, textarea, select, [contenteditable="true"]'
		);
		if (field) return;
		keepFocus(wholeMark, addRingButton);
		selectRing(null);
	}
</script>

<svelte:head><title>{m.editor_page_title()}</title></svelte:head>
<svelte:window onkeydown={handleKeydown} />

<WorkList />

{#if where}
	<CurveChooser target={where} onedit={() => editPoints(true)} />
	{#if where.kind === 'existing'}
		<SidebarCollapsible>
			{#snippet trigger()}{m.ring_values_title()}{/snippet}
			{#snippet content()}
				<RingValues ring={composition.rings[where.index]} index={where.index} />
			{/snippet}
		</SidebarCollapsible>
	{/if}
{:else}
	<MarkSection />
	<ColorsSection />
{/if}

<!-- Anew for each ring: what it keeps of one is not for the next. -->
{#key editingRingId}
	{#if editingRingId}
		<CurveEditorPanel ringId={editingRingId} onclose={() => editPoints(false)} />
	{/if}
{/key}
