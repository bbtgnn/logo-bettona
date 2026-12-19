<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { CaretDown, CaretRight, Copy, Trash, DotsSixVertical } from 'phosphor-svelte';
	import {
		updateRing,
		renameRing,
		setRingExpanded,
		isRingExpanded,
		colorMode,
		duplicateRing,
		setRingIncrementOverride,
		setRingCopiesOverride,
		setRingHeightOverride,
		composition
	} from '$lib/state/composition';
	import { removeRing } from '$lib/state/animation';
	import { applyCurveToRing } from '$lib/state/curve-actions';
	import { findCurve, type RingCurveError } from '$lib/state/curve-links';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { ringLabel } from '$lib/state/ring-label';
	import { resolveRingCopies } from '$lib/geometry/ring-copies';
	import { m } from '$lib/paraglide/messages';
	import { ringPathErrorText } from './ring-path-error';
	import LibraryPickerSheet from './LibraryPickerSheet.svelte';
	import RingCurveInfo from './RingCurveInfo.svelte';
	import InheritableControl from './InheritableControl.svelte';
	import type { PathLibraryEntry, Ring } from '$lib/types';

	let {
		ring,
		index,
		ondragstart,
		ondragover,
		ondrop,
		onedit
	}: {
		ring: Ring;
		index: number;
		/** Opens the points editor of the ring's shape (by ring id), in the page's panel. */
		onedit?: (ringId: string) => void;
		ondragstart?: (e: DragEvent) => void;
		ondragover?: (e: DragEvent) => void;
		ondrop?: (e: DragEvent) => void;
	} = $props();

	const hasShape = $derived(findCurve(ring.curveId) !== null);

	let open = $state(false);
	let libraryOpen = $state(false);
	let libraryApplyError = $state<RingCurveError | null>(null);

	function deleteRing() {
		const name = ringLabel(ring, index);
		deleteWithUndo(m.toast_ring_deleted({ name }), () => removeRing(index));
	}

	function handleApplyFromLibrary(entry: PathLibraryEntry) {
		libraryApplyError = applyCurveToRing(index, 'shape', entry.id);
	}

	$effect(() => {
		open = isRingExpanded(index);
	});
</script>

{#snippet shapeActions()}
	<Button
		variant="outline"
		size="sm"
		onclick={() => (libraryOpen = true)}
		data-testid="ring-shape-change-{index}"
	>
		{m.curve_change()}
	</Button>
	{#if hasShape}
		<Button
			variant="outline"
			size="sm"
			onclick={() => onedit?.(ring.id)}
			data-testid="ring-shape-edit-{index}"
		>
			{m.curve_edit()}
		</Button>
	{/if}
{/snippet}

<div
	class="mb-2 rounded border bg-background"
	draggable="true"
	role="listitem"
	{ondragstart}
	{ondragover}
	{ondrop}
>
	<Collapsible.Collapsible bind:open onOpenChange={(v) => setRingExpanded(index, v)}>
		<div class="flex items-center gap-1 px-2 py-1.5">
			<button
				class="cursor-grab text-muted-foreground hover:text-foreground"
				aria-label={m.editor_ring_drag()}
			>
				<DotsSixVertical size={16} />
			</button>
			<Collapsible.CollapsibleTrigger
				class="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium hover:text-foreground"
			>
				{#if open}
					<CaretDown size={14} class="shrink-0" />
				{:else}
					<CaretRight size={14} class="shrink-0" />
				{/if}
				<span class="min-w-0 truncate" title={ringLabel(ring, index)}>{ringLabel(ring, index)}</span
				>
			</Collapsible.CollapsibleTrigger>
			<Button
				variant="ghost"
				size="icon"
				class="h-6 w-6 text-muted-foreground hover:text-foreground"
				onclick={() => duplicateRing(index)}
				aria-label={m.editor_ring_duplicate()}
				data-testid="ring-duplicate-{index}"
			>
				<Copy size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon"
				class="h-6 w-6 text-muted-foreground hover:text-destructive"
				onclick={deleteRing}
				aria-label={m.editor_ring_delete()}
				data-testid="ring-delete-{index}"
			>
				<Trash size={14} />
			</Button>
		</div>

		<Collapsible.CollapsibleContent class="space-y-3 px-3 pb-3">
			<div class="flex flex-col gap-1">
				<Label for="ring-name-{index}" class="text-xs">{m.editor_ring_name()}</Label>
				<Input
					id="ring-name-{index}"
					type="text"
					value={ring.name ?? ''}
					placeholder={m.editor_ring_label({ index: index + 1 })}
					oninput={(e) => renameRing(index, (e.target as HTMLInputElement).value)}
					data-testid="ring-name-{index}"
				/>
			</div>

			{#if hasShape}
				<RingCurveInfo {ring} {index} actions={shapeActions} />
			{:else}
				<div class="flex flex-col gap-1.5">
					<p class="text-xs">
						<span class="text-muted-foreground">{m.curve_in_use_label()}</span>
						{m.curve_none()}
					</p>
					<div>{@render shapeActions()}</div>
				</div>
			{/if}

			{#if libraryApplyError}
				<p class="text-xs text-destructive" data-testid="ring-library-apply-error-{index}">
					{ringPathErrorText(libraryApplyError)}
				</p>
			{/if}

			<LibraryPickerSheet
				bind:open={libraryOpen}
				currentId={ring.curveId}
				copies={resolveRingCopies(ring, composition.copies)}
				onapply={handleApplyFromLibrary}
			/>

			<InheritableControl
				label={m.mark_ring_height()}
				inherited={composition.ringHeight}
				override={ring.ringHeightOverride}
				min={0.02}
				max={1}
				step={0.01}
				decimals={2}
				onchange={(v) => setRingHeightOverride(index, v)}
				onreset={() => setRingHeightOverride(index, null)}
				testid="ring-height-{index}"
			/>

			<InheritableControl
				label={m.editor_copies()}
				inherited={composition.copies}
				override={ring.copiesOverride}
				min={1}
				max={24}
				step={1}
				onchange={(v) => setRingCopiesOverride(index, v)}
				onreset={() => setRingCopiesOverride(index, null)}
				testid="ring-copies-{index}"
			/>

			<!-- The innermost ring sits at the base radius: it has no spacing. -->
			{#if index > 0}
				<InheritableControl
					label={m.mark_spacing()}
					inherited={composition.ringIncrement}
					override={ring.incrementOverride}
					min={0}
					max={10}
					step={0.5}
					decimals={1}
					onchange={(v) => setRingIncrementOverride(index, v)}
					onreset={() => setRingIncrementOverride(index, null)}
					testid="ring-spacing-{index}"
				/>
			{/if}

			{#if colorMode.mode === 'manual'}
				<div class="flex flex-col gap-1">
					<Label for="color-{index}" class="text-xs">{m.editor_color()}</Label>
					<div class="flex items-center gap-2">
						<input
							id="color-{index}"
							type="color"
							value={ring.color}
							oninput={(e) => updateRing(index, { color: (e.target as HTMLInputElement).value })}
							class="h-8 w-8 cursor-pointer rounded border border-input bg-transparent p-0.5"
						/>
						<span class="font-mono text-xs text-muted-foreground">{ring.color}</span>
					</div>
				</div>
			{/if}
		</Collapsible.CollapsibleContent>
	</Collapsible.Collapsible>
</div>
