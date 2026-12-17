<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { ArrowCounterClockwise, ArrowClockwise } from 'phosphor-svelte';
	import { m } from '$lib/paraglide/messages';
	import { history } from '$lib/state/history.svelte';

	function isTextTarget(target: EventTarget | null): boolean {
		if (!(target instanceof HTMLElement)) return false;
		return (
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement ||
			target.isContentEditable
		);
	}

	function onkeydown(event: KeyboardEvent) {
		if (!(event.metaKey || event.ctrlKey)) return;
		const key = event.key.toLowerCase();
		const isUndoRedo = key === 'z' || (key === 'y' && event.ctrlKey);
		if (!isUndoRedo || isTextTarget(event.target)) return;
		event.preventDefault();
		if (key === 'y' || event.shiftKey) history.redo();
		else history.undo();
	}
</script>

<svelte:window {onkeydown} />

<div class="flex items-center gap-1">
	<Button
		variant="ghost"
		size="icon"
		data-testid="history-undo"
		aria-label={m.header_undo()}
		title={m.header_undo()}
		disabled={!history.canUndo}
		onclick={() => history.undo()}
	>
		<ArrowCounterClockwise />
	</Button>
	<Button
		variant="ghost"
		size="icon"
		data-testid="history-redo"
		aria-label={m.header_redo()}
		title={m.header_redo()}
		disabled={!history.canRedo}
		onclick={() => history.redo()}
	>
		<ArrowClockwise />
	</Button>
</div>
