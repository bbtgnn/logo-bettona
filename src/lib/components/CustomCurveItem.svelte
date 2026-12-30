<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { Trash, Copy, PencilSimple } from 'phosphor-svelte';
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

	// Focus + select the rename field as soon as it mounts (when `renaming` flips on).
	function autofocus(node: HTMLInputElement) {
		node.focus();
		node.select();
	}
</script>

<div
	class="rounded-md border"
	class:border-primary={selected}
	data-testid="custom-curve-{entry.id}"
>
	<div class="flex items-center gap-1 p-1.5">
		{#if renaming}
			<Input
				{@attach autofocus}
				data-testid="custom-rename-input-{entry.id}"
				value={entry.name}
				aria-label={m.tracciati_curve_name()}
				class="h-7 flex-1 text-xs"
				onblur={(e) => commitRename((e.target as HTMLInputElement).value)}
				onkeydown={(e) => {
					if (e.key === 'Enter') commitRename((e.target as HTMLInputElement).value);
					else if (e.key === 'Escape') renaming = false;
				}}
			/>
		{:else}
			<button
				type="button"
				data-testid="custom-name-{entry.id}"
				aria-current={selected ? 'true' : undefined}
				class="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-left text-xs hover:bg-muted"
				onclick={() => onselect(entry.id)}
			>
				<PathThumbnail path={entry.path} size={20} />
				<span class="truncate">{name}</span>
				<CurveUses curveId={entry.id} />
			</button>
			<Button
				variant="ghost"
				size="icon"
				class="h-7 w-7 text-muted-foreground hover:text-foreground"
				aria-label="{m.tracciati_rename()} · {name}"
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
			data-testid="custom-duplicate-{entry.id}"
			onclick={() => onselect(duplicateEntry(entry).id)}
		>
			<Copy size={14} />
		</Button>
		<Button
			variant="ghost"
			size="icon"
			class="h-7 w-7 text-muted-foreground hover:text-destructive"
			aria-label="{m.common_delete()} · {name}"
			data-testid="custom-delete-{entry.id}"
			onclick={() => deleteCurveWithUndo(entry)}
		>
			<Trash size={14} />
		</Button>
	</div>
</div>
