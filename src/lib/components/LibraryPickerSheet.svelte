<script lang="ts">
	import * as Sheet from '$lib/shadcn/ui/sheet/index.js';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import PathThumbnail from './PathThumbnail.svelte';
	import { pathLibrary } from '$lib/state/path-library';
	import type { PathLibraryEntry } from '$lib/types';
	import { curveName } from '$lib/state/curve-name';
	import { composition } from '$lib/state/composition';
	import RingPreview from './RingPreview.svelte';
	import { m } from '$lib/paraglide/messages';

	let {
		open = $bindable(false),
		copies = composition.copies,
		currentId = null,
		onapply
	}: {
		open?: boolean;
		/** Copies the previews draw: those of the ring the curve is for. */
		copies?: number;
		/** The curve the ring uses now: marked "in use". */
		currentId?: string | null;
		onapply: (entry: PathLibraryEntry) => void;
	} = $props();

	let selected = $state<PathLibraryEntry | null>(null);
	let hoveredId = $state<string | null>(null);

	// Reset picker state when the sheet is closed so it starts fresh on next open.
	// Intentional imperative reset — not replaceable with $derived.
	$effect(() => {
		if (!open) {
			selected = null;
		}
	});

	function confirm() {
		if (!selected) return;
		onapply(selected);
		open = false;
	}
</script>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="w-[420px] sm:w-[480px]">
		<Sheet.Header>
			<Sheet.Title>{m.library_title()}</Sheet.Title>
			<Sheet.Description>{m.library_desc()}</Sheet.Description>
		</Sheet.Header>

		<div class="mt-4 space-y-4">
			{#if pathLibrary.entries.length === 0}
				<p class="text-sm text-muted-foreground" data-testid="library-picker-empty">
					{m.library_empty()}
				</p>
			{:else if !selected}
				<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="library-picker-grid">
					{#each pathLibrary.entries as entry (entry.id)}
						<li
							class="relative"
							onmouseenter={() => (hoveredId = entry.id)}
							onmouseleave={() => (hoveredId = null)}
						>
							<button
								type="button"
								class="flex w-full flex-col items-center gap-1 rounded border p-2 hover:bg-muted aria-[current=true]:border-primary"
								aria-current={entry.id === currentId ? 'true' : undefined}
								onclick={() => (selected = entry)}
								data-testid="library-picker-entry-{entry.id}"
							>
								<PathThumbnail path={entry.path} size={80} />
								<span class="text-xs">{curveName(entry)}</span>
								{#if entry.id === currentId}
									<span class="text-[10px] text-muted-foreground">{m.library_in_use()}</span>
								{/if}
							</button>
							{#if hoveredId === entry.id}
								<div
									class="absolute top-0 left-full z-20 ml-2 rounded border bg-popover p-2 shadow-lg"
									data-testid="path-preview-popover"
								>
									<RingPreview
										path={entry.path}
										{copies}
										baseRadius={composition.baseRadius}
										ringIncrement={composition.ringIncrement}
										size={220}
									/>
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<div class="space-y-3">
					<div class="flex items-center gap-3 rounded border p-2">
						<PathThumbnail path={selected.path} size={64} />
						<div class="text-sm font-medium">{curveName(selected)}</div>
					</div>

					<div class="flex justify-end gap-2">
						<Button variant="outline" size="sm" onclick={() => (selected = null)}
							>{m.common_back()}</Button
						>
						<Button size="sm" onclick={confirm} data-testid="library-picker-confirm">
							{m.common_apply()}
						</Button>
					</div>
				</div>
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>
