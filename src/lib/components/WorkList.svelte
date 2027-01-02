<script lang="ts">
	import { Plus } from 'phosphor-svelte';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import { composition, reorderRings } from '$lib/state/composition';
	import { findCurve } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { history } from '$lib/state/history.svelte';
	import { ringLabelWithCurve } from '$lib/state/ring-label';
	import { phone } from '$lib/state/screen.svelte';
	import { selectRing, startAdding, target } from '$lib/state/selection.svelte';
	import RingRow from './RingRow.svelte';

	/** What the designer works on: the whole mark, one of its rings, or one to add. */
	const where = $derived(target());
	const adding = $derived(where?.kind === 'new');

	const order = $derived(composition.rings.map((ring) => ring.id).join());
	/** Where the ring moved without the mouse is now, for a screen reader. */
	let moved = $state.raw({ text: '', order: '' });

	function moveRing(from: number, to: number) {
		// Each move is a step of Undo, however quick.
		history.commit();
		reorderRings(from, to);
		const ring = composition.rings[to];
		const curve = findCurve(ring.curveId);
		const text = m.editor_ring_moved({
			name: ringLabelWithCurve(ring, to, curve && curveName(curve)),
			n: to + 1,
			total: composition.rings.length
		});
		moved = { text, order };
	}

	let dragFrom = $state<number | null>(null);
	/** The gap a dragged ring is over: 0 is before the first ring. Null where it would not move. */
	let gap = $state<number | null>(null);

	function endDrag() {
		dragFrom = gap = null;
	}

	function handleDragStart(e: DragEvent, index: number) {
		dragFrom = index;
		e.dataTransfer?.setData('text/plain', String(index));
	}

	function handleDragOver(e: DragEvent, index: number) {
		if (dragFrom === null) return;
		e.preventDefault();
		const row = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const secondHalf = phone.current
			? e.clientX > row.left + row.width / 2
			: e.clientY > row.top + row.height / 2;
		const over = index + (secondHalf ? 1 : 0);
		gap = over === dragFrom || over === dragFrom + 1 ? null : over;
	}

	/** On the line itself, between two rows or under the last: the place it shows is good. */
	function handleDragOverGap(e: DragEvent) {
		if (gap !== null) e.preventDefault();
	}

	function handleDrop(e: DragEvent) {
		if (dragFrom === null) return;
		e.preventDefault();
		// Taken from before the gap, the ring leaves it one place earlier.
		if (gap !== null) moveRing(dragFrom, gap > dragFrom ? gap - 1 : gap);
		endDrag();
	}

	const lineAt = (index: number) => {
		if (gap === index) return 'before';
		return gap === index + 1 && gap === composition.rings.length ? 'after' : null;
	};
</script>

<section
	aria-labelledby="work-title"
	class="flex flex-col gap-1 px-3 py-3"
	ondragover={handleDragOverGap}
	ondrop={handleDrop}
>
	<h2 id="work-title" class="pb-1 text-sm font-medium">
		{m.work_title()}
		{#if composition.rings.length > 1}
			<span class="text-xs font-normal text-muted-foreground">({m.editor_rings_order()})</span>
		{/if}
	</h2>

	<div class="flex flex-col gap-1 phone:flex-row phone:items-center">
		{#if composition.rings.length > 0}
			<!-- As many rings as there are, the curves under them stay within reach. -->
			<div
				class="-m-1 flex max-h-[calc((100svh-var(--strip,0px))*0.4)] flex-col gap-1 overflow-y-auto p-1 phone:max-h-none phone:min-w-0 phone:flex-row phone:overflow-x-auto phone:overflow-y-hidden"
				role="list"
			>
				<div role="listitem" class="phone:shrink-0">
					<button
						type="button"
						class="flex min-h-8 w-full items-center rounded border border-transparent px-2 text-left text-sm font-medium hover:bg-muted aria-[current=true]:border-foreground aria-[current=true]:bg-background phone:whitespace-nowrap touch:min-h-11"
						aria-current={where === null ? 'true' : undefined}
						onclick={() => selectRing(null)}
						data-testid="work-whole"
						data-whole-mark
					>
						{m.work_whole()}
					</button>
				</div>
				{#each composition.rings as ring, i (ring.id)}
					<RingRow
						{ring}
						index={i}
						last={i === composition.rings.length - 1}
						dropLine={lineAt(i)}
						onmove={(to) => moveRing(i, to)}
						ondragstart={(e) => handleDragStart(e, i)}
						ondragover={(e) => handleDragOver(e, i)}
						ondragend={endDrag}
					/>
				{/each}
			</div>
		{/if}
		<!-- Out of what scrolls: always in sight. While adding, it is the row of the ring to come. -->
		<Button
			variant={adding ? 'outline' : 'ghost'}
			size="sm"
			class={[
				'justify-start phone:shrink-0 phone:touch:min-w-11',
				adding ? 'border-foreground' : 'text-muted-foreground'
			]}
			aria-current={adding ? 'true' : undefined}
			onclick={startAdding}
			data-testid="rings-add"
			data-add-ring
		>
			<Plus size={14} />
			{#if adding}
				<span data-testid="work-new">{m.apply_target_new()}</span>
			{:else}
				<!-- On a phone the room is for the rings. -->
				<span class="phone:sr-only">{m.editor_ring_add()}</span>
			{/if}
		</Button>
	</div>

	<!-- Always there, for a screen reader to notice what appears in it. -->
	<p role="status" class="sr-only">
		<!-- Gone when it is no longer true, as after Undo; new at each move, or the same words
		     would not be read again. -->
		{#key moved}
			{#if moved.order === order}<span>{moved.text}</span>{/if}
		{/key}
	</p>
</section>
