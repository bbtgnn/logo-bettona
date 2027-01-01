<script lang="ts">
	import { telaProportion } from '$lib/state/tela.svelte';
	import { m } from '$lib/paraglide/messages';
	import { previewPresenter, type PreviewView } from './preview-presenter.svelte';

	// `view` is set by the (app) layout from the route. The exports are in the sidebars.
	let { view = 'layout' }: { view?: PreviewView } = $props();

	const proportion = $derived.by(() => {
		const { width, height } = telaProportion();
		return width / height;
	});
</script>

<!-- A line says where the Tela ends, but in Anelli, where the mark is on the page: see-through,
     or the mark would move by 1 px from a section to the other.
     The presenter gives the canvas the size it is drawn at; here it is shown whole in the room
     there is, never larger. -->
<div
	class="[container-type:size] flex size-full items-center justify-center"
	style="--proportion: {proportion}"
>
	<!-- A drawing, with a name: nothing in it takes the keyboard. -->
	<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
	<canvas
		{@attach (canvas) => previewPresenter.attach(canvas, () => view)}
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
