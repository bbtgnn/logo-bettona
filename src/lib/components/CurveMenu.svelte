<script lang="ts">
	import { Copy, DotsThree, PencilSimple, Trash } from 'phosphor-svelte';
	import * as DropdownMenu from '$lib/shadcn/ui/dropdown-menu/index.js';
	import { m } from '$lib/paraglide/messages';
	import { deleteCurveWithUndo } from '$lib/state/curve-actions';
	import { curveName } from '$lib/state/curve-name';
	import { duplicateEntry } from '$lib/state/path-library';
	import type { PathLibraryEntry } from '$lib/types';
	import { curveTile, focusSoon } from './return-focus';

	/** What can be done to a curve of the designer, beside applying it. */
	let {
		entry,
		tabindex = 0,
		class: className,
		onrename
	}: {
		entry: PathLibraryEntry;
		tabindex?: 0 | -1;
		class?: string;
		onrename: () => void;
	} = $props();

	/** What was chosen moves the focus: the menu does not take it back to its button. */
	let focusMoves = false;

	function handleClosed(e: Event) {
		if (focusMoves) e.preventDefault();
		focusMoves = false;
	}

	function rename() {
		focusMoves = true;
		onrename();
	}

	function duplicate() {
		focusMoves = true;
		focusSoon(curveTile(duplicateEntry(entry).id));
	}

	function remove() {
		focusMoves = true;
		const curves = [...document.querySelectorAll<HTMLElement>('[data-curve-tile]')];
		const at = curves.findIndex((tile) => tile.dataset.curveTile === entry.id);
		const beside = curves[at + 1] ?? curves[at - 1];
		deleteCurveWithUndo(entry);
		focusSoon(() => beside);
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		class={[
			'inline-flex size-6 items-center justify-center text-muted-foreground hover:text-foreground touch:size-11',
			className
		]}
		{tabindex}
		aria-label="{m.curve_actions()} · {curveName(entry)}"
		data-testid="curve-menu-{entry.id}"
	>
		<DotsThree size={16} weight="bold" />
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-auto" onCloseAutoFocus={handleClosed}>
		<DropdownMenu.Item onSelect={rename} data-testid="curve-rename-{entry.id}">
			<PencilSimple size={14} />
			{m.tracciati_rename()}
		</DropdownMenu.Item>
		<DropdownMenu.Item onSelect={duplicate} data-testid="curve-duplicate-{entry.id}">
			<Copy size={14} />
			{m.tracciati_duplicate()}
		</DropdownMenu.Item>
		<DropdownMenu.Item
			variant="destructive"
			onSelect={remove}
			data-testid="curve-delete-{entry.id}"
		>
			<Trash size={14} />
			{m.common_delete()}
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
