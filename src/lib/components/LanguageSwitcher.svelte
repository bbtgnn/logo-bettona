<script lang="ts">
	import { keepFocus } from './return-focus';
	import { m } from '$lib/paraglide/messages';
	import { currentLocale, switchLocale } from '$lib/state/locale.svelte';
	import { exportStatus } from '$lib/state/export-status.svelte';
	import type { Locale } from '$lib/paraglide/runtime';

	// Each in its own language, for who does not read the one of the page.
	const OPTIONS: { value: Locale; label: string }[] = [
		{ value: 'en', label: 'English' },
		{ value: 'it', label: 'Italiano' }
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
		class="h-8 w-auto rounded border bg-background py-1 text-xs disabled:opacity-50"
		disabled={exportStatus.rendering}
		value={currentLocale()}
		onchange={(e) => change((e.currentTarget as HTMLSelectElement).value as Locale)}
	>
		{#each OPTIONS as opt (opt.value)}
			<option value={opt.value} lang={opt.value}>{opt.label}</option>
		{/each}
	</select>
</label>
