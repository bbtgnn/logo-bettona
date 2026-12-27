import { suspendHistoryWhile } from './history.svelte';

/**
 * Shared animation-export status, so controls outside PreviewCanvas (e.g. the Canvas
 * aspect-ratio selector) can disable themselves while a render is in progress.
 */
export const exportStatus = $state<{ rendering: boolean }>({ rendering: false });

// Undo could change the tela or the layout in the middle of a recording, which their own
// controls do not allow.
suspendHistoryWhile(() => exportStatus.rendering);
