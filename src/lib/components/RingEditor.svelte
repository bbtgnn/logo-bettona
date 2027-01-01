<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import * as DropdownMenu from '$lib/shadcn/ui/dropdown-menu/index.js';
	import {
		ArrowDown,
		ArrowUp,
		CaretDown,
		CaretRight,
		Copy,
		Trash,
		DotsSixVertical,
		DotsThree
	} from 'phosphor-svelte';
	import { arrowOf } from '$lib/actions/arrow-keys';
	import {
		renameRing,
		setRingExpanded,
		isRingExpanded,
		setRingColorOverride,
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
	import { curveName } from '$lib/state/curve-name';
	import { curveBeside, ringLabel, ringLabelWithCurve } from '$lib/state/ring-label';
	import { resolveRingCopies } from '$lib/geometry/ring-copies';
	import { m } from '$lib/paraglide/messages';
	import { resolveRingColor } from '$lib/color/ring-color';
	import { ringExceptionCount } from '$lib/state/ring-exceptions';
	import { hoverRing, openRings, selectRing, selection } from '$lib/state/selection.svelte';
	import { ringPathErrorText } from './ring-path-error';
	import { addRingButton, focusSoon, ringTitle, stayOn } from './return-focus';
	import PathThumbnail from './PathThumbnail.svelte';
	import LibraryPickerSheet from './LibraryPickerSheet.svelte';
	import RingCurveInfo from './RingCurveInfo.svelte';
	import InheritableControl from './InheritableControl.svelte';
	import InheritableColor from './InheritableColor.svelte';
	import type { PathLibraryEntry, Ring } from '$lib/types';

	let {
		ring,
		index,
		last = false,
		onmove,
		ondragstart,
		ondragover,
		ondrop,
		onedit
	}: {
		ring: Ring;
		index: number;
		/** The outermost ring: it cannot move outwards. */
		last?: boolean;
		/** Moves the ring to another place, without the mouse. */
		onmove?: (to: number) => void;
		/** Opens the points editor of the ring's shape (by ring id), in the page's panel. */
		onedit?: (ringId: string) => void;
		ondragstart?: (e: DragEvent) => void;
		ondragover?: (e: DragEvent) => void;
		ondrop?: (e: DragEvent) => void;
	} = $props();

	const curve = $derived(findCurve(ring.curveId));
	const hasShape = $derived(curve !== null);
	const shapeName = $derived(curve && curveName(curve));
	const label = $derived(ringLabel(ring, index));
	const beside = $derived(curveBeside(ring, index, shapeName));
	const exceptions = $derived(ringExceptionCount(ring, index));
	const selected = $derived(selection.selectedId === ring.id);
	const hovered = $derived(selection.hoveredId === ring.id);

	let open = $derived(isRingExpanded(ring.id));
	let libraryOpen = $state(false);
	let libraryApplyError = $state<RingCurveError | null>(null);

	/** What was chosen in the menu moves the focus: the menu does not take it back to its button. */
	let focusMoves = false;

	function handleMenuClosed(e: Event) {
		if (focusMoves) e.preventDefault();
		focusMoves = false;
	}

	function deleteRing() {
		focusMoves = true;
		const name = ringLabelWithCurve(ring, index, shapeName);
		deleteWithUndo(m.toast_ring_deleted({ name }), () => removeRing(index));
		const near = composition.rings[index] ?? composition.rings.at(-1);
		focusSoon(near ? ringTitle(near.id) : addRingButton, addRingButton);
	}

	/** The copy goes right after this ring, or over it in the mark: it opens, to be told apart. */
	function duplicate() {
		const copy = duplicateRing(index);
		if (copy === null) return;
		focusMoves = true;
		openRings([copy]);
		focusSoon(ringTitle(copy));
	}

	// From the inside to the outside, as the list goes down.
	function moveWithArrows(e: KeyboardEvent & { currentTarget: HTMLElement }) {
		const arrow = arrowOf(e);
		if (!arrow || arrow.dy === 0) return;
		e.preventDefault(); // the panel does not scroll
		const to = index - arrow.dy;
		if (to < 0 || (last && to > index)) return;
		onmove?.(to);
		stayOn(e.currentTarget);
	}

	function handleApplyFromLibrary(entry: PathLibraryEntry) {
		libraryApplyError = applyCurveToRing(index, entry.id);
	}

	// Closing the selected ring's card is done with it: the whole mark shows again.
	function handleOpenChange(value: boolean) {
		setRingExpanded(ring.id, value);
		if (!value && selected) selectRing(null);
	}

	// A row removed under the pointer never gets its pointerleave.
	function releaseHoverOnRemove() {
		return () => {
			if (selection.hoveredId === ring.id) hoverRing(null);
		};
	}

	// A ring opened from elsewhere (the mark, an exception of Marchio) opens here: bring its
	// card into view, also when it was open already. The card's content takes its height some
	// time after it opens, so wait for it, or only the header shows.
	function revealWhenSelected(el: HTMLElement) {
		void selection.openings; // read, so that each opening from elsewhere runs this again
		if (!selected || !open) return;
		const observer = new ResizeObserver(() => {
			const content = el.querySelector('[data-slot="collapsible-content"]');
			if (!content || content.getBoundingClientRect().height === 0) return;
			el.scrollIntoView({ block: 'nearest' });
			observer.disconnect();
		});
		observer.observe(el);
		return () => observer.disconnect();
	}
</script>

{#snippet shapeActions()}
	<Button
		variant="outline"
		size="sm"
		aria-label="{m.curve_change()} · {label}"
		onclick={() => (libraryOpen = true)}
		data-testid="ring-shape-change-{index}"
	>
		{m.curve_change()}
	</Button>
	{#if hasShape}
		<Button
			variant="outline"
			size="sm"
			aria-label="{m.curve_edit()} · {label}"
			onclick={() => onedit?.(ring.id)}
			data-testid="ring-shape-edit-{index}"
		>
			{m.curve_edit()}
		</Button>
	{/if}
{/snippet}

<div
	{@attach revealWhenSelected}
	{@attach releaseHoverOnRemove}
	class={[
		'mb-2 rounded border bg-background',
		selected && 'border-foreground',
		// Pencil cannot be read on Pressed Paper: there every such text is Deep Ink.
		hovered && 'bg-muted [--muted-foreground:var(--foreground)]'
	]}
	draggable="true"
	role="listitem"
	aria-current={selected ? 'true' : undefined}
	data-hovered={hovered ? '' : undefined}
	data-testid="ring-row-{index}"
	{ondragstart}
	{ondragover}
	{ondrop}
	onpointerenter={(e) => {
		if (e.pointerType !== 'touch') hoverRing(ring.id);
	}}
	onpointerleave={() => hoverRing(null)}
>
	<Collapsible.Collapsible bind:open onOpenChange={handleOpenChange}>
		<div class="flex items-center gap-1 px-2 py-1.5 touch:gap-0 touch:p-0">
			<button
				type="button"
				onkeydown={moveWithArrows}
				class="relative z-10 -mx-1 grid size-6 shrink-0 cursor-grab place-items-center text-muted-foreground hover:text-foreground touch:mx-0 touch:-mr-2 touch:size-11"
				aria-label="{m.editor_ring_drag()} · {label}"
			>
				<DotsSixVertical size={16} />
			</button>
			<Collapsible.CollapsibleTrigger
				class="flex min-h-6 min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-medium hover:text-foreground touch:min-h-11"
				onclick={() => selectRing(ring.id)}
				data-ring-title={ring.id}
			>
				{#if open}
					<CaretDown size={14} class="shrink-0" />
				{:else}
					<CaretRight size={14} class="shrink-0" />
				{/if}
				{#if curve}
					<span class="shrink-0" data-testid="ring-thumb-{index}">
						<PathThumbnail path={curve.path} size={20} />
					</span>
				{:else}
					<span
						class="size-5 shrink-0 border border-dashed border-muted-foreground"
						aria-hidden="true"
						data-testid="ring-thumb-empty-{index}"
					></span>
				{/if}
				<!-- Where there is no room for both, the curve is the one that is cut. -->
				<span class={beside === null ? 'min-w-0 truncate' : 'shrink-0'} title={label}>
					{label}
				</span>
				{#if beside !== null}
					<span
						class="min-w-0 truncate font-normal text-muted-foreground"
						title={beside}
						data-testid="ring-curve-name-{index}"
					>
						{beside}
					</span>
				{/if}
			</Collapsible.CollapsibleTrigger>
			{#if exceptions > 0}
				<span
					class="shrink-0 text-xs text-muted-foreground tabular-nums touch:ml-1"
					role="img"
					aria-label={m.editor_ring_exceptions({ count: exceptions })}
					title={m.editor_ring_exceptions({ count: exceptions })}
					data-testid="ring-exceptions-{index}">*{exceptions}</span
				>
			{/if}
			<span
				class="size-3 shrink-0 rounded border border-input touch:ml-1"
				style:background-color={resolveRingColor(ring)}
				aria-hidden="true"
				data-color={resolveRingColor(ring)}
				data-testid="ring-swatch-{index}"
			></span>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class="inline-flex size-6 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground touch:size-11"
					aria-label="{m.editor_ring_actions()} · {label}"
					data-testid="ring-menu-{index}"
				>
					<DotsThree size={16} weight="bold" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-auto" onCloseAutoFocus={handleMenuClosed}>
					<DropdownMenu.Item onSelect={duplicate} data-testid="ring-duplicate-{index}">
						<Copy size={14} />
						{m.editor_ring_duplicate()}
					</DropdownMenu.Item>
					<DropdownMenu.Item
						disabled={index === 0}
						onSelect={() => onmove?.(index - 1)}
						data-testid="ring-inwards-{index}"
					>
						<ArrowUp size={14} />
						{m.editor_ring_inwards()}
					</DropdownMenu.Item>
					<DropdownMenu.Item
						disabled={last}
						onSelect={() => onmove?.(index + 1)}
						data-testid="ring-outwards-{index}"
					>
						<ArrowDown size={14} />
						{m.editor_ring_outwards()}
					</DropdownMenu.Item>
					<DropdownMenu.Item
						variant="destructive"
						onSelect={deleteRing}
						data-testid="ring-delete-{index}"
					>
						<Trash size={14} />
						{m.editor_ring_delete()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>

		<Collapsible.CollapsibleContent role="group" aria-label={label} class="space-y-3 px-3 pb-3">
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
					onchange={(v) => setRingIncrementOverride(index, v)}
					onreset={() => setRingIncrementOverride(index, null)}
					testid="ring-spacing-{index}"
				/>
			{/if}

			<InheritableColor
				label={m.editor_color()}
				inherited={ring.color}
				override={ring.colorOverride}
				onchange={(color) => setRingColorOverride(index, color)}
				onreset={() => setRingColorOverride(index, null)}
				testid="ring-color-{index}"
			/>
		</Collapsible.CollapsibleContent>
	</Collapsible.Collapsible>
</div>
