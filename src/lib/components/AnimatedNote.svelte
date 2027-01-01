<script lang="ts">
	import { m } from '$lib/paraglide/messages';

	/** `id` is for the `aria-describedby` of the slider above. */
	let { id }: { id: string } = $props();
</script>

<!-- What "animated" means, under a slider that is not the timeline's. -->
<p {id} class="mt-0.5 text-xs text-muted-foreground touch:mt-2">{m.param_animated_hint()}</p>
