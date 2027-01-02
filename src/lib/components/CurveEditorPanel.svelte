<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { untrack } from 'svelte';
	import CurveEditor from './CurveEditor.svelte';
	import { coverOthers } from '$lib/actions/cover-others';
	import { editPointsButton, focusSoon, returnFocus } from './return-focus';
	import { ringPathErrorText } from './ring-path-error';
	import { composition } from '$lib/state/composition';
	import { editRingCurveWithNotice } from '$lib/state/curve-actions';
	import {
		curveUses,
		detachRingCurve,
		findCurve,
		type CurveSlot,
		type RingCurveError
	} from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { updateEntryGridOptions } from '$lib/state/path-library';
	import { ringNames } from '$lib/state/ring-label';
	import { showArrivalOf } from '$lib/state/selection.svelte';
	import { m } from '$lib/paraglide/messages';
	import { DEFAULT_GRID_OPTIONS, type GridOptions, type Path } from '$lib/types';

	/**
	 * The points editor of a ring's starting or arrival shape, over the section's panel: the mark
	 * in the middle stays in view and follows the drag. It fills the `aside` of AppShell
	 * (positioned, not fixed to the window), so it goes away and comes back with it. The ring is
	 * followed by id, so rings moving or going away never swap its panel.
	 */
	let {
		ringId,
		slot = 'shape',
		onclose
	}: { ringId: string; slot?: CurveSlot; onclose: () => void } = $props();

	const index = $derived(composition.rings.findIndex((r) => r.id === ringId));
	const ring = $derived(composition.rings[index]);
	const curve = $derived(
		findCurve((slot === 'shape' ? ring?.curveId : ring?.arrivalCurveId) ?? null)
	);
	// Deleted or undone away: the ring, or the arrival shape in the editor.
	const gone = $derived(!ring || (slot === 'arrival' && !curve));
	// Not a base curve: its first edit makes a copy for the arrival shape only.
	const inBothShapes = $derived(
		slot === 'arrival' && !curve?.builtin && ring?.curveId === ring?.arrivalCurveId
	);
	const otherRings = $derived(
		curve
			? ringNames(
					composition.rings,
					curveUses(curve.id)
						.map((use) => use.index)
						.filter((i) => i !== index)
				)
			: ''
	);
	/** `shared`: the ring can have a curve of its own. */
	type Note = { text: string; shared?: boolean };
	const notes = $derived.by(() => {
		const list: Note[] = [];
		if (curve?.builtin) list.push({ text: m.curve_panel_base() });
		else if (otherRings)
			list.push({ text: m.curve_panel_shared({ rings: otherRings }), shared: true });
		if (inBothShapes) list.push({ text: m.curve_panel_both() });
		return list;
	});
	// During a drag, the notes there were at its start. They are above the canvas: one that goes
	// away, as at the first edit of a base curve, would move it under the pointer, and the point
	// with it.
	let heldNotes = $state.raw<Note[] | null>(null);
	let error = $state<RingCurveError | null>(null);

	// A base curve keeps no options of its own: they live here until the first edit makes
	// the ring's copy, which takes them.
	let baseGrid = $state<GridOptions>({ ...DEFAULT_GRID_OPTIONS });
	const gridOptions = $derived(
		curve?.builtin ? baseGrid : (curve?.gridOptions ?? DEFAULT_GRID_OPTIONS)
	);

	function setGridOptions(options: GridOptions) {
		if (!curve) return;
		if (curve.builtin) baseGrid = options;
		else updateEntryGridOptions(curve.id, options);
	}

	/** "Ring 2 “Petali”" for a named ring, "Ring 2" for one without a name. */
	const ringTitle = $derived.by(() => {
		const name = ring?.name?.trim();
		return name
			? m.apply_ring_named({ index: index + 1, name })
			: m.editor_ring_label({ index: index + 1 });
	});

	function edit(path: Path) {
		const fromBase = curve?.builtin === true;
		error = editRingCurveWithNotice(index, slot, path);
		if (fromBase && curve && !curve.builtin) {
			updateEntryGridOptions(curve.id, baseGrid);
			// The frame went with the copy: after Undo the base curve is fitted as before.
			baseGrid = { ...baseGrid, frame: undefined };
		}
	}

	const id = $props.id();
	// The button that opened the panel gets the focus back when it closes.
	const opener = document.activeElement;

	let panel = $state<HTMLElement>();
	let heading = $state<HTMLElement>();

	function detach() {
		detachRingCurve(index, slot);
		focusSoon(() => heading); // the button goes away
	}

	function close() {
		const ring = ringId; // gone from here once closed
		// Opened by a press on a ring of the mark, it goes back to the button of that ring.
		const place = opener === document.body ? editPointsButton() || null : opener;
		onclose();
		// The opener is under this panel: it takes the focus only when the panel is no more.
		returnFocus(place, ring);
	}

	$effect(() => {
		if (gone) untrack(close);
	});

	// While stopped the canvas shows the arrival shape, or the drag would change nothing in sight.
	$effect(() => {
		if (slot !== 'arrival') return;
		showArrivalOf(ringId);
		return () => showArrivalOf(null);
	});

	function onkeydown(e: KeyboardEvent) {
		// Hidden with the panel of the section, or under something else, it is not the one meant.
		if (e.key === 'Escape' && !panel?.closest('[inert]')) close();
	}
</script>

<svelte:window {onkeydown} />

<!-- What is gone takes its panel with it. -->
{#if !gone}
	<aside
		bind:this={panel}
		{@attach coverOthers}
		class="absolute inset-0 z-40 flex flex-col gap-3 overflow-y-auto bg-background p-4 phone:gap-2"
		aria-labelledby="{id}-title"
		data-points-editor
		data-testid="curve-editor-panel"
	>
		<div class="flex items-start gap-2">
			<div class="min-w-0 flex-1">
				<h2
					id="{id}-title"
					class="text-sm font-medium outline-none"
					bind:this={heading}
					tabindex="-1"
					{@attach (heading) => heading.focus()}
				>
					{curve ? m.curve_panel_title({ name: curveName(curve) }) : m.curve_none()}
				</h2>
				<p class="text-xs text-muted-foreground">{ringTitle}</p>
			</div>
			<Button class="shrink-0" data-testid="curve-editor-panel-done" onclick={close}>
				{m.curve_panel_done()}
			</Button>
		</div>

		{#each heldNotes ?? notes as { text, shared } (text)}
			<div class="flex flex-wrap items-center gap-2 rounded border bg-muted/40 p-2 text-xs">
				<p class="flex-1 basis-40">{text}</p>
				{#if shared}
					<Button
						variant="outline"
						size="sm"
						class="shrink-0"
						title={m.curve_detach_hint()}
						onclick={detach}
					>
						{m.curve_detach()}
					</Button>
				{/if}
			</div>
		{/each}

		<CurveEditor
			templatePath={curve?.path ?? null}
			onchange={edit}
			{gridOptions}
			ongridoptionschange={setGridOptions}
			ondragging={(dragging) => (heldNotes = dragging ? notes : null)}
			size={640}
		/>

		{#if slot === 'arrival'}
			<p class="text-xs text-muted-foreground">{m.curve_panel_arrival()}</p>
		{/if}

		{#if error}
			<p class="text-xs text-destructive">{ringPathErrorText(error)}</p>
		{/if}
	</aside>
{/if}
