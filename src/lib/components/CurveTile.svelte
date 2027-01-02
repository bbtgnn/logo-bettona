<script lang="ts">
	import { ringOutline } from '$lib/geometry/ring-outline';
	import { Input } from '$lib/shadcn/ui/input/index.js';
	import { m } from '$lib/paraglide/messages';
	import { curveName } from '$lib/state/curve-name';
	import { renameEntry } from '$lib/state/path-library';
	import { selection, tryCurve } from '$lib/state/selection.svelte';
	import type { PathLibraryEntry } from '$lib/types';
	import CurveMenu from './CurveMenu.svelte';
	import PathThumbnail from './PathThumbnail.svelte';
	import { focusSoon } from './return-focus';

	/**
	 * A curve, drawn as the ring it makes. The focus from the keyboard shows it in the mark, and
	 * so does the pointer (`CurveChooser`); pressed, it is applied. The designer's own have a menu.
	 */
	let {
		entry,
		inUse,
		usedBy,
		arrivalOf,
		losesArrival,
		ringHeight,
		copies,
		tabindex,
		onapply
	}: {
		entry: PathLibraryEntry;
		/** The ring the curve is for starts from it. */
		inUse: boolean;
		/** The other rings that start from it, by name. */
		usedBy: string;
		/** The rings that arrive at it, by name. */
		arrivalOf: string;
		/** Applied, it takes the arrival shape of the ring away. */
		losesArrival: boolean;
		ringHeight: number;
		copies: number;
		tabindex: 0 | -1;
		onapply: () => void;
	} = $props();

	const name = $derived(curveName(entry));
	const outline = $derived(ringOutline(entry.path, ringHeight, copies));
	const tried = $derived(selection.triedCurveId === entry.id);
	const spoken = $derived(
		[
			name,
			usedBy && m.tracciati_used_by({ rings: usedBy }),
			arrivalOf && m.tracciati_arrival_of({ rings: arrivalOf }),
			losesArrival && m.apply_morph_warning()
		]
			.filter(Boolean)
			.join(' · ')
	);

	let renaming = $state(false);
	let box = $state<HTMLElement>();
	const menuButton = () => box?.querySelector('[aria-haspopup="menu"]');

	function commitRename(value: string) {
		// Escape and Enter take the field away, and the browser then says that it lost the focus.
		if (!renaming) return;
		renaming = false;
		renameEntry(entry.id, value);
	}

	function handleRenameKey(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		// The arrows, and Home and End, are of the field here.
		e.stopPropagation();
		if (e.key === 'Enter') commitRename(e.currentTarget.value);
		else if (e.key === 'Escape') renaming = false;
		else return;
		// Or the button of the menu, with the focus by then, would be pressed by the same key.
		e.preventDefault();
		focusSoon(menuButton);
	}

	function autofocus(field: HTMLInputElement) {
		field.focus();
		field.select();
	}

	function forgetOnRemove() {
		const { id } = entry;
		return () => {
			if (selection.triedCurveId === id) tryCurve(null);
		};
	}
</script>

<div bind:this={box} class="relative">
	<button
		{@attach forgetOnRemove}
		type="button"
		class={[
			'flex h-full w-full scroll-my-2 flex-col items-center gap-0.5 rounded border px-1 pt-1.5 pb-1 text-xs aria-pressed:border-2 aria-pressed:border-foreground aria-pressed:px-[3px] aria-pressed:pt-[5px] aria-pressed:pb-[3px]',
			tried ? 'bg-muted' : 'bg-background'
		]}
		{tabindex}
		aria-pressed={inUse}
		aria-label={spoken}
		title={spoken}
		onfocus={(e) => {
			if (e.currentTarget.matches(':focus-visible')) tryCurve(entry.id);
		}}
		onblur={() => {
			if (tried) tryCurve(null);
		}}
		onclick={(e) => {
			// Applying can move the page: a second press in a row falls on another curve.
			if (e.detail < 2) onapply();
		}}
		data-curve-tile={entry.id}
		data-testid="curve-tile-{entry.id}"
	>
		{#if outline}
			<svg viewBox={outline.viewBox} class="size-16 fill-foreground" aria-hidden="true">
				<path d={outline.d} />
			</svg>
		{:else}
			<PathThumbnail path={entry.path} size={64} />
		{/if}
		<!-- The second line keeps its room, or the curves would move when one is applied. -->
		<span class="flex w-full flex-col">
			<span class="truncate">{name}</span>
			<span class="h-4 truncate" class:text-muted-foreground={!tried}>{usedBy}</span>
		</span>
	</button>
	{#if renaming}
		<Input
			{@attach autofocus}
			value={entry.name}
			aria-label={m.tracciati_curve_name()}
			class="absolute inset-x-1 bottom-1 h-8 w-auto bg-background text-xs"
			onblur={(e) => commitRename((e.target as HTMLInputElement).value)}
			onkeydown={handleRenameKey}
			data-testid="curve-rename-input-{entry.id}"
		/>
	{:else if !entry.builtin}
		<CurveMenu
			{entry}
			{tabindex}
			class="absolute top-0.5 right-0.5 touch:top-0 touch:right-0 touch:items-start touch:justify-end touch:p-1"
			onrename={() => (renaming = true)}
		/>
	{/if}
</div>
