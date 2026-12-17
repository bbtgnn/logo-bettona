<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { ArrowCounterClockwise, ArrowClockwise } from 'phosphor-svelte';
	import { m } from '$lib/paraglide/messages';
	import { history } from '$lib/state/history.svelte';

	// Inputs that edit text have an undo of their own. Others (range, checkbox, color…)
	// keep the focus after use but have nothing to undo: there the shortcut is the project's.
	const TEXT_INPUT_TYPES = [
		'text',
		'search',
		'url',
		'tel',
		'email',
		'password',
		'number',
		'date',
		'datetime-local',
		'month',
		'time',
		'week'
	];

	function isTextTarget(target: EventTarget | null): boolean {
		if (target instanceof HTMLInputElement) return TEXT_INPUT_TYPES.includes(target.type);
		return (
			target instanceof HTMLTextAreaElement ||
			(target instanceof HTMLElement && target.isContentEditable)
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
