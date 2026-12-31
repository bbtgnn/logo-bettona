<script lang="ts">
	import XIcon from 'phosphor-svelte/lib/X';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { focusSoon } from './return-focus';
	import { m } from '$lib/paraglide/messages';
	import { dismissToast, holdToasts, releaseToasts, toasts } from '$lib/state/toasts.svelte';

	let box = $state<HTMLElement>();
	/** What had the focus before it came into a notice. */
	let before: Element | null = null;
	let pointed = false;

	// A notice that goes away under the pointer takes the end of the pointing with it: the next
	// move elsewhere says it.
	$effect(() => {
		if (toasts.items.length === 0) pointed = false;
	});
	function onpointermove(e: PointerEvent) {
		if (!pointed || box?.contains(e.target as Node)) return;
		pointed = false;
		release();
	}

	function release() {
		if (!pointed && !box?.contains(document.activeElement)) releaseToasts();
	}

	function onfocusin(e: FocusEvent) {
		const from = e.relatedTarget as Element | null;
		if (!from || !box?.contains(from)) before = from;
		holdToasts();
	}

	/** Runs a button of a notice, which goes away with it. */
	async function press(id: number, run?: () => void) {
		const inUse = box?.contains(document.activeElement);
		run?.();
		dismissToast(id);
		if (inUse) await focusSoon(() => before);
		release();
	}
</script>

<svelte:window {onpointermove} />

<!-- Under the header, over the edge of the mark: elsewhere it would cover controls. Beside the
     panel, not on it (layout.css), but above the side panels that open over the page (z-50). -->
<div
	bind:this={box}
	{onfocusin}
	onfocusout={release}
	onpointerenter={() => {
		pointed = true;
		holdToasts();
	}}
	onpointerleave={() => {
		pointed = false;
		release();
	}}
	role="group"
	aria-live="polite"
	class="pointer-events-none fixed top-[calc(4.5rem+var(--strip,0px))] right-0 left-(--panel-room) z-60 flex flex-col items-center gap-2 px-4"
>
	{#each toasts.items as toast (toast.id)}
		<div
			data-testid="toast"
			class="pointer-events-auto flex items-center gap-2 rounded border border-border bg-popover py-1 pr-1 pl-3 text-xs text-popover-foreground shadow-md"
		>
			<span class="min-w-0">{toast.message}</span>
			{#if toast.action && (toast.action.available?.() ?? true)}
				{@const action = toast.action}
				<Button
					variant="outline"
					size="xs"
					data-testid="toast-action"
					onclick={() => press(toast.id, action.run)}
				>
					{action.label}
				</Button>
			{/if}
			{#if toast.secondaryAction && (toast.secondaryAction.available?.() ?? true)}
				{@const secondary = toast.secondaryAction}
				<Button
					variant="outline"
					size="xs"
					data-testid="toast-secondary-action"
					onclick={() => press(toast.id, secondary.run)}
				>
					{secondary.label}
				</Button>
			{/if}
			<Button
				variant="ghost"
				size="icon-xs"
				data-testid="toast-dismiss"
				aria-label={m.toast_dismiss()}
				onclick={() => press(toast.id)}
			>
				<XIcon />
			</Button>
		</div>
	{/each}
</div>
