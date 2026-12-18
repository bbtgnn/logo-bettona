<script lang="ts">
	import XIcon from 'phosphor-svelte/lib/X';
	import { Button } from '$lib/shadcn/ui/button/index.js';
	import { m } from '$lib/paraglide/messages';
	import { dismissToast, toasts } from '$lib/state/toasts.svelte';
</script>

<div
	aria-live="polite"
	class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
>
	{#each toasts.items as toast (toast.id)}
		<div
			data-testid="toast"
			class="pointer-events-auto flex items-center gap-2 border border-border bg-popover py-1 pr-1 pl-3 text-xs text-popover-foreground shadow-md"
		>
			<span>{toast.message}</span>
			{#if toast.action && (toast.action.available?.() ?? true)}
				{@const action = toast.action}
				<Button
					variant="outline"
					size="xs"
					data-testid="toast-action"
					onclick={() => {
						action.run();
						dismissToast(toast.id);
					}}
				>
					{action.label}
				</Button>
			{/if}
			{#if toast.secondaryAction && (toast.secondaryAction.available?.() ?? true)}
				{@const secondary = toast.secondaryAction}
				<Button
					variant="outline"
					size="xs"
					data-testid="toast-secondary-action"
					onclick={() => {
						secondary.run();
						dismissToast(toast.id);
					}}
				>
					{secondary.label}
				</Button>
			{/if}
			<Button
				variant="ghost"
				size="icon-xs"
				data-testid="toast-dismiss"
				aria-label={m.toast_dismiss()}
				onclick={() => dismissToast(toast.id)}
			>
				<XIcon />
			</Button>
		</div>
	{/each}
</div>
