import type { StillKind } from '$lib/export/file-name';
import { suspendHistoryWhile } from './history.svelte';

/**
 * What is being exported. The recording of a video (`rendering`) is shared so that whatever
 * would change it can lock itself while it goes on; `progress` goes from 0 to 1, and stays there
 * while the file is finished. `preparing` is the still image that is being made, if any.
 */
export const exportStatus = $state<{
	rendering: boolean;
	progress: number;
	preparing: StillKind | null;
}>({
	rendering: false,
	progress: 0,
	preparing: null
});

// Undo could change the tela or the layout in the middle of a recording, which their own
// controls do not allow.
suspendHistoryWhile(() => exportStatus.rendering);
