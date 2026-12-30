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

/** How long each notice stays, for those that go away by themselves. */
const durations: Record<number, number> = {};
let held = false;

function clearTimer(id: number): void {
	clearTimeout(timers[id]);
	delete timers[id];
}

function startTimer(id: number): void {
	if (!held && id in durations) timers[id] = setTimeout(() => dismissToast(id), durations[id]);
}

function forget(id: number): void {
	clearTimer(id);
	delete durations[id];
}

/** The notices are in use: none goes away by itself until `releaseToasts`, or the last is closed. */
export function holdToasts(): void {
	held = true;
	for (const { id } of items) clearTimer(id);
}

/** Each notice has its whole time again. */
export function releaseToasts(): void {
	if (!held) return;
	held = false;
	for (const { id } of items) startTimer(id);
}

/** Reactive list of visible notices, oldest first. */
export const toasts = {
	get items(): Toast[] {
		return items;
	}
};

export function dismissToast(id: number): void {
	forget(id);
	items = items.filter((t) => t.id !== id);
	// What held them may have gone with the last one, without saying so.
	if (items.length === 0) held = false;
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
	for (const dropped of next.slice(0, Math.max(0, next.length - TOAST_LIMIT))) forget(dropped.id);
	items = next.slice(-TOAST_LIMIT);
	const { durationMs = TOAST_DURATION_MS } = input;
	if (durationMs !== null) durations[id] = durationMs;
	startTimer(id);
	return id;
}
