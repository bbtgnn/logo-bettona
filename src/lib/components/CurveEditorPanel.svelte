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
	import { DEFAULT_GRID_OPTIONS, type Path } from '$lib/types';

	/**
	 * The points editor of a ring's starting shape, in a panel over the sidebar: the mark in
	 * the middle stays in view and follows the drag. The ring is followed by id, so rings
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

	/** "Ring 2 “Petali”" for a named ring, "Ring 2" for one without a name. */
	const ringTitle = $derived.by(() => {
		const name = ring?.name?.trim();
		return name
			? m.apply_ring_named({ index: index + 1, name })
			: m.editor_ring_label({ index: index + 1 });
	});

	function edit(path: Path) {
		error = editRingCurveWithNotice(index, 'shape', path);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onclose();
	}
</script>

<svelte:window {onkeydown} />

<!-- A ring deleted or undone away takes its panel with it. -->
{#if ring}
	<aside
		class="fixed inset-y-0 left-0 z-40 flex w-(--sidebar-width) flex-col gap-3 overflow-y-auto border-r bg-background p-4 shadow-lg"
		aria-label={curve ? m.curve_panel_title({ name: curveName(curve) }) : m.curve_none()}
		data-testid="curve-editor-panel"
	>
		<div class="flex items-start gap-2">
			<div class="min-w-0 flex-1">
				<h2 class="text-sm font-semibold">
					{curve ? m.curve_panel_title({ name: curveName(curve) }) : m.curve_none()}
				</h2>
				<p class="text-xs text-muted-foreground">{ringTitle}</p>
			</div>
			<Button
				variant="ghost"
				size="icon"
				class="h-7 w-7"
				aria-label={m.curve_panel_done()}
				onclick={onclose}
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
			gridOptions={curve?.gridOptions ?? DEFAULT_GRID_OPTIONS}
			ongridoptionschange={(o) => curve && updateEntryGridOptions(curve.id, o)}
			size={360}
		/>

		{#if error}
			<p class="text-xs text-destructive">{ringPathErrorText(error)}</p>
		{/if}

		<Button class="self-end" data-testid="curve-editor-panel-done" onclick={onclose}>
			{m.curve_panel_done()}
		</Button>
	</aside>
{/if}
