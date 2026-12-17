<script lang="ts">
	import type { Path } from '$lib/types';
	import { pathToSvgD, pathBoundingBox } from '$lib/geometry/path-to-svg';

	let { path, size = 96 }: { path: Path; size?: number } = $props();

	type Rendered = { viewBox: string; d: string };

	const rendered = $derived.by<Rendered | null>(() => {
		try {
			const bbox = pathBoundingBox(path);
			const pad = Math.max(bbox.w, bbox.h, 1) * 0.1;
			const viewBox = `${bbox.x - pad} ${bbox.y - pad} ${bbox.w + pad * 2} ${bbox.h + pad * 2}`;
			const d = pathToSvgD(path);
			return { viewBox, d };
		} catch {
			return null;
		}
	});
</script>

{#if rendered}
	<svg
		width={size}
		height={size}
		viewBox={rendered.viewBox}
		class="text-foreground"
		aria-hidden="true"
	>
		<path
			d={rendered.d}
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			vector-effect="non-scaling-stroke"
		/>
	</svg>
{:else}
	<div
		style:width="{size}px"
		style:height="{size}px"
		class="flex items-center justify-center border border-dashed text-sm text-muted-foreground"
	>
		?
	</div>
{/if}
