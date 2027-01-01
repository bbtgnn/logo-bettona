<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * What must stay in sight at the bottom of the panel while the rest scrolls. It goes in the
	 * panel's own list, beside the sections: a sticky box does not leave its parent.
	 */
	let { children }: { children: Snippet } = $props();

	/** Tells its height to what scrolls (AppShell), which keeps what has the focus above it. */
	function tellHeight(foot: HTMLElement) {
		const scroller = foot.closest<HTMLElement>('[data-panel-scroller]');
		if (!scroller) return;
		const observer = new ResizeObserver(() =>
			scroller.style.setProperty('--panel-foot', `${foot.offsetHeight}px`)
		);
		observer.observe(foot);
		return () => {
			observer.disconnect();
			scroller.style.removeProperty('--panel-foot');
		};
	}
</script>

<!-- Its line lies on the one under the last section. -->
<div
	{@attach tellHeight}
	class="sticky bottom-0 z-10 -mt-px border-t bg-sidebar px-3 py-2"
	data-panel-foot
>
	{@render children()}
</div>
