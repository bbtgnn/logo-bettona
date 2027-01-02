<script lang="ts">
	import { longSideIn } from '$lib/geometry/aspect-ratio';
	import { telaProportion } from '$lib/state/tela.svelte';
	import { m } from '$lib/paraglide/messages';
	import { previewPresenter, type PreviewView } from './preview-presenter.svelte';

	// `view` is set by the (app) layout from the route. The exports are in the sidebars.
	let { view = 'layout' }: { view?: PreviewView } = $props();

	let width = $state(0);
	let height = $state(0);

	const proportion = $derived(telaProportion());
	const longSide = $derived(longSideIn({ width, height }, proportion));
</script>

<!-- A line says where the Tela ends, but in Marchio, where the mark is on the page: see-through,
     or the mark would move by 1 px from a section to the other.
     The canvas is drawn as large as the room there is; the style keeps it whole in the room also
     while the room changes. The room does not depend on what is in it (`container-type`), or each
     would follow the other. -->
<div
	bind:clientWidth={width}
	bind:clientHeight={height}
	class="flex size-full items-center justify-center"
	style="container-type: size; --proportion: {proportion.width / proportion.height}"
>
	<!-- A drawing, with a name: nothing in it takes the keyboard. -->
	<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
	<canvas
		{@attach (canvas) =>
			previewPresenter.attach(
				canvas,
				() => view,
				() => longSide
			)}
		width="600"
		height="600"
		role="img"
		aria-label={m.preview_label()}
		class={[
			'h-auto! max-w-[min(100cqw,calc(100cqh*var(--proportion)))] border',
			view === 'mark' && 'border-transparent'
		]}
	></canvas>
</div>
