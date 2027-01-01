<script lang="ts">
	import { m } from '$lib/paraglide/messages';

	/** `id` is for the `aria-describedby` of the slider above. */
	let { id }: { id: string } = $props();
</script>

<!-- What "animated" means, under a slider that is not the timeline's. -->
<p {id} class="text-xs text-muted-foreground">{m.param_animated_hint()}</p>
