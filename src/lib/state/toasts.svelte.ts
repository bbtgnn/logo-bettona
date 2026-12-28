export type ToastAction = {
	label: string;
	run: () => void;
	/** Reactive: the action is offered only while it returns true (default: always). */
	available?: () => boolean;
};
/** `action` is Undo; `secondaryAction` comes after it (e.g. "Go to Rings"). */
export type Toast = {
	id: number;
	message: string;
	action?: ToastAction;
	secondaryAction?: ToastAction;
};

export const TOAST_DURATION_MS = 6000;
export const TOAST_LIMIT = 3;

let items = $state<Toast[]>([]);
let nextId = 1;
const timers: Record<number, ReturnType<typeof setTimeout>> = {};

function clearTimer(id: number): void {
	clearTimeout(timers[id]);
	delete timers[id];
}

/** Reactive list of visible notices, oldest first. */
export const toasts = {
	get items(): Toast[] {
		return items;
	}
};

export function dismissToast(id: number): void {
	clearTimer(id);
	items = items.filter((t) => t.id !== id);
}

export function showToast(input: {
	message: string;
	action?: ToastAction;
	secondaryAction?: ToastAction;
	/** Null: until it is closed. */
	durationMs?: number | null;
}): number {
	const id = nextId++;
	const next = [
		...items,
		{
			id,
			message: input.message,
			action: input.action,
			secondaryAction: input.secondaryAction
		}
	];
	for (const dropped of next.slice(0, Math.max(0, next.length - TOAST_LIMIT)))
		clearTimer(dropped.id);
	items = next.slice(-TOAST_LIMIT);
	const { durationMs = TOAST_DURATION_MS } = input;
	if (durationMs !== null) timers[id] = setTimeout(() => dismissToast(id), durationMs);
	return id;
}
