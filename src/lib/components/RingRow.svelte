<script lang="ts">
	import * as DropdownMenu from '$lib/shadcn/ui/dropdown-menu/index.js';
	import { ArrowDown, ArrowUp, Copy, DotsSixVertical, DotsThree, Trash } from 'phosphor-svelte';
	import { arrowOf } from '$lib/actions/arrow-keys';
	import { resolveRingColor } from '$lib/color/ring-color';
	import { m } from '$lib/paraglide/messages';
	import { removeRing } from '$lib/state/animation';
	import { composition, duplicateRing } from '$lib/state/composition';
	import { findCurve } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { ringExceptionCount } from '$lib/state/ring-exceptions';
	import { curveBeside, ringLabel, ringLabelWithCurve } from '$lib/state/ring-label';
	import { hoverRing, openRing, selectRing, selection } from '$lib/state/selection.svelte';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import type { Ring } from '$lib/types';
	import { addRingButton, focusSoon, ringTitle, stayOn } from './return-focus';
	import PathThumbnail from './PathThumbnail.svelte';

	/** A ring in the list of Marchio: pressed, it is what the designer works on. */
	let {
		ring,
		index,
		last = false,
		dropLine = null,
		onmove,
		ondragstart,
		ondragover,
		ondrop,
		ondragend
	}: {
		ring: Ring;
		index: number;
		/** The outermost ring: it cannot move outwards. */
		last?: boolean;
		/** Where a dragged ring would go: before this one or after it. */
		dropLine?: 'before' | 'after' | null;
		/** Moves the ring to another place, without the mouse. */
		onmove?: (to: number) => void;
		ondragstart?: (e: DragEvent) => void;
		ondragover?: (e: DragEvent) => void;
		ondrop?: (e: DragEvent) => void;
		ondragend?: (e: DragEvent) => void;
	} = $props();

	const curve = $derived(findCurve(ring.curveId));
	const shapeName = $derived(curve && curveName(curve));
	const label = $derived(ringLabel(ring, index));
	const beside = $derived(curveBeside(ring, index, shapeName));
	const exceptions = $derived(ringExceptionCount(ring, index));
	const selected = $derived(selection.selectedId === ring.id);
	const hovered = $derived(selection.hoveredId === ring.id);

	/** What was chosen in the menu moves the focus: the menu does not take it back to its button. */
	let focusMoves = false;

	function handleMenuClosed(e: Event) {
		if (focusMoves) e.preventDefault();
		focusMoves = false;
	}

	function deleteRing() {
		focusMoves = true;
		const wasSelected = selected;
		const name = ringLabelWithCurve(ring, index, shapeName);
		deleteWithUndo(m.toast_ring_deleted({ name }), () => removeRing(index));
		const near = composition.rings[index] ?? composition.rings.at(-1);
		if (wasSelected) selectRing(near?.id ?? null);
		focusSoon(near ? ringTitle(near.id) : addRingButton, addRingButton);
	}

	/** The copy goes right after this ring, or over it in the mark: it is chosen, to be told apart. */
	function duplicate() {
		const copy = duplicateRing(index);
		if (copy === null) return;
		focusMoves = true;
		openRing(copy);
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

	// A row removed under the pointer never gets its pointerleave.
	function releaseHoverOnRemove() {
		return () => {
			if (selection.hoveredId === ring.id) hoverRing(null);
		};
	}

	/** A ring chosen from elsewhere (the mark, an exception of the sizes) is shown here too. */
	function revealWhenSelected(el: HTMLElement) {
		void selection.openings; // read, so that each opening from elsewhere runs this again
		if (selected) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}
</script>

<div
	{@attach revealWhenSelected}
	{@attach releaseHoverOnRemove}
	class={[
		'relative flex scroll-my-1 items-center gap-1 rounded border bg-background px-2 py-1 phone:shrink-0 touch:gap-0 touch:p-0',
		selected && 'border-foreground',
		// Pencil cannot be read on Pressed Paper: there every such text is Deep Ink.
		hovered && 'bg-muted [--muted-foreground:var(--foreground)]'
	]}
	draggable="true"
	role="listitem"
	data-hovered={hovered ? '' : undefined}
	data-testid="ring-row-{index}"
	{ondragstart}
	{ondragover}
	{ondrop}
	{ondragend}
	onpointerenter={(e) => {
		if (e.pointerType !== 'touch') hoverRing(ring.id);
	}}
	onpointerleave={() => hoverRing(null)}
>
	{#if dropLine}
		<!-- In the gap between two rows or, on a phone, beside the ring. -->
		<span
			aria-hidden="true"
			class={[
				'pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-primary phone:inset-x-auto phone:inset-y-0 phone:h-auto phone:w-0.5',
				dropLine === 'before'
					? '-top-[3px] phone:top-0 phone:-left-[3px]'
					: '-bottom-[3px] phone:-right-[3px] phone:bottom-0'
			]}
			data-testid="ring-drop-line"
		></span>
	{/if}
	<button
		type="button"
		onkeydown={moveWithArrows}
		class="relative z-10 -mx-1 grid size-6 shrink-0 cursor-grab place-items-center text-muted-foreground hover:text-foreground phone:hidden touch:mx-0 touch:-mr-2 touch:size-11"
		aria-label="{m.editor_ring_drag()} · {label}"
	>
		<DotsSixVertical size={16} />
	</button>
	<button
		type="button"
		class="flex min-h-6 min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-medium hover:text-foreground touch:min-h-11 phone:touch:px-2"
		aria-current={selected ? 'true' : undefined}
		onclick={() => selectRing(ring.id)}
		data-ring-title={ring.id}
	>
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
		<span
			class={['phone:max-w-40 phone:truncate', beside === null ? 'min-w-0 truncate' : 'shrink-0']}
			title={label}
		>
			{label}
		</span>
		{#if beside !== null}
			<span
				class="min-w-0 truncate font-normal text-muted-foreground phone:hidden"
				title={beside}
				data-testid="ring-curve-name-{index}"
			>
				{beside}
			</span>
		{/if}
	</button>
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
		class="size-3 shrink-0 rounded border border-input touch:ml-1 phone:touch:mr-2"
		style:background-color={resolveRingColor(ring)}
		aria-hidden="true"
		data-color={resolveRingColor(ring)}
		data-testid="ring-swatch-{index}"
	></span>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger
			class={[
				'inline-flex size-6 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground touch:size-11',
				!selected && 'phone:hidden'
			]}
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
