<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { startFromBettona } from '$lib/state/presets';
	import { keepFocus } from './return-focus';
	import { m } from '$lib/paraglide/messages';

	type Door = { label: string; detail: string; testid: string; onclick: () => void };

	/**
	 * `firstDoor` is the way to a first curve: in Tracciati it uses the selected one.
	 * `framed` draws the box; off when the caller already draws one.
	 */
	let { firstDoor, framed = true }: { firstDoor: Door; framed?: boolean } = $props();

	const id = $props.id();

	// With a ring in the mark, these doors go away.
	function open(door: () => void) {
		keepFocus();
		door();
	}
</script>

<div
	class={[
		'flex w-full max-w-xs flex-col gap-4 text-sm',
		framed && 'rounded-md border bg-muted/30 p-4'
	]}
	data-testid="empty-mark"
>
	<p class="font-medium">{m.empty_mark_title()}</p>
	<div class="flex flex-col gap-1">
		<Button
			data-testid={firstDoor.testid}
			aria-describedby="{id}-first"
			onclick={() => open(firstDoor.onclick)}
		>
			{firstDoor.label}
		</Button>
		<span class="text-xs text-muted-foreground">
			<span aria-hidden="true">→</span>
			<span id="{id}-first">{firstDoor.detail}</span>
		</span>
	</div>
	<div class="flex flex-col gap-1">
		<Button
			variant="outline"
			data-testid="empty-mark-bettona"
			aria-describedby="{id}-bettona"
			onclick={() => open(startFromBettona)}
		>
			{m.empty_mark_bettona()}
		</Button>
		<span id="{id}-bettona" class="text-xs text-muted-foreground">
			{m.empty_mark_bettona_detail()}
		</span>
	</div>
</div>
