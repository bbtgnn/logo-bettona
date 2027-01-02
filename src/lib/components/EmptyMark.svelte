<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { startFromBettona } from '$lib/state/presets';
	import { keepFocus } from './return-focus';
	import { m } from '$lib/paraglide/messages';

	/** `onchoose` is the way to a first curve. */
	let { onchoose }: { onchoose: () => void } = $props();

	const id = $props.id();

	// With a ring in the mark, these doors go away.
	function open(door: () => void) {
		keepFocus();
		door();
	}
</script>

<div
	class="flex w-full max-w-xs flex-col gap-4 rounded-md border bg-muted/30 p-4 text-sm"
	data-testid="empty-mark"
>
	<p class="font-medium">{m.empty_mark_title()}</p>
	<div class="flex flex-col gap-1">
		<Button
			data-testid="empty-mark-choose-curve"
			aria-describedby="{id}-first"
			onclick={() => open(onchoose)}
		>
			{m.empty_mark_choose_curve()}
		</Button>
		<span id="{id}-first" class="text-xs text-muted-foreground">{m.empty_mark_choose_detail()}</span
		>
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
