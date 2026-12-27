<script lang="ts">
	import { beforeNavigate, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { leaveAnimation } from '$lib/state/animation';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import { showToast } from '$lib/state/toasts.svelte';
	import { m } from '$lib/paraglide/messages';
	import AudioSourceSection from '$lib/components/AudioSourceSection.svelte';
	import SimpleSection from '$lib/components/SimpleSection.svelte';
	import DataSeriesSection from '$lib/components/DataSeriesSection.svelte';
	import AudioBarsSection from '$lib/components/AudioBarsSection.svelte';
	import AudioZonesSection from '$lib/components/AudioZonesSection.svelte';
	import KaleidoscopeAudioSection from '$lib/components/KaleidoscopeAudioSection.svelte';

	// On navigation rather than on unmount: a language switch remounts this page without
	// leaving it, and must not stop playback.
	const leaves = (to: { url: URL } | null) => !to?.url.pathname.startsWith(resolve('/animate'));

	beforeNavigate((navigation) => {
		// The recording captures the visible canvas: another section would end up in the video.
		if (navigation.willUnload || !exportStatus.rendering || !leaves(navigation.to)) return;
		navigation.cancel();
		showToast({ message: m.animate_leave_while_rendering() });
	});

	onNavigate((navigation) => {
		if (leaves(navigation.to)) leaveAnimation();
	});
</script>

<AudioSourceSection />
<SimpleSection />
<DataSeriesSection />
<AudioBarsSection />
<AudioZonesSection />
<KaleidoscopeAudioSection />
