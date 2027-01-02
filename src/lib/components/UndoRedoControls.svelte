<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { ArrowCounterClockwise, ArrowClockwise } from 'phosphor-svelte';
	import { addRingButton, keepFocus, wholeMark } from './return-focus';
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

	let undoButton = $state<HTMLElement | null>(null);
	let redoButton = $state<HTMLElement | null>(null);

	// A step can take away what has the focus. The button of the last step goes off: the other one
	// has what was just done. In Marchio, a ring that goes away leaves the whole mark chosen.
	function step(go: () => void) {
		const had = document.activeElement;
		const other = had === undoButton ? redoButton : had === redoButton ? undoButton : null;
		keepFocus(() => other, wholeMark, addRingButton);
		go();
	}

	const undo = () => step(() => history.undo());
	const redo = () => step(() => history.redo());

	function onkeydown(event: KeyboardEvent) {
		if (!(event.metaKey || event.ctrlKey)) return;
		const key = event.key.toLowerCase();
		const isUndoRedo = key === 'z' || (key === 'y' && event.ctrlKey);
		if (!isUndoRedo || isTextTarget(event.target)) return;
		event.preventDefault();
		if (key === 'y' || event.shiftKey) redo();
		else undo();
	}
</script>

<svelte:window {onkeydown} />

<div class="flex items-center gap-1">
	<Button
		bind:ref={undoButton}
		variant="ghost"
		size="icon"
		data-testid="history-undo"
		aria-label={m.header_undo()}
		title={m.header_undo()}
		disabled={!history.canUndo}
		onclick={undo}
	>
		<ArrowCounterClockwise />
	</Button>
	<Button
		bind:ref={redoButton}
		variant="ghost"
		size="icon"
		data-testid="history-redo"
		aria-label={m.header_redo()}
		title={m.header_redo()}
		disabled={!history.canRedo}
		onclick={redo}
	>
		<ArrowClockwise />
	</Button>
</div>
