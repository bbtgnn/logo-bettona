<script lang="ts">
	import * as Sheet from '$lib/shadcn/ui/sheet/index.js';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { ArrowRight } from 'phosphor-svelte';
	import PathThumbnail from './PathThumbnail.svelte';
	import MarkPreview from './MarkPreview.svelte';
	import type { PathLibraryEntry, Ring } from '$lib/types';
	import type { ApplyTarget } from '$lib/state/path-library';
	import { arrivalWouldDrop, drawableRing } from '$lib/state/curve-links';
	import { curveName } from '$lib/state/curve-name';
	import { m } from '$lib/paraglide/messages';

	let {
		open = $bindable(false),
		entry,
		rings,
		onapply
	}: {
		open?: boolean;
		entry: PathLibraryEntry | null;
		rings: Ring[];
		onapply: (target: ApplyTarget) => void;
	} = $props();

	// Selected target: an existing ring index, or the 'new' sentinel. A new ring is the default.
	let selected = $state<number | 'new'>('new');

	// Start again from a new ring each time the panel closes.
	$effect(() => {
		if (!open) selected = 'new';
	});

	const target = $derived<ApplyTarget>(
		selected === 'new' ? { kind: 'new' } : { kind: 'existing', index: selected }
	);

	/** "Ring 1 “Cuore”" for a named ring, "Ring 2" for one without a name. */
	function ringTitle(ring: Ring, index: number): string {
		const name = ring.name?.trim();
		return name
			? m.apply_ring_named({ index: index + 1, name })
			: m.editor_ring_label({ index: index + 1 });
	}

	const id = $props.id();
	/** Whether this curve would take the arrival shape away from each ring. */
	const drops = $derived(rings.map((_, i) => entry !== null && arrivalWouldDrop(i, entry.id)));

	function confirm() {
		if (!entry) return;
		// Guard: rings can shrink under the sheet; a stale index would dereference
		// an undefined ring downstream.
		if (selected !== 'new' && (selected < 0 || selected >= rings.length)) return;
		onapply(target);
		open = false;
	}
</script>

<Sheet.Root bind:open>
	<!-- On a phone, the whole width. -->
	<Sheet.Content
		side="right"
		class="w-[420px] overflow-y-auto sm:w-[480px] phone:data-[side=right]:w-full phone:data-[side=right]:max-w-none"
	>
		{#if entry}
			<Sheet.Header>
				<Sheet.Title>{m.apply_title({ name: curveName(entry) })}</Sheet.Title>
				<Sheet.Description>{m.apply_desc()}</Sheet.Description>
			</Sheet.Header>

			<div class="mt-2 space-y-4 px-4">
				<div class="flex flex-col gap-1.5" role="radiogroup">
					<label
						class="flex items-center gap-3 rounded border border-dashed p-2 text-sm hover:bg-muted"
						data-testid="apply-target-new"
					>
						<input
							type="radio"
							name="apply-target"
							value="new"
							checked={selected === 'new'}
							onchange={() => (selected = 'new')}
						/>
						<span class="font-medium">{m.apply_target_new()}</span>
						<ArrowRight size={12} class="shrink-0 text-muted-foreground" />
						<span class="text-muted-foreground">
							{m.apply_target_new_detail({ index: rings.length + 1 })}
						</span>
					</label>

					{#each rings as ring, i (ring.id)}
						{@const now = drawableRing(ring).templatePath}
						<!-- On a phone the name has a line of its own, beside the choice: shapes and warning
						     go below it. -->
						<label
							class="flex items-center gap-3 rounded border p-2 text-sm hover:bg-muted phone:flex-wrap phone:gap-y-1.5"
							data-testid="apply-target-existing-{i}"
						>
							<input
								type="radio"
								name="apply-target"
								value={i}
								checked={selected === i}
								aria-describedby={drops[i] ? `${id}-morph` : undefined}
								onchange={() => (selected = i)}
							/>
							<span
								class="min-w-0 flex-1 truncate phone:basis-[calc(100%-1.75rem)] phone:wrap-break-word phone:whitespace-normal"
								title={ringTitle(ring, i)}
							>
								{ringTitle(ring, i)}
							</span>
							<span class="flex shrink-0 items-center gap-1 phone:ml-7">
								<span
									class="flex size-7 items-center justify-center rounded border bg-muted/40"
									data-testid="apply-shape-now-{i}"
								>
									{#if now}<PathThumbnail path={now} size={24} />{/if}
								</span>
								<ArrowRight size={12} class="text-muted-foreground" />
								<span
									class="flex size-7 items-center justify-center rounded border bg-muted/40"
									data-testid="apply-shape-next-{i}"
								>
									<PathThumbnail path={entry.path} size={24} />
								</span>
							</span>
							<span
								class={[
									'w-14 shrink-0 text-right text-xs font-medium text-destructive',
									!drops[i] && 'phone:hidden'
								]}
							>
								{#if drops[i]}
									<span data-testid="apply-morph-warning-{i}">{m.apply_morph_warning()}</span>
								{/if}
							</span>
						</label>
					{/each}
				</div>
				{#if drops.includes(true)}
					<p class="text-xs text-muted-foreground">
						<span class="font-medium text-destructive">{m.apply_morph_warning()}</span>
						<span id="{id}-morph">{m.apply_morph_warning_hint()}</span>
					</p>
				{/if}

				<div class="flex flex-col items-center gap-1.5" data-testid="apply-result-preview">
					<span class="self-start text-xs font-semibold text-muted-foreground">
						{m.apply_result_preview()}
					</span>
					<MarkPreview curveId={entry.id} {target} size={260} />
				</div>

				<div class="flex justify-end gap-2 pb-4">
					<Button variant="outline" size="sm" onclick={() => (open = false)}>
						{m.common_back()}
					</Button>
					<Button size="sm" onclick={confirm} data-testid="apply-confirm">
						{m.common_apply()}
					</Button>
				</div>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>
