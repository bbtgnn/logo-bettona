<script lang="ts">
	import * as Collapsible from '$lib/shadcn/ui/collapsible/index.js';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import paper from 'paper';
	import { tick } from 'svelte';
	import { CaretDown, CaretRight, Copy, Plus, UploadSimple } from 'phosphor-svelte';
	import SidebarNav from '$lib/components/SidebarNav.svelte';
	import AppShell from '$lib/components/AppShell.svelte';
	import CustomCurveItem from '$lib/components/CustomCurveItem.svelte';
	import CurveEditor from '$lib/components/CurveEditor.svelte';
	import { curveInList, focusSoon, showSoon } from '$lib/components/return-focus';
	import MarkPreview from '$lib/components/MarkPreview.svelte';
	import EmptyMark from '$lib/components/EmptyMark.svelte';
	import PathThumbnail from '$lib/components/PathThumbnail.svelte';
	import CurveUses from '$lib/components/CurveUses.svelte';
	import {
		pathLibrary,
		addCurve,
		createCurveFromArc,
		duplicateEntry,
		updateEntryGridOptions,
		type ApplyTarget
	} from '$lib/state/path-library';
	import { composition, setRingExpanded } from '$lib/state/composition';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { applyCurveToRing, editLibraryCurve, useCurveInNewRing } from '$lib/state/curve-actions';
	import { ringsByUse } from '$lib/state/curve-links';
	import { ringsShownAtArrival } from '$lib/state/mark-scene';
	import { ringNames } from '$lib/state/ring-label';
	import { chooseCurve, chosenCurve } from '$lib/state/selection.svelte';
	import { phone } from '$lib/state/screen.svelte';
	import { DEFAULT_GRID_OPTIONS, type PathLibraryEntry } from '$lib/types';
	import { showToast } from '$lib/state/toasts.svelte';
	import { ringPathErrorText } from '$lib/components/ring-path-error';
	import ApplyToRingSheet from '$lib/components/ApplyToRingSheet.svelte';
	import { m } from '$lib/paraglide/messages';
	import { curveName, curveNameFromFile } from '$lib/state/curve-name';
	import { importSvg, type SvgImportError } from '$lib/geometry/svg-import';
	import { currentLocale } from '$lib/state/locale.svelte';

	let panelOpen = $state(true);
	let baseOpen = $state(true);
	let customOpen = $state(true);

	const builtins = $derived(pathLibrary.entries.filter((e) => e.builtin));
	const mine = $derived(pathLibrary.entries.filter((e) => !e.builtin));
	// Resolve the selected curve live, falling back to the first builtin.
	const selected = $derived(chosenCurve(pathLibrary.entries) ?? builtins[0] ?? null);

	const uses = $derived(selected ? ringsByUse(selected.id) : { shape: [], arrival: [] });
	const unused = $derived(uses.shape.length + uses.arrival.length === 0);
	const arrived = $derived(selected ? ringsShownAtArrival(selected.id) : []);

	/** "Petali · curva personalizzata · usata da: Anello 2, Onde · forma di arrivo di: Anello 1". */
	function curveHeader(entry: PathLibraryEntry): string {
		const parts = [
			curveName(entry),
			entry.builtin ? m.tracciati_kind_base() : m.tracciati_kind_custom()
		];
		const names = (indexes: number[]) => ({ rings: ringNames(composition.rings, indexes) });
		if (uses.shape.length > 0) parts.push(m.tracciati_used_by(names(uses.shape)));
		if (uses.arrival.length > 0) parts.push(m.tracciati_arrival_of(names(uses.arrival)));
		if (unused) parts.push(m.tracciati_unused());
		return parts.join(' · ');
	}

	let preview = $state<HTMLElement>();

	/**
	 * Chooses a curve and brings it into sight: on a phone the panel takes the room of the
	 * editor, so it closes, and AppShell moves the focus to the button that opens it again.
	 */
	async function show(id: string) {
		chooseCurve(id);
		if (!phone.current) return;
		panelOpen = false;
		await tick();
		preview?.scrollIntoView();
	}

	/** Base curves cannot change: editing one starts from a copy of it. */
	function duplicateToEdit(entry: PathLibraryEntry) {
		const { id } = duplicateEntry(entry);
		show(id);
		customOpen = true;
		focusSoon(curveInList(id));
	}

	/** A new curve goes at the end of the list, which may be far below. */
	function showNew({ id }: PathLibraryEntry) {
		show(id);
		customOpen = true;
		if (!phone.current) showSoon(curveInList(id));
	}

	const handleCreate = () => showNew(createCurveFromArc());

	// Dedicated PaperScope for SVG import (the editor and the previews have their own).
	const importScope = new paper.PaperScope();
	importScope.setup(new paper.Size(1, 1));
	let importInput = $state<HTMLInputElement | null>(null);

	const importErrorText: Record<SvgImportError, (about: { file: string }) => string> = {
		unreadable: m.editor_svg_unreadable,
		'no-path': m.editor_svg_no_path,
		compound: m.editor_svg_compound,
		flat: m.editor_svg_flat
	};

	async function handleImport(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		// Cleared at once, so choosing the same file again fires a change.
		input.value = '';
		if (!file) return;
		const result = await importSvg(file, importScope);
		if (!result.ok) {
			showToast({ message: importErrorText[result.reason]({ file: file.name }) });
			return;
		}
		showNew(addCurve({ name: curveNameFromFile(file.name), path: result.path }));
		if (result.found > 1) showToast({ message: m.toast_svg_one_of({ count: result.found }) });
	}

	let applyOpen = $state(false);

	/** "Go to Rings": the card of the new ring opens, if Undo has not taken it away. */
	function openRing(index: number) {
		const ring = composition.rings[index];
		if (ring) setRingExpanded(ring.id, true);
		goto(resolve('/editor'));
	}

	/** On an empty mark the curve becomes Ring 1 at once; otherwise the panel asks where. */
	function handleUse() {
		if (!selected) return;
		if (composition.rings.length === 0) useCurveInNewRing(selected.id, openRing);
		else applyOpen = true;
	}

	function handleApply(target: ApplyTarget) {
		if (!selected) return;
		if (target.kind === 'new') {
			useCurveInNewRing(selected.id, openRing);
		} else {
			const error = applyCurveToRing(target.index, selected.id, openRing);
			if (error) showToast({ message: ringPathErrorText(error) });
		}
	}
</script>

<!-- The language is named because this is outside what a change of it draws again. -->
<svelte:head><title>{m.paths_page_title({}, { locale: currentLocale() })}</title></svelte:head>

{#key currentLocale()}
	<AppShell bind:open={panelOpen}>
		{#snippet panel()}
			<div class="border-b">
				<SidebarNav />
			</div>
			<div class="flex flex-col gap-2 p-2">
				<Collapsible.Collapsible bind:open={baseOpen}>
					<h2>
						<Collapsible.CollapsibleTrigger
							class="flex w-full items-center gap-1 rounded-md bg-muted/40 px-2 py-1.5 text-xs font-semibold touch:min-h-11"
						>
							{#if baseOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
							{m.tracciati_default_group()}
						</Collapsible.CollapsibleTrigger>
					</h2>
					<Collapsible.CollapsibleContent
						class="flex flex-col gap-1 p-1"
						data-testid="tracciati-base-list"
					>
						{#each builtins as entry (entry.id)}
							<div class="flex items-center gap-1">
								<button
									type="button"
									data-testid="base-curve-{entry.id}"
									aria-current={selected?.id === entry.id ? 'true' : undefined}
									class="flex min-w-0 flex-1 items-center gap-2 rounded-md border p-1.5 text-left text-xs hover:bg-muted aria-[current=true]:border-primary aria-[current=true]:bg-muted touch:min-h-11"
									onclick={() => show(entry.id)}
								>
									<PathThumbnail path={entry.path} size={28} />
									<span class="min-w-0 flex-1 truncate">{curveName(entry)}</span>
									<CurveUses curveId={entry.id} />
								</button>
								<Button
									variant="ghost"
									size="icon"
									class="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
									aria-label="{m.tracciati_duplicate_to_edit()} · {curveName(entry)}"
									title={m.tracciati_duplicate_to_edit()}
									data-testid="base-copy-{entry.id}"
									onclick={() => duplicateToEdit(entry)}
								>
									<Copy size={14} />
								</Button>
							</div>
						{/each}
					</Collapsible.CollapsibleContent>
				</Collapsible.Collapsible>

				<Collapsible.Collapsible bind:open={customOpen}>
					<h2>
						<Collapsible.CollapsibleTrigger
							class="flex w-full items-center gap-1 rounded-md bg-muted/40 px-2 py-1.5 text-xs font-semibold touch:min-h-11"
						>
							{#if customOpen}<CaretDown size={12} />{:else}<CaretRight size={12} />{/if}
							{m.tracciati_mine_group()}
						</Collapsible.CollapsibleTrigger>
					</h2>
					<Collapsible.CollapsibleContent
						class="flex flex-col gap-1.5 p-1"
						data-testid="tracciati-custom-list"
					>
						<div class="flex gap-1">
							<Button
								variant="outline"
								size="sm"
								class="flex-1"
								data-testid="tracciati-create"
								onclick={handleCreate}
							>
								<Plus size={14} />
								{m.tracciati_create_curve()}
							</Button>
							<Button
								variant="outline"
								size="sm"
								class="flex-1"
								data-testid="tracciati-import"
								onclick={() => importInput?.click()}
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
								data-testid="tracciati-import-input"
								onchange={handleImport}
							/>
						</div>
						{#each mine as entry (entry.id)}
							<CustomCurveItem {entry} selected={selected?.id === entry.id} onselect={show} />
						{/each}
					</Collapsible.CollapsibleContent>
				</Collapsible.Collapsible>
			</div>
		{/snippet}

		<main class="flex flex-1 flex-col items-center justify-center gap-4 p-6">
			<h1 class="sr-only">{m.nav_paths()}</h1>
			{#if selected}
				<div
					bind:this={preview}
					class="flex max-w-full scroll-mt-6 flex-col items-center gap-4"
					data-testid="tracciati-preview"
				>
					<p class="text-sm" data-testid="tracciati-curve-header">
						{curveHeader(selected)}
					</p>
					<div class="flex max-w-full flex-wrap items-start justify-center gap-6">
						<section class="flex max-w-full flex-col gap-2" data-testid="tracciati-editor">
							<h2 class="text-xs font-semibold text-muted-foreground">
								{m.tracciati_editor_title()}
							</h2>
							<CurveEditor
								templatePath={selected.path}
								curveId={selected.id}
								readonly={selected.builtin === true}
								onchange={(path) => editLibraryCurve(selected.id, path)}
								gridOptions={selected.gridOptions ?? DEFAULT_GRID_OPTIONS}
								ongridoptionschange={(o) => updateEntryGridOptions(selected.id, o)}
								size={360}
							/>
							{#if selected.builtin}
								<p class="text-xs text-muted-foreground">{m.tracciati_base_readonly()}</p>
								<Button
									variant="outline"
									size="sm"
									data-testid="tracciati-duplicate-to-edit"
									onclick={() => duplicateToEdit(selected)}
								>
									{m.tracciati_duplicate_to_edit()}
								</Button>
							{/if}
						</section>
						<section class="flex max-w-full flex-col gap-2" data-testid="tracciati-in-mark">
							<h2 class="text-xs font-semibold text-muted-foreground">
								{m.tracciati_in_mark()}
							</h2>
							{#if composition.rings.length === 0}
								<div
									class="flex aspect-square w-[360px] max-w-full items-center justify-center rounded border"
								>
									<EmptyMark
										framed={false}
										firstDoor={{
											label: m.tracciati_apply(),
											detail: m.tracciati_becomes_first_ring(),
											testid: 'tracciati-apply',
											onclick: handleUse
										}}
									/>
								</div>
							{:else}
								<MarkPreview curveId={selected.id} size={360} />
								{#if unused}
									<p class="text-xs text-muted-foreground">{m.tracciati_candidate_hint()}</p>
								{:else if arrived.length > 0}
									<p class="text-xs text-muted-foreground" data-testid="tracciati-arrival-shown">
										{m.tracciati_arrival_shown({ rings: ringNames(composition.rings, arrived) })}
									</p>
								{/if}
							{/if}
						</section>
					</div>
					<!-- On an empty mark this action is the first door of "In the mark". -->
					{#if composition.rings.length > 0}
						<Button data-testid="tracciati-apply" onclick={handleUse}>
							{m.tracciati_apply()}
						</Button>
					{/if}
				</div>
				<ApplyToRingSheet
					bind:open={applyOpen}
					entry={selected}
					rings={composition.rings}
					onapply={handleApply}
				/>
			{/if}
		</main>
	</AppShell>
{/key}
