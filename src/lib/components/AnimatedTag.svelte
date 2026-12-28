<script lang="ts">
	import { m } from '$lib/paraglide/messages';
</script>

<!-- On a slider that is not the timeline's: what it changes there is a keyframe. -->
<span
	class="rounded bg-primary px-1 text-[10px] leading-4 text-primary-foreground"
	title={m.param_animated_hint()}
>
	{m.param_animated()}
</span>
