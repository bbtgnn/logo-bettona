<script lang="ts">
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { layout, setLayoutMode } from '$lib/state/layout.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

<div class="flex flex-col gap-2 p-2">
	<span class="text-xs font-medium">{m.composition_layout()}</span>
	<div class="flex gap-1" role="group" aria-label={m.composition_layout()}>
		<Button
			variant={layout.mode === 'kaleidoscope' ? 'outline' : 'default'}
			class="flex-1"
			aria-pressed={layout.mode !== 'kaleidoscope'}
			data-testid="layout-poster"
			onclick={() => setLayoutMode('single')}
		>
			{m.composition_layout_poster()}
		</Button>
		<Button
			variant={layout.mode === 'kaleidoscope' ? 'default' : 'outline'}
			class="flex-1"
			aria-pressed={layout.mode === 'kaleidoscope'}
			data-testid="layout-kaleidoscope"
			onclick={() => setLayoutMode('kaleidoscope')}
		>
			{m.composition_layout_kaleidoscope()}
		</Button>
	</div>
	{#if layout.mode !== 'kaleidoscope'}
		<p class="text-[10px] text-muted-foreground">{m.composition_poster_hint()}</p>
	{/if}
</div>
