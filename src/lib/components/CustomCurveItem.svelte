<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { Trash, Copy, PencilSimple } from 'phosphor-svelte';
	import { curveInList, focusSoon } from './return-focus';
	import PathThumbnail from './PathThumbnail.svelte';
	import CurveUses from './CurveUses.svelte';
	import { renameEntry, duplicateEntry } from '$lib/state/path-library';
	import { deleteCurveWithUndo } from '$lib/state/curve-actions';
	import { curveName } from '$lib/state/curve-name';
	import { m } from '$lib/paraglide/messages';
	import type { PathLibraryEntry } from '$lib/types';

	let {
		entry,
		selected,
		onselect
	}: {
		entry: PathLibraryEntry;
		selected: boolean;
		onselect: (id: string) => void;
	} = $props();

	const name = $derived(curveName(entry));
	let renaming = $state(false);

	function commitRename(value: string) {
		// Escape and Enter take the field away, and the browser then says that it lost the focus.
		if (!renaming) return;
		renaming = false;
		renameEntry(entry.id, value);
	}

	let row = $state<HTMLElement>();
	let pencil = $state<HTMLElement | null>(null);

	function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (e.key === 'Enter') commitRename(e.currentTarget.value);
		else if (e.key === 'Escape') renaming = false;
		else return;
		// Or the pencil, with the focus by then, would be pressed by the same key.
		e.preventDefault();
		focusSoon(() => pencil);
	}

	function duplicate() {
		const { id } = duplicateEntry(entry);
		onselect(id);
		focusSoon(curveInList(id));
	}

	function remove() {
		// The first button of the row beside is its name or, before the first curve, "New curve".
		const beside = row?.nextElementSibling ?? row?.previousElementSibling;
		deleteCurveWithUndo(entry);
		focusSoon(() => beside?.querySelector('button'));
	}

	// Focus + select the rename field as soon as it mounts (when `renaming` flips on).
	function autofocus(node: HTMLInputElement) {
		node.focus();
		node.select();
	}
</script>

<div
	bind:this={row}
	class="rounded-md border"
	class:border-primary={selected}
	data-testid="custom-curve-{entry.id}"
>
	<div class="flex items-center gap-1 p-1.5 touch:gap-0 touch:p-0">
		{#if renaming}
			<Input
				{@attach autofocus}
				data-testid="custom-rename-input-{entry.id}"
				value={entry.name}
				aria-label={m.tracciati_curve_name()}
				class="h-7 flex-1 text-xs"
				onblur={(e) => commitRename((e.target as HTMLInputElement).value)}
				{onkeydown}
			/>
		{:else}
			<button
				type="button"
				data-testid="custom-name-{entry.id}"
				data-curve-name={entry.id}
				aria-current={selected ? 'true' : undefined}
				class="flex h-7 min-w-0 flex-1 scroll-my-2 items-center gap-2 rounded-md px-1 text-left text-xs hover:bg-muted touch:min-h-11"
				onclick={() => onselect(entry.id)}
			>
				<PathThumbnail path={entry.path} size={20} />
				<span class="truncate">{name}</span>
				<CurveUses curveId={entry.id} />
			</button>
			<Button
				bind:ref={pencil}
				variant="ghost"
				size="icon"
				class="h-7 w-7 text-muted-foreground hover:text-foreground"
				aria-label="{m.tracciati_rename()} · {name}"
				title={m.tracciati_rename()}
				data-testid="custom-rename-{entry.id}"
				onclick={() => (renaming = true)}
			>
				<PencilSimple size={14} />
			</Button>
		{/if}
		<Button
			variant="ghost"
			size="icon"
			class="h-7 w-7 text-muted-foreground hover:text-foreground"
			aria-label="{m.tracciati_duplicate()} · {name}"
			title={m.tracciati_duplicate()}
			data-testid="custom-duplicate-{entry.id}"
			onclick={duplicate}
		>
			<Copy size={14} />
		</Button>
		<Button
			variant="ghost"
			size="icon"
			class="h-7 w-7 text-muted-foreground hover:text-destructive"
			aria-label="{m.common_delete()} · {name}"
			title={m.common_delete()}
			data-testid="custom-delete-{entry.id}"
			onclick={remove}
		>
			<Trash size={14} />
		</Button>
	</div>
</div>
