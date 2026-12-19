<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { Slider } from '$lib/shadcn/ui/slider/index.js';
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
	import { resolveRingHeight } from '$lib/geometry/ring-height';
	import { m } from '$lib/paraglide/messages';
	import { ringPathErrorText } from './ring-path-error';
	import LibraryPickerSheet from './LibraryPickerSheet.svelte';
	import RingCurveInfo from './RingCurveInfo.svelte';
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

			<div class="flex flex-col gap-2">
				<Label class="text-xs"
					>{m.editor_ring_height()}
					<span class="text-muted-foreground"
						>{resolveRingHeight(ring, composition.ringHeight).toFixed(2)}</span
					></Label
				>
				<Slider
					type="single"
					min={0}
					max={1}
					step={0.01}
					value={resolveRingHeight(ring, composition.ringHeight)}
					onValueChange={(v) => setRingHeightOverride(index, v)}
					data-testid="ring-height-{index}"
				/>
			</div>

			<div class="flex flex-col gap-1">
				<Label class="text-xs">{m.editor_copies()}</Label>
				<div class="flex items-center gap-2">
					<input
						id="copies-override-{index}"
						type="checkbox"
						data-testid="ring-copies-override-toggle-{index}"
						checked={ring.copiesOverride != null}
						onchange={(e) =>
							setRingCopiesOverride(
								index,
								(e.target as HTMLInputElement).checked ? composition.copies : null
							)}
					/>
					<Label for="copies-override-{index}" class="text-xs">{m.editor_copies_override()}</Label>
					{#if ring.copiesOverride != null}
						<Input
							type="number"
							min="1"
							class="w-20"
							data-testid="ring-copies-override-input-{index}"
							value={ring.copiesOverride}
							oninput={(e) =>
								setRingCopiesOverride(index, Number((e.target as HTMLInputElement).value))}
						/>
					{:else}
						<span class="text-xs text-muted-foreground">
							{m.editor_copies_global_hint({ value: composition.copies })}
						</span>
					{/if}
				</div>
			</div>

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

			{#if index > 0}
				<div class="flex flex-col gap-1">
					<Label class="text-xs">{m.editor_ring_increment()}</Label>
					<div class="flex items-center gap-2">
						<input
							id="increment-override-{index}"
							type="checkbox"
							data-testid="ring-increment-override-toggle-{index}"
							checked={ring.incrementOverride != null}
							onchange={(e) =>
								setRingIncrementOverride(
									index,
									(e.target as HTMLInputElement).checked ? composition.ringIncrement : null
								)}
						/>
						<Label for="increment-override-{index}" class="text-xs"
							>{m.editor_increment_override()}</Label
						>
						{#if ring.incrementOverride != null}
							<Input
								type="number"
								min="0"
								class="w-20"
								data-testid="ring-increment-override-input-{index}"
								value={ring.incrementOverride}
								oninput={(e) =>
									setRingIncrementOverride(index, Number((e.target as HTMLInputElement).value))}
							/>
						{:else}
							<span class="text-xs text-muted-foreground">
								{m.editor_increment_global_hint({ value: composition.ringIncrement })}
							</span>
						{/if}
					</div>
				</div>
			{/if}
		</Collapsible.CollapsibleContent>
	</Collapsible.Collapsible>
</div>
