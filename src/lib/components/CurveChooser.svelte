<script lang="ts">
	import { Plus, UploadSimple } from 'phosphor-svelte';
	import { nextInGrid } from '$lib/actions/grid-keys';
	import { resolveRingCopies } from '$lib/geometry/ring-copies';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import { composition } from '$lib/state/composition';
	import { applyCurveToRing, useCurveInNewRing, useNewCurve } from '$lib/state/curve-actions';
	import {
		arrivalWouldDrop,
		curveUses,
		detachRingCurve,
		drawableRing,
		findCurve,
		ringsByUse
	} from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { readCurveFile } from '$lib/state/import-curve';
	import {
		addCurve,
		createCurveFromArc,
		pathLibrary,
		type ApplyTarget
	} from '$lib/state/path-library';
	import { ringLabel, ringNames } from '$lib/state/ring-label';
	import { selection, tryCurve } from '$lib/state/selection.svelte';
	import type { PathLibraryEntry } from '$lib/types';
	import CurveTile from './CurveTile.svelte';
	import { curveTile, focusSoon, showSoon } from './return-focus';

	/** The curve of a ring, or of one to add: every curve there is, and what is done to this one. */
	let { target, onedit }: { target: ApplyTarget; onedit: (ringId: string) => void } = $props();

	const index = $derived(target.kind === 'existing' ? target.index : null);
	const ring = $derived(index === null ? null : (composition.rings[index] ?? null));
	const curve = $derived(findCurve(ring?.curveId ?? null));
	const arrival = $derived(findCurve(ring?.arrivalCurveId ?? null));
	const title = $derived(
		ring === null ? m.curve_of_new() : m.curve_of({ ring: ringLabel(ring, index!) })
	);

	const builtins = $derived(pathLibrary.entries.filter((e) => e.builtin));
	const mine = $derived(pathLibrary.entries.filter((e) => !e.builtin));

	// Numbers, so that the curves are drawn again only when one of these changes.
	const ringHeight = $derived(ring ? drawableRing(ring).ringHeight : composition.ringHeight);
	const copies = $derived(ring ? resolveRingCopies(ring, composition.copies) : composition.copies);

	const otherRings = (id: string) =>
		ringNames(
			composition.rings,
			ringsByUse(id).shape.filter((i) => i !== index)
		);
	const losesArrival = (id: string) => index !== null && arrivalWouldDrop(index, id);

	/** An edit would reach another ring, or the arrival shape. A base curve is copied by itself. */
	const shared = $derived(curve !== null && !curve.builtin && curveUses(curve.id).length > 1);

	const tried = $derived(findCurve(selection.triedCurveId));
	const note = $derived.by(() => {
		if (!arrival) return null;
		if (tried && losesArrival(tried.id)) return `${curveName(tried)}: ${m.apply_morph_warning()}`;
		return m.curve_arrival_note({ curve: curveName(arrival) });
	});

	function apply(id: string) {
		if (index === null) useCurveInNewRing(id);
		else applyCurveToRing(index, id);
	}

	function useNew(make: () => PathLibraryEntry, where: ApplyTarget) {
		let id = '';
		useNewCurve(() => {
			const entry = make();
			id = entry.id;
			return entry;
		}, where);
		// It is at the end of the curves, which may be far below.
		showSoon(curveTile(id));
	}

	let importInput = $state<HTMLInputElement | null>(null);

	async function handleImport(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		// Cleared at once, so choosing the same file again fires a change.
		input.value = '';
		const ringId = ring?.id;
		const read = file && (await readCurveFile(file));
		if (!read) return;
		// The choice may have changed while the file was read.
		const at = composition.rings.findIndex(({ id }) => id === ringId);
		if (ringId === undefined) useNew(() => addCurve(read), { kind: 'new' });
		else if (at >= 0) useNew(() => addCurve(read), { kind: 'existing', index: at });
		else addCurve(read);
	}

	let editButton = $state<HTMLElement | null>(null);

	function detach() {
		if (index === null) return;
		detachRingCurve(index, 'shape');
		focusSoon(() => editButton);
	}

	/** The curves are one stop of Tab: the last that had the focus, or the one in use. */
	let lastFocused = $state<string | null>(null);
	const tabStop = $derived((findCurve(lastFocused) ?? curve ?? pathLibrary.entries[0])?.id);

	let tiles = $state<HTMLElement>();
	let mineRoom = $state<HTMLElement>();

	/** Where the pointer was last. A curve that comes under it because the page moved, as after a
	    press or Undo, is not one the designer went to. */
	let pointer = '';

	function handlePointer(e: PointerEvent) {
		if (e.pointerType === 'touch') return;
		const now = `${e.clientX} ${e.clientY}`;
		const moved = now !== pointer;
		pointer = now;
		const id = (e.target as Element).closest<HTMLElement>('[data-curve-tile]')?.dataset.curveTile;
		if (moved && id && e.type === 'pointermove') tryCurve(id);
	}

	function handleKey(e: KeyboardEvent) {
		if (!(e.target as HTMLElement).dataset.curveTile || !tiles) return;
		const all = [...tiles.querySelectorAll<HTMLElement>('[data-curve-tile]')];
		// Where they would be with nothing scrolled: one that is out of sight is not over another.
		const boxes = all.map((tile) => {
			const { x, y, width, height } = tile.getBoundingClientRect();
			const scrolled = mineRoom?.contains(tile) ? mineRoom.scrollTop : 0;
			return { x, y: y + scrolled, width, height };
		});
		const to = nextInGrid(boxes, all.indexOf(e.target as HTMLElement), e);
		if (to === null) return;
		e.preventDefault(); // the panel does not scroll
		all[to].focus();
	}

	function handleFocus(e: FocusEvent) {
		const id = (e.target as HTMLElement).dataset.curveTile;
		if (id) lastFocused = id;
	}
</script>

{#snippet tile(entry: PathLibraryEntry)}
	<CurveTile
		{entry}
		inUse={entry.id === curve?.id}
		usedBy={otherRings(entry.id)}
		arrivalOf={ringNames(composition.rings, ringsByUse(entry.id).arrival)}
		losesArrival={losesArrival(entry.id)}
		{ringHeight}
		{copies}
		tabindex={entry.id === tabStop ? 0 : -1}
		onapply={() => apply(entry.id)}
	/>
{/snippet}

<section
	aria-labelledby="curve-title"
	class="flex flex-col gap-3 px-3 py-3"
	data-testid="curve-chooser"
>
	<div class="flex flex-col gap-1">
		<div class="flex min-h-7 flex-wrap items-center gap-2">
			<h2 id="curve-title" class="min-w-0 flex-1 text-sm font-medium break-words">{title}</h2>
			{#if ring && shared}
				<Button
					variant="outline"
					size="sm"
					title={m.curve_detach_hint()}
					onclick={detach}
					data-testid="curve-detach"
				>
					{m.curve_detach()}
				</Button>
			{/if}
			{#if ring && curve}
				<Button
					bind:ref={editButton}
					variant="outline"
					size="sm"
					aria-label="{m.curve_edit()} · {ringLabel(ring, index!)}"
					onclick={() => onedit(ring.id)}
					data-testid="curve-edit"
				>
					{m.curve_edit()}
				</Button>
			{/if}
		</div>
		{#if note}
			<p class="truncate text-xs text-muted-foreground" title={note} data-testid="curve-note">
				{note}
			</p>
		{/if}
	</div>

	<!-- Leaving the curves, and not each of them: between one and the next the mark does not go
	     back to what it was. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={tiles}
		class="contents"
		onkeydown={handleKey}
		onfocusin={handleFocus}
		onpointerdown={handlePointer}
		onpointermove={handlePointer}
	>
		<div class="flex flex-col gap-1.5" role="group" aria-labelledby="curves-base">
			<h3 id="curves-base" class="text-xs text-muted-foreground">{m.tracciati_default_group()}</h3>
			<div class="grid grid-cols-4 gap-1.5" onpointerleave={() => tryCurve(null)}>
				{#each builtins as entry (entry.id)}{@render tile(entry)}{/each}
			</div>
		</div>

		<div class="flex flex-col gap-1.5" role="group" aria-labelledby="curves-mine">
			<h3 id="curves-mine" class="text-xs text-muted-foreground">{m.tracciati_mine_group()}</h3>
			{#if mine.length > 0}
				<!-- As many as they are, the sizes under them stay within reach. -->
				<div
					bind:this={mineRoom}
					class="-m-1 grid max-h-[calc((100svh-var(--strip,0px))*0.35)] grid-cols-3 gap-1.5 overflow-y-auto p-1"
					onpointerleave={() => tryCurve(null)}
					data-testid="curve-custom"
				>
					{#each mine as entry (entry.id)}{@render tile(entry)}{/each}
				</div>
			{/if}
			<div class="flex gap-1.5">
				<Button
					variant="outline"
					size="sm"
					class="flex-1"
					onclick={() => useNew(createCurveFromArc, target)}
					data-testid="curve-create"
				>
					<Plus size={14} />
					{m.tracciati_create_curve()}
				</Button>
				<Button
					variant="outline"
					size="sm"
					class="flex-1"
					onclick={() => importInput?.click()}
					data-testid="curve-import"
				>
					<UploadSimple size={14} />
					{m.editor_import_svg()}
				</Button>
				<input
					bind:this={importInput}
					type="file"
					accept=".svg,image/svg+xml"
					class="hidden"
					aria-label={m.editor_import_svg()}
					onchange={handleImport}
					data-testid="curve-import-input"
				/>
			</div>
		</div>
	</div>
</section>
