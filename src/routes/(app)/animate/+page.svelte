<script lang="ts">
	import { beforeNavigate, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { leaveAnimation } from '$lib/state/animation';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { showToast } from '$lib/state/toasts.svelte';
	import { m } from '$lib/paraglide/messages';
	import AudioSourceSection from '$lib/components/AudioSourceSection.svelte';
	import CurveEditorPanel from '$lib/components/CurveEditorPanel.svelte';
	import EffectsSection from '$lib/components/EffectsSection.svelte';
	import ExportVideoSection from '$lib/components/ExportVideoSection.svelte';
	import KaleidoscopeAudioSection from '$lib/components/KaleidoscopeAudioSection.svelte';

	/** The ring whose arrival shape is open in the editor panel. */
	let editingRingId = $state<string | null>(null);

	// On navigation rather than on unmount: a language switch remounts this page without
	// leaving it, and must not stop playback.
	const leaves = (to: { url: URL } | null) => !to?.url.pathname.startsWith(resolve('/animate'));

	beforeNavigate((navigation) => {
		// Leaving pauses the timeline, and the video with it.
		if (navigation.willUnload || !exportStatus.rendering || !leaves(navigation.to)) return;
		navigation.cancel();
		showToast({ message: m.animate_leave_while_rendering() });
	});

	onNavigate((navigation) => {
		if (leaves(navigation.to)) leaveAnimation();
	});
</script>

<svelte:head><title>{m.animate_page_title()}</title></svelte:head>

<!-- A change of source or effect would end up in the video. -->
<div
	inert={exportStatus.rendering}
	class={['divide-y divide-border', exportStatus.rendering && 'opacity-50']}
	data-testid="animate-settings"
>
	<AudioSourceSection />
	<EffectsSection onedit={(ringId) => (editingRingId = ringId)} />
	<KaleidoscopeAudioSection />
</div>
<ExportVideoSection />

{#if editingRingId}
	<CurveEditorPanel ringId={editingRingId} slot="arrival" onclose={() => (editingRingId = null)} />
{/if}
