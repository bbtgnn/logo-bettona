<script lang="ts">
	import paper from 'paper';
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
		updateRingPathVariant,
		setRingIncrementOverride,
		setRingCopiesOverride,
		composition
	} from '$lib/state/composition';
	import { removeRing } from '$lib/state/animation';
	import { deleteWithUndo } from '$lib/state/undo-toast';
	import { ringLabel } from '$lib/state/ring-label';
	import { importSvg } from '$lib/geometry/svg-import';
	import { saveEntry } from '$lib/state/path-library';
	import { m } from '$lib/paraglide/messages';
	import { ringPathErrorText } from './ring-path-error';
	import LibraryPickerSheet from './LibraryPickerSheet.svelte';
	import RingCanvas from './RingCanvas.svelte';
	import type { Ring } from '$lib/types';
	import type { PathLibraryEntry } from '$lib/types';
	import type { RingPathError } from '$lib/state/composition';
	import type { ApplySlot } from '$lib/state/path-library';
	import { DEFAULT_GRID_OPTIONS, type GridOptions } from '$lib/types';

	let gridOptions = $state<GridOptions>({ ...DEFAULT_GRID_OPTIONS });

	let {
		ring,
		index,
		ondragstart,
		ondragover,
		ondrop
	}: {
		ring: Ring;
		index: number;
		ondragstart?: (e: DragEvent) => void;
		ondragover?: (e: DragEvent) => void;
		ondrop?: (e: DragEvent) => void;
	} = $props();

	let open = $state(false);
	let importError = $state<string | null>(null);
	let ringPathError = $state<RingPathError | null>(null);
	let saveStatus = $state<string | null>(null);
	let saveStatusTimer: ReturnType<typeof setTimeout> | null = null;
	let libraryOpen = $state(false);
	let libraryApplyError = $state<RingPathError | null>(null);

	function deleteRing() {
		const name = ringLabel(ring, index);
		deleteWithUndo(m.toast_ring_deleted({ name }), () => removeRing(index));
	}

	function clonePath(p: { cmds: string[]; crds: number[] }) {
		return { cmds: [...p.cmds], crds: [...p.crds] } as NonNullable<Ring['templatePath']>;
	}

	function handleApplyFromLibrary(entry: PathLibraryEntry, slot: ApplySlot) {
		libraryApplyError = null;
		if (slot === 'template') {
			const r1 = updateRingPathVariant(index, 'primary', clonePath(entry.path));
			if (!r1.ok) libraryApplyError = r1.reason;
		}
	}

	function showSaveStatus(msg: string) {
		saveStatus = msg;
		if (saveStatusTimer) clearTimeout(saveStatusTimer);
		saveStatusTimer = setTimeout(() => {
			saveStatus = null;
		}, 2000);
	}

	function handleSaveToLibrary() {
		if (!ring.templatePath) return;
		try {
			const entry = saveEntry(ring.templatePath, ring.secondaryTemplatePath);
			showSaveStatus(m.editor_saved_as({ name: entry.name }));
		} catch {
			showSaveStatus(m.editor_library_full());
		}
	}

	$effect(() => {
		open = isRingExpanded(index);
	});

	// Dedicated PaperScope for SVG import (not for display — RingCanvas has its own)
	const importScope = new paper.PaperScope();
	importScope.setup(new paper.Size(1, 1));

	async function handleFileChange(e: Event) {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (!file) return;

		importError = null;
		const path = await importSvg(file, importScope);

		if (!path) {
			importError = m.editor_svg_invalid();
			return;
		}

		ringPathError = null;
		const result = updateRingPathVariant(index, 'primary', path);
		if (!result.ok) {
			ringPathError = result.reason;
		}
	}

	function applyPathFromEditor(newPath: NonNullable<Ring['templatePath']>) {
		ringPathError = null;
		const result = updateRingPathVariant(index, 'primary', newPath);
		if (!result.ok) {
			ringPathError = result.reason;
		}
	}
</script>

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

			<RingCanvas
				templatePath={ring.templatePath}
				onchange={applyPathFromEditor}
				{gridOptions}
				ongridoptionschange={(o) => (gridOptions = o)}
			/>

			{#if ringPathError}
				<p class="text-xs text-destructive">{ringPathErrorText(ringPathError)}</p>
			{/if}

			<div class="flex flex-wrap items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					onclick={handleSaveToLibrary}
					disabled={!ring.templatePath}
					data-testid="ring-save-to-library-{index}"
				>
					{m.editor_save_to_library()}
				</Button>
				<Button
					variant="outline"
					size="sm"
					onclick={() => (libraryOpen = true)}
					data-testid="ring-load-from-library-{index}"
				>
					{m.editor_load_from_library()}
				</Button>
				{#if saveStatus}
					<span class="text-xs text-muted-foreground" data-testid="ring-save-status-{index}">
						{saveStatus}
					</span>
				{/if}
			</div>

			{#if libraryApplyError}
				<p class="text-xs text-destructive" data-testid="ring-library-apply-error-{index}">
					{ringPathErrorText(libraryApplyError)}
				</p>
			{/if}

			<LibraryPickerSheet
				bind:open={libraryOpen}
				slots={['template']}
				onapply={handleApplyFromLibrary}
			/>

			<div class="flex flex-col gap-1">
				<Label for="svg-upload-{index}" class="text-xs">{m.editor_import_svg()}</Label>
				<input
					id="svg-upload-{index}"
					type="file"
					accept=".svg,image/svg+xml"
					onchange={handleFileChange}
					class="cursor-pointer text-xs file:mr-2 file:cursor-pointer file:rounded file:border-0 file:bg-muted file:px-2 file:py-1 file:text-xs"
				/>
				{#if importError}
					<p class="text-xs text-destructive">{importError}</p>
				{/if}
			</div>

			<div class="flex flex-col gap-2">
				<Label class="text-xs"
					>{m.editor_ring_height()}
					<span class="text-muted-foreground">{ring.ringHeight.toFixed(2)}</span></Label
				>
				<Slider
					type="single"
					min={0}
					max={1}
					step={0.01}
					value={ring.ringHeight}
					onValueChange={(v) => updateRing(index, { ringHeight: v })}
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
