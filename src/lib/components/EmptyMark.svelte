<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { startFromBettona } from '$lib/state/presets';
	import { m } from '$lib/paraglide/messages';

	type Door = { label: string; detail: string; testid: string; onclick: () => void };

	/** `firstDoor` is the way to a first curve: in Tracciati it uses the selected one. */
	let { firstDoor }: { firstDoor: Door } = $props();
</script>

<div
	class="flex w-full max-w-xs flex-col gap-4 rounded-md border bg-muted/30 p-4 text-sm"
	data-testid="empty-mark"
>
	<p class="font-medium">{m.empty_mark_title()}</p>
	<div class="flex flex-col gap-1">
		<Button data-testid={firstDoor.testid} onclick={firstDoor.onclick}>{firstDoor.label}</Button>
		<span class="text-xs text-muted-foreground">→ {firstDoor.detail}</span>
	</div>
	<div class="flex flex-col gap-1">
		<Button variant="outline" data-testid="empty-mark-bettona" onclick={startFromBettona}>
			{m.empty_mark_bettona()}
		</Button>
		<span class="text-xs text-muted-foreground">{m.empty_mark_bettona_detail()}</span>
	</div>
</div>
