export type Arrow = { dx: -1 | 0 | 1; dy: -1 | 0 | 1; times: 1 | 10 };

const DIRECTIONS: Record<string, Pick<Arrow, 'dx' | 'dy'>> = {
	ArrowLeft: { dx: -1, dy: 0 },
	ArrowRight: { dx: 1, dy: 0 },
	ArrowUp: { dx: 0, dy: 1 },
	ArrowDown: { dx: 0, dy: -1 }
};

/**
 * Where an arrow key moves the handle in use: `dy` is 1 upwards, and Shift goes ten times as
 * far. Null for any other key, and with Alt, Ctrl or Cmd, which make it a key of the browser.
 */
export function arrowOf(
	e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>
): Arrow | null {
	if (e.altKey || e.ctrlKey || e.metaKey || !Object.hasOwn(DIRECTIONS, e.key)) return null;
	return { ...DIRECTIONS[e.key], times: e.shiftKey ? 10 : 1 };
}
