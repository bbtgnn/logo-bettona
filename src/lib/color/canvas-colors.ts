/**
 * The colours of the interface for what is drawn by code (paper.js, canvas), which cannot read
 * the tokens of `routes/layout.css`: the same colours, written here once. The colours of the
 * mark are the designer's, and are not here.
 */
export const CANVAS_COLORS = {
	/** `--foreground`: points, handles, where time is. */
	ink: '#0a0a0a',
	/** `--muted-foreground`: what is only a proposal. */
	pencil: '#737373',
	/** Lines that explain a drawing: the frame, the line to a handle, the wave of a song. */
	line: '#a1a1a1',
	grid: '#d4d4d4',
	/** `--signal-selection`: what is chosen. */
	selection: '#0084d1'
} as const;
