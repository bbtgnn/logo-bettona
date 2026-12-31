<script lang="ts">
	import { keepFocus } from './return-focus';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale, switchLocale } from '$lib/state/locale.svelte';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import type { Locale } from '$lib/paraglide/runtime';

	const OPTIONS: { value: Locale; label: string; flag: string }[] = [
		{ value: 'en', label: 'eng', flag: '🇬🇧' },
		{ value: 'it', label: 'ita', flag: '🇮🇹' }
	];

	// The page is drawn again in the new language, this menu with it.
	function change(next: Locale) {
		keepFocus(() => document.getElementById('language'));
		switchLocale(next);
	}
</script>

<label class="flex items-center gap-1 text-sm text-muted-foreground">
	<span class="sr-only">{m.header_language()}</span>
	<select
		id="language"
		data-testid="language-switcher"
		aria-label={m.header_language()}
		class="h-8 w-auto min-w-[5.5rem] rounded border bg-background py-1 text-sm disabled:opacity-50"
		disabled={exportStatus.rendering}
		value={currentLocale()}
		onchange={(e) => change((e.currentTarget as HTMLSelectElement).value as Locale)}
	>
		{#each OPTIONS as opt (opt.value)}
			<option value={opt.value}>{opt.flag} {opt.label}</option>
		{/each}
	</select>
</label>
