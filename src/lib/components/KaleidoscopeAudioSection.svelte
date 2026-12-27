<script lang="ts">
	import SidebarCollapsible from './SidebarCollapsible.svelte';
	import { kaleidoscope, setFollowAudio } from '$lib/state/kaleidoscope.svelte';
	import { layout } from '$lib/state/layout.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

{#if layout.mode === 'kaleidoscope'}
	<SidebarCollapsible>
		{#snippet trigger()}
			{m.animate_kaleidoscope_audio()}
		{/snippet}

		{#snippet content()}
			<div class="flex flex-col gap-1.5">
				<label class="flex items-center gap-2 text-xs font-medium">
					<input
						type="checkbox"
						data-testid="kaleidoscope-follow-audio"
						checked={kaleidoscope.followAudio}
						onchange={(e) => setFollowAudio((e.target as HTMLInputElement).checked)}
					/>
					{m.animate_kaleidoscope_follow()}
				</label>
				{#if !kaleidoscope.followAudio}
					<p class="text-[11px] text-muted-foreground">{m.animate_kaleidoscope_still()}</p>
				{/if}
			</div>
		{/snippet}
	</SidebarCollapsible>
{/if}
