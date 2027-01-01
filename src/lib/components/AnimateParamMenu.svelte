<script lang="ts">
	import { Plus } from 'phosphor-svelte';
	import { buttonVariants } from '$lib/shadcn/ui/button/index.js';
	import * as DropdownMenu from '$lib/shadcn/ui/dropdown-menu/index.js';
	import { m } from '$lib/paraglide/messages';
	import type { AnimatableParam } from '$lib/state/animatable-params';
	import { animatableGroups, animateParam } from '$lib/state/animation';
	import { keyframes } from '$lib/state/keyframes.svelte';
	import { groupName, hiddenText, nameInGroup } from './animatable-group-text';

	/** `keyframeId` is the keyframe made at the playhead, if the param had none. */
	let { onadded }: { onadded: (param: AnimatableParam, keyframeId: string | null) => void } =
		$props();

	let trigger = $state<HTMLElement | null>(null);

	export function focus() {
		trigger?.focus();
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		bind:ref={trigger}
		class={buttonVariants({ variant: 'outline', size: 'sm' })}
		data-testid="timeline-animate"
	>
		<Plus size={12} />
		{m.timeline_animate()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="start" class="w-auto min-w-52">
		{#each animatableGroups() as group (group.id)}
			<!-- A morph on hold can be prepared for when it comes back. -->
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger
					disabled={group.hidden !== null && group.hidden !== 'morph-held'}
					class="data-disabled:text-muted-foreground data-disabled:[&_svg]:opacity-40"
					data-testid="timeline-group-{group.id}"
				>
					<span class="flex flex-col">
						{groupName(group.id)}
						{#if group.hidden}
							<span class="text-xs">{hiddenText(group.hidden)}</span>
						{/if}
					</span>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent class="max-h-80 w-auto min-w-44 overflow-y-auto">
					{#each group.params as param (param.id)}
						{@const animated = keyframes.tracks[param.id]?.enabled ?? false}
						<DropdownMenu.CheckboxItem
							checked={animated}
							disabled={animated}
							closeOnSelect
							onSelect={() => onadded(param, animateParam(param))}
							data-testid="timeline-param-{param.id}"
						>
							{nameInGroup(param)}
						</DropdownMenu.CheckboxItem>
					{/each}
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
