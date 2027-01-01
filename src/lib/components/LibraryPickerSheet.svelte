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

	/** Chooses a curve of the library for a ring, with the ring it would make always in sight. */
	let {
		open = $bindable(false),
		copies = composition.copies,
		currentId = null,
		onapply
	}: {
		open?: boolean;
		/** Copies the previews draw: those of the ring the curve is for. */
		copies?: number;
		/** The curve the ring uses now: marked "in use", and chosen at the start. */
		currentId?: string | null;
		onapply: (entry: PathLibraryEntry) => void;
	} = $props();

	const id = $props.id();
	let picked = $state<string | null>(null);
	/** Under the pointer since it last moved: the arrows scroll the list under a still one. */
	let hovered = $state<string | null>(null);

	const find = (curveId: string | null) => pathLibrary.entries.find((e) => e.id === curveId);
	const selected = $derived(find(picked ?? currentId));
	const shown = $derived(find(hovered) ?? selected);

	// Closing forgets the choice.
	$effect(() => {
		if (!open) picked = hovered = null;
	});

	// The preview leaves room for the list in a low window.
	let windowHeight = $state(0);
	const previewSize = $derived(windowHeight < 700 ? 120 : 160);

	let grid = $state<HTMLElement>();
	/** The arrows start from the curve in use. */
	function handleOpenFocus(e: Event) {
		const chosen = grid?.querySelector<HTMLElement>('input:checked');
		if (!chosen) return;
		e.preventDefault();
		chosen.focus();
	}

	function pick(curveId: string) {
		picked = curveId;
		hovered = null;
	}

	function apply() {
		if (!selected) return;
		onapply(selected);
		open = false;
	}
</script>

<svelte:window bind:innerHeight={windowHeight} />

<Sheet.Root bind:open>
	<!-- On a phone, the whole width. -->
	<Sheet.Content
		side="right"
		class="phone:data-[side=right]:w-full phone:data-[side=right]:max-w-none"
		onOpenAutoFocus={handleOpenFocus}
	>
		<Sheet.Header>
			<Sheet.Title id="{id}-title">{m.library_title()}</Sheet.Title>
			<Sheet.Description>{m.library_desc()}</Sheet.Description>
		</Sheet.Header>

		{#if pathLibrary.entries.length === 0}
			<p class="px-4 text-sm text-muted-foreground" data-testid="library-picker-empty">
				{m.library_empty()}
			</p>
		{:else}
			<div class="min-h-0 flex-1 scroll-p-2 overflow-y-auto px-4 pt-1 pb-4">
				<div
					bind:this={grid}
					class="grid grid-cols-3 gap-2"
					role="radiogroup"
					aria-labelledby="{id}-title"
					data-testid="library-picker-grid"
				>
					{#each pathLibrary.entries as entry (entry.id)}
						<label
							class="relative flex cursor-pointer flex-col items-center gap-1 rounded border p-2 text-center text-xs hover:bg-muted hover:[--muted-foreground:var(--foreground)] has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground"
							data-testid="library-picker-entry-{entry.id}"
							onpointermove={() => (hovered = entry.id)}
							onpointerleave={() => (hovered = null)}
						>
							<input
								type="radio"
								class="sr-only"
								name="{id}-curve"
								value={entry.id}
								checked={entry.id === selected?.id}
								onchange={() => pick(entry.id)}
							/>
							<PathThumbnail path={entry.path} size={64} />
							<span class="w-full wrap-break-word">{curveName(entry)}</span>
							{#if entry.id === currentId}
								<span class="text-muted-foreground">{m.library_in_use()}</span>
							{/if}
						</label>
					{/each}
				</div>
			</div>

			<!-- Always in sight, however long the library is. -->
			<div class="flex items-stretch gap-4 border-t p-4">
				<div
					class="flex min-w-0 flex-1 items-center gap-3"
					data-testid="path-preview"
					style:min-height="{previewSize}px"
				>
					{#if shown}
						<RingPreview
							path={shown.path}
							{copies}
							baseRadius={composition.baseRadius}
							ringIncrement={composition.ringIncrement}
							size={previewSize}
						/>
						<span class="min-w-0 self-start text-xs font-medium wrap-break-word">
							{curveName(shown)}
						</span>
					{/if}
				</div>
				<div class="flex shrink-0 flex-col justify-end gap-2">
					<Button variant="outline" size="sm" onclick={() => (open = false)}>
						{m.common_back()}
					</Button>
					<Button
						size="sm"
						disabled={!selected || selected.id === currentId}
						onclick={apply}
						data-testid="library-picker-confirm"
					>
						{m.common_apply()}
					</Button>
				</div>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>
