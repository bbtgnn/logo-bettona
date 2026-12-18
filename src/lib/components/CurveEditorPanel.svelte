<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { X } from 'phosphor-svelte';
	import CurveEditor from './CurveEditor.svelte';
	import { ringPathErrorText } from './ring-path-error';
	import { composition } from '$lib/state/composition';
	import { editRingCurveWithNotice } from '$lib/state/curve-actions';
	import { curveUses, findCurve, type RingCurveError } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { updateEntryGridOptions } from '$lib/state/path-library';
	import { ringNames } from '$lib/state/ring-label';
	import { m } from '$lib/paraglide/messages';
	import { DEFAULT_GRID_OPTIONS, type GridOptions, type Path } from '$lib/types';

	/**
	 * The points editor of a ring's starting shape, in a panel over the sidebar: the mark in
	 * the middle stays in view and follows the drag. The panel fills the sidebar's container
	 * (positioned, not fixed to the window), so it slides away and back with the sidebar. The ring is followed by id, so rings
	 * moving or going away never swap its panel.
	 */
	let { ringId, onclose }: { ringId: string; onclose: () => void } = $props();

	const index = $derived(composition.rings.findIndex((r) => r.id === ringId));
	const ring = $derived(composition.rings[index]);
	const curve = $derived(findCurve(ring?.curveId ?? null));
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
		error = editRingCurveWithNotice(index, 'shape', path);
		const now = findCurve(ring?.curveId ?? null);
		if (fromBase && now && !now.builtin) updateEntryGridOptions(now.id, baseGrid);
	}

	const id = $props.id();
	// The button that opened the panel gets the focus back when it closes.
	const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	function close() {
		if (opener?.isConnected) opener.focus();
		onclose();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
	}
</script>

<svelte:window {onkeydown} />

<!-- A ring deleted or undone away takes its panel with it. -->
{#if ring}
	<aside
		class="absolute inset-0 z-40 flex flex-col gap-3 overflow-y-auto bg-background p-4"
		aria-labelledby="{id}-title"
		data-testid="curve-editor-panel"
	>
		<div class="flex items-start gap-2">
			<div class="min-w-0 flex-1">
				<h2
					id="{id}-title"
					class="text-sm font-semibold outline-none"
					tabindex="-1"
					{@attach (heading) => heading.focus()}
				>
					{curve ? m.curve_panel_title({ name: curveName(curve) }) : m.curve_none()}
				</h2>
				<p class="text-xs text-muted-foreground">{ringTitle}</p>
			</div>
			<Button
				variant="ghost"
				size="icon"
				class="h-7 w-7"
				aria-label={m.curve_panel_done()}
				onclick={close}
			>
				<X size={14} />
			</Button>
		</div>

		{#if curve?.builtin}
			<p class="rounded border bg-muted/40 p-2 text-xs">{m.curve_panel_base()}</p>
		{:else if otherRings}
			<p class="rounded border bg-muted/40 p-2 text-xs">
				{m.curve_panel_shared({ rings: otherRings })}
			</p>
		{/if}

		<CurveEditor
			templatePath={curve?.path ?? null}
			onchange={edit}
			{gridOptions}
			ongridoptionschange={setGridOptions}
			size={360}
		/>

		{#if error}
			<p class="text-xs text-destructive">{ringPathErrorText(error)}</p>
		{/if}

		<Button class="self-end" data-testid="curve-editor-panel-done" onclick={close}>
			{m.curve_panel_done()}
		</Button>
	</aside>
{/if}
