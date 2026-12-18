<script lang="ts">
	import paper from 'paper';
	import type { DrawableComposition } from '$lib/types';
	import { createRenderPipeline } from '$lib/geometry/render-pipeline';
	import { CANDIDATE_RING_ID, highlightRings } from '$lib/geometry/mark-highlight';
	import { drawableComposition, findCurve, ringsUsingCurve } from '$lib/state/curve-links';
	import { getCompositionBackgroundColor } from '$lib/state/composition';
	import { paperCanvas } from './paper-canvas.svelte';

	let { curveId, size = 360 }: { curveId: string; size?: number } = $props();

	const pipeline = createRenderPipeline();

	/**
	 * The mark as Anelli shows it, still. When no ring uses the curve, it is added where a
	 * new ring would go, outside the others, to be drawn dashed.
	 */
	function markWithCurve(): { mark: DrawableComposition; users: Set<string> } {
		const mark = drawableComposition();
		const users = new Set(ringsUsingCurve(curveId).map((index) => mark.rings[index].id));
		const curve = findCurve(curveId);
		if (users.size > 0 || !curve) return { mark, users };
		const candidate = {
			id: CANDIDATE_RING_ID,
			color: '#000000',
			templatePath: curve.path,
			secondaryTemplatePath: null,
			morphT: 0,
			ringHeight: 0.12
		};
		return { mark: { ...mark, rings: [...mark.rings, candidate] }, users };
	}

	function draw(scope: paper.PaperScope) {
		const { mark, users } = markWithCurve();
		const background = getCompositionBackgroundColor();
		const { ringItems } = pipeline.render({
			composition: mark,
			scope,
			viewport: { width: size, height: size, padding: 20 },
			ignoreWave: true,
			ignoreZoneDrive: true
		});
		scope.activate();
		highlightRings(ringItems, users);
		const fill = new paper.Path.Rectangle(scope.view.bounds);
		fill.fillColor = new paper.Color(background);
		fill.sendToBack();
		scope.view.update();
	}
</script>

<canvas
	{@attach paperCanvas(draw, { dispose: () => pipeline.dispose() })}
	width={size}
	height={size}
	style:width="{size}px"
	style:height="{size}px"
	class="rounded border"
	aria-hidden="true"
	data-testid="mark-preview"
></canvas>
