<script lang="ts">
	import { ringsUsingCurve } from '$lib/state/curve-links';
	import { m } from '$lib/paraglide/messages';

	let { curveId }: { curveId: string } = $props();

	const count = $derived(ringsUsingCurve(curveId).length);
</script>

{#if count > 0}
	<span
		class="shrink-0 rounded bg-muted px-1 text-[10px] text-muted-foreground tabular-nums"
		title={m.tracciati_uses_count({ count })}
		data-testid="curve-uses-{curveId}">×{count}</span
	>
{/if}
