<script lang="ts">
	import { previewPresenter, type PreviewView } from './preview-presenter.svelte';

	// `view` is set by the (app) layout from the route. The exports are in the sidebars.
	let { view = 'layout' }: { view?: PreviewView } = $props();
</script>

<div class="flex shrink-0 flex-col items-center gap-3">
	<canvas
		{@attach (canvas) => previewPresenter.attach(canvas, () => view)}
		width="600"
		height="600"
		class="rounded-lg border"
	></canvas>
</div>
