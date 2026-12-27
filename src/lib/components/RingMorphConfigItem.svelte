<script lang="ts">
	import paper from 'paper';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Label } from '$lib/shadcn/ui/label/index.js';
	import { composition } from '$lib/state/composition';
	import { removeRingMorph } from '$lib/state/animation';
	import {
		applyCurveToRing,
		editRingCurveWithNotice,
		importCurveToRing
	} from '$lib/state/curve-actions';
	import { findCurve, type RingCurveError } from '$lib/state/curve-links';
	import { curveNameFromFile } from '$lib/state/curve-name';
	import { ringLabel } from '$lib/state/ring-label';
	import { importSvg } from '$lib/geometry/svg-import';
	import { resolveRingCopies } from '$lib/geometry/ring-copies';
	import { m } from '$lib/paraglide/messages';
	import { ringPathErrorText } from './ring-path-error';
	import LibraryPickerSheet from './LibraryPickerSheet.svelte';
	import CurveEditor from './CurveEditor.svelte';
	import RingCurveInfo from './RingCurveInfo.svelte';
	import RingConfigShell from './RingConfigShell.svelte';
	import RingMorphPreview from './RingMorphPreview.svelte';
	import type { Path, PathLibraryEntry, Ring } from '$lib/types';
	import { DEFAULT_GRID_OPTIONS, type GridOptions } from '$lib/types';

	let gridOptions = $state<GridOptions>({ ...DEFAULT_GRID_OPTIONS });

	/** The arrival shape of a ring that has one: see it, change it, remove it. */
	let {
		ring,
		index,
		startOpen = false
	}: { ring: Ring; index: number; startOpen?: boolean } = $props();

	const shape = $derived(findCurve(ring.curveId)?.path ?? null);
	const arrival = $derived(findCurve(ring.arrivalCurveId)?.path ?? null);

	let importError = $state<string | null>(null);
	let ringPathError = $state<RingCurveError | null>(null);
	let libraryOpen = $state(false);
	let libraryApplyError = $state<RingCurveError | null>(null);

	// The chosen curve becomes the arrival shape.
	function handleApplyFromLibrary(entry: PathLibraryEntry) {
		libraryApplyError = applyCurveToRing(index, 'arrival', entry.id);
	}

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
		ringPathError = importCurveToRing(index, 'arrival', {
			name: curveNameFromFile(file.name),
			path
		});
	}

	function applyPathFromEditor(newPath: Path) {
		ringPathError = editRingCurveWithNotice(index, 'arrival', newPath);
	}
</script>

<RingConfigShell title={ringLabel(ring, index)} testid="ring-morph-config-{index}" {startOpen}>
	{#snippet content()}
		<div class="flex flex-col gap-1">
			<span class="text-xs text-muted-foreground">{m.animate_morph_primary_label()}</span>
			<RingMorphPreview
				path={shape}
				copies={composition.copies}
				baseRadius={composition.baseRadius}
				ringIncrement={composition.ringIncrement}
				size={160}
			/>
		</div>

		<RingMorphPreview
			path={shape}
			secondaryPath={arrival}
			morphT={ring.morphT ?? 0}
			copies={composition.copies}
			baseRadius={composition.baseRadius}
			ringIncrement={composition.ringIncrement}
			size={200}
			showTry
		/>

		<RingCurveInfo {ring} {index} curveSlot="arrival" />

		<CurveEditor
			templatePath={arrival}
			onchange={applyPathFromEditor}
			{gridOptions}
			ongridoptionschange={(o) => (gridOptions = o)}
		/>

		{#if ringPathError}
			<p class="text-xs text-destructive">{ringPathErrorText(ringPathError)}</p>
		{/if}

		<div class="flex flex-wrap items-center gap-2">
			<Button variant="outline" size="sm" onclick={() => (libraryOpen = true)}>
				{m.editor_load_from_library()}
			</Button>
			<Button variant="outline" size="sm" onclick={() => removeRingMorph(index)}>
				{m.editor_remove_morph()}
			</Button>
		</div>

		{#if libraryApplyError}
			<p class="text-xs text-destructive">{ringPathErrorText(libraryApplyError)}</p>
		{/if}

		<LibraryPickerSheet
			bind:open={libraryOpen}
			copies={resolveRingCopies(ring, composition.copies)}
			onapply={handleApplyFromLibrary}
		/>

		<div class="flex flex-col gap-1">
			<Label for="morph-svg-upload-{index}" class="text-xs">{m.editor_import_svg()}</Label>
			<input
				id="morph-svg-upload-{index}"
				type="file"
				accept=".svg,image/svg+xml"
				onchange={handleFileChange}
				class="cursor-pointer text-xs file:mr-2 file:cursor-pointer file:rounded file:border-0 file:bg-muted file:px-2 file:py-1 file:text-xs"
			/>
			{#if importError}
				<p class="text-xs text-destructive">{importError}</p>
			{/if}
		</div>
	{/snippet}
</RingConfigShell>
