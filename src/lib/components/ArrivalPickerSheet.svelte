<script lang="ts">
	import * as Sheet from '$lib/shadcn/ui/sheet/index.js';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Plus } from 'phosphor-svelte';
	import { resolveRingCopies } from '$lib/geometry/ring-copies';
	import { composition } from '$lib/state/composition';
	import { arrivalChoices, drawableRing } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { ringLabel } from '$lib/state/ring-label';
	import { m } from '$lib/paraglide/messages';
	import type { PathLibraryEntry } from '$lib/types';
	import PathThumbnail from './PathThumbnail.svelte';
	import { returnFocus } from './return-focus';
	import RingMorphPreview from './RingMorphPreview.svelte';

	/**
	 * Chooses the arrival shape of a ring among the curves that fit its starting one. It only
	 * reports the choice. The ring is followed by id, so reordering never swaps it.
	 */
	let {
		open = $bindable(false),
		ringId,
		onapply,
		oncreate
	}: {
		open?: boolean;
		ringId: string | null;
		onapply: (curveId: string) => void;
		/** Make the arrival shape from the starting one instead of choosing it. Called once closed. */
		oncreate: () => void;
	} = $props();

	const index = $derived(composition.rings.findIndex((r) => r.id === ringId));
	const ring = $derived(composition.rings[index]);
	const drawn = $derived(ring ? drawableRing(ring) : null);
	const choices = $derived(arrivalChoices(index));

	let picked = $state<string | null>(null);
	const selected = $derived(
		choices.compatible.find((e) => e.id === (picked ?? ring?.arrivalCurveId)) ?? null
	);

	// Closing forgets the choice; a ring that goes away takes its sheet with it.
	$effect(() => {
		if (!open) picked = null;
		else if (!ring) open = false;
	});

	const id = $props.id();

	function apply() {
		if (!selected) return;
		onapply(selected.id);
		open = false;
	}

	let creating = false;
	function create() {
		creating = true;
		open = false;
	}

	let opener: Element | null = null;
	$effect.pre(() => {
		if (open) opener = document.activeElement;
	});

	function handleCloseFocus(e: Event) {
		e.preventDefault();
		if (!creating) returnFocus(opener, ringId);
	}

	// Until it has faded out the sheet holds the focus and the pointer: what `oncreate` opens
	// could not be used.
	function handleOpenChangeComplete(isOpen: boolean) {
		if (isOpen || !creating) return;
		creating = false;
		oncreate();
	}
</script>

{#snippet option(entry: PathLibraryEntry, fits: boolean)}
	<label
		class={[
			'flex flex-col items-center gap-1 rounded border p-2 text-center text-xs',
			'has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
			fits ? 'cursor-pointer hover:bg-muted' : 'opacity-50'
		]}
		data-testid="arrival-option-{entry.id}"
	>
		<input
			type="radio"
			class="sr-only"
			name="{id}-arrival"
			value={entry.id}
			checked={entry.id === selected?.id}
			disabled={!fits}
			aria-describedby={fits ? undefined : `${id}-incompatible`}
			onchange={() => (picked = entry.id)}
		/>
		<PathThumbnail path={entry.path} size={64} />
		<span class="w-full break-words">{curveName(entry)}</span>
		{#if entry.id === ring?.arrivalCurveId}
			<span class="text-xs text-muted-foreground">{m.library_in_use()}</span>
		{/if}
	</label>
{/snippet}

<Sheet.Root bind:open onOpenChangeComplete={handleOpenChangeComplete}>
	<Sheet.Content
		side="right"
		class="w-[420px] overflow-y-auto sm:w-[480px]"
		onCloseAutoFocus={handleCloseFocus}
	>
		{#if ring}
			<Sheet.Header>
				<Sheet.Title>{m.arrival_title({ ring: ringLabel(ring, index) })}</Sheet.Title>
				<Sheet.Description>{m.arrival_desc()}</Sheet.Description>
			</Sheet.Header>

			<!-- Never less than a curve: where not even that fits, the whole sheet scrolls. -->
			<div class="relative flex min-h-26 flex-1 flex-col gap-4 overflow-y-auto px-4">
				<section class="flex flex-col gap-2">
					<h3 class="text-xs font-medium" id="{id}-compatible">{m.arrival_compatible()}</h3>
					{#if choices.compatible.length > 0}
						<div class="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="{id}-compatible">
							{#each choices.compatible as entry (entry.id)}
								{@render option(entry, true)}
							{/each}
						</div>
					{:else}
						<p class="text-xs text-muted-foreground">{m.arrival_none()}</p>
					{/if}
				</section>

				{#if choices.incompatible.length > 0}
					<section class="flex flex-col gap-2">
						<h3 class="text-xs font-medium text-muted-foreground">
							{m.arrival_incompatible()}
						</h3>
						<p class="text-xs text-muted-foreground" id="{id}-incompatible">
							{m.arrival_incompatible_hint()}
						</p>
						<div class="grid grid-cols-3 gap-2">
							{#each choices.incompatible as entry (entry.id)}
								{@render option(entry, false)}
							{/each}
						</div>
					</section>
				{/if}
			</div>

			<!-- Always in sight, however long the library is. With little height the preview is smaller,
			     and has its buttons beside it. -->
			<div
				class={[
					'flex flex-col gap-3 border-t p-4',
					selected && drawn && 'short:grid short:grid-cols-[auto_1fr]'
				]}
			>
				<Button
					variant="outline"
					size="sm"
					class="short:col-span-2"
					onclick={create}
					data-testid="arrival-create"
				>
					<Plus size={12} />
					{m.arrival_create()}
				</Button>
				{#if selected && drawn}
					<div
						class="flex flex-col items-center gap-2 short:contents short:*:first:row-span-2 short:*:first:size-24! short:*:last:justify-self-start"
						data-testid="arrival-preview"
					>
						<RingMorphPreview
							path={drawn.templatePath}
							secondaryPath={selected.path}
							morphT={1}
							copies={resolveRingCopies(ring, composition.copies)}
							baseRadius={composition.baseRadius}
							ringIncrement={composition.ringIncrement}
							ringHeight={drawn.ringHeight}
							size={200}
							showTry
						/>
					</div>
				{/if}
				<div class="flex items-end justify-end gap-2">
					<Button variant="outline" size="sm" onclick={() => (open = false)}>
						{m.common_back()}
					</Button>
					<Button
						size="sm"
						disabled={!selected || selected.id === ring.arrivalCurveId}
						onclick={apply}
						data-testid="arrival-apply"
					>
						{m.common_apply()}
					</Button>
				</div>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>
