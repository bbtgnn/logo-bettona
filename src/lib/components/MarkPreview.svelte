<script lang="ts">
	import paper from 'paper';
	import { createRenderPipeline } from '$lib/geometry/render-pipeline';
	import { highlightRings } from '$lib/geometry/mark-highlight';
	import { markScene } from '$lib/state/mark-scene';
	import type { ApplyTarget } from '$lib/state/path-library';
	import { background as compositionBackground } from '$lib/state/background.svelte';
	import { m } from '$lib/paraglide/messages';
	import { paperCanvas } from './paper-canvas.svelte';

	let {
		curveId,
		target,
		size = 360
	}: {
		curveId: string;
		/** When set, the mark as it would be with the curve applied there. */
		target?: ApplyTarget;
		/** Side of the drawing, in CSS px; with less room it is shown whole, smaller. */
		size?: number;
	} = $props();

	const pipeline = createRenderPipeline();

	function draw(scope: paper.PaperScope) {
		const { mark, highlighted } = markScene(curveId, target);
		const background = compositionBackground.color;
		const { ringItems } = pipeline.render({
			composition: mark,
			scope,
			viewport: { width: size, height: size, padding: 20 },
			ignoreWave: true,
			ignoreZoneDrive: true
		});
		scope.activate();
		highlightRings(ringItems, highlighted);
		const fill = new paper.Path.Rectangle(scope.view.bounds);
		fill.fillColor = new paper.Color(background);
		fill.sendToBack();
		scope.view.update();
	}
</script>

<!-- A drawing, with a name: nothing in it takes the keyboard. -->
<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
<canvas
	{@attach paperCanvas(draw, { dispose: () => pipeline.dispose() })}
	width={size}
	height={size}
	style:width="{size}px"
	class="h-auto! max-w-full rounded border"
	role="img"
	aria-label={m.preview_label()}
	data-testid="mark-preview"
></canvas>
