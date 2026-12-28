import { suspendHistoryWhile } from './history.svelte';

/**
 * The recording of a video, shared so that whatever would change it can lock itself while
 * it goes on. `progress` goes from 0 to 1.
 */
export const exportStatus = $state<{ rendering: boolean; progress: number }>({
	rendering: false,
	progress: 0
});

// Undo could change the tela or the layout in the middle of a recording, which their own
// controls do not allow.
suspendHistoryWhile(() => exportStatus.rendering);
