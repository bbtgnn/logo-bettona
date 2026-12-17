import { flushSync, untrack } from 'svelte';

/**
 * The session's undo history (never saved between visits). Each registered store is
 * compared, through its JSON snapshot, with a baseline: whatever differs joins the
 * pending step, which closes once changes stop for `HISTORY_SETTLE_MS` or when the
 * pointer is released (so a drag is one step however long it lasts). Undo and redo put
 * back the "before" / "after" snapshots of every store the step touched.
 * While any `suspendHistoryWhile` predicate is true (e.g. during playback) nothing is
 * recorded, undo and redo are refused, and what changed meanwhile becomes the baseline.
 */
export type UndoableHandle = {
	/** Names the store inside a step; unique among registered stores. */
	key: string;
	/** The store's current value as JSON. Runs inside an effect: what it reads is tracked. */
	snapshot: () => string;
	/** Puts back a value returned by `snapshot`. */
	restore: (json: string) => void;
};

export type UndoableRegistration = {
	/** The store's current value becomes its baseline, without a step (e.g. another tab's write). */
	rebase: () => void;
};

export const HISTORY_SETTLE_MS = 400;
export const HISTORY_LIMIT = 100;

type Snapshots = Record<string, string>;
type Step = { id: number; before: Snapshots; after: Snapshots };
type Entry = { handle: UndoableHandle; base: string; suspended: boolean };

// Bookkeeping, not state: nothing reacts to a store registering.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const entries = new Map<string, Entry>();
// Reactive so that registering or releasing a suspension re-runs every store's effect.
const suspensions = $state<Array<() => boolean>>([]);
let undoStack = $state.raw<Step[]>([]);
let redoStack = $state.raw<Step[]>([]);
let pending: Omit<Step, 'id'> | null = null;
let lastStepId = 0;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
let pointerDown = false;

function isSuspended(): boolean {
	return suspensions.some((suspend) => suspend());
}

/** While `predicate` returns true the history records nothing; returns the release. */
export function suspendHistoryWhile(predicate: () => boolean): () => void {
	suspensions.push(predicate);
	return () => {
		const index = suspensions.indexOf(predicate);
		if (index >= 0) suspensions.splice(index, 1);
	};
}

function rebase(entry: Entry): void {
	entry.base = untrack(() => entry.handle.snapshot());
}

function recordChange(entry: Entry, snapshot: string): void {
	pending ??= { before: {}, after: {} };
	pending.before[entry.handle.key] ??= entry.base;
	pending.after[entry.handle.key] = snapshot;
	entry.base = snapshot;
	clearTimeout(settleTimer);
	settleTimer = setTimeout(() => {
		if (!pointerDown) commit();
	}, HISTORY_SETTLE_MS);
}

/** Closes the pending step; returns its id, or null when nothing changed. */
function commit(): number | null {
	if (pending === null) return null;
	const step: Step = { id: ++lastStepId, ...pending };
	pending = null;
	undoStack = [...undoStack, step].slice(-HISTORY_LIMIT);
	redoStack = [];
	return step.id;
}

// The baseline is read right after the restore: the effect that follows finds no
// difference, so putting a step back is never recorded as a new step.
function restoreAll(snapshots: Snapshots): void {
	for (const [key, json] of Object.entries(snapshots)) {
		const entry = entries.get(key);
		if (entry === undefined) continue;
		entry.handle.restore(json);
		rebase(entry);
	}
}

function undo(): boolean {
	if (isSuspended()) return false;
	flushSync();
	commit();
	const step = undoStack.at(-1);
	if (step === undefined) return false;
	undoStack = undoStack.slice(0, -1);
	restoreAll(step.before);
	redoStack = [...redoStack, step];
	return true;
}

function redo(): boolean {
	if (isSuspended()) return false;
	flushSync();
	commit();
	const step = redoStack.at(-1);
	if (step === undefined) return false;
	redoStack = redoStack.slice(0, -1);
	restoreAll(step.after);
	undoStack = [...undoStack, step];
	return true;
}

function latestStepId(): number | null {
	return undoStack.at(-1)?.id ?? null;
}

/** Undoes step `stepId` only while it is still the latest one (e.g. a notice's "Undo"). */
function undoIfLatest(stepId: number): boolean {
	flushSync();
	commit();
	return latestStepId() === stepId && undo();
}

export const history = {
	get canUndo(): boolean {
		return !isSuspended() && undoStack.length > 0;
	},
	get canRedo(): boolean {
		return !isSuspended() && redoStack.length > 0;
	},
	get suspended(): boolean {
		return isSuspended();
	},
	get latestStepId(): number | null {
		return latestStepId();
	},
	commit,
	undo,
	redo,
	undoIfLatest
};

/**
 * Runs `fn`, then makes every store's current value its baseline: changes the app makes
 * on its own (builtin curves, lazily created tracks, the playhead, Stop) never become
 * steps. A pending step stays as it is.
 */
export function withoutHistory(fn: () => void): void {
	// A user edit its store's effect has not seen yet (effects run in the microtask after
	// the write) is recorded first: the rebase below would otherwise absorb it.
	untrack(() => {
		if (isSuspended()) return;
		for (const entry of entries.values()) {
			if (entry.suspended) continue;
			const snapshot = entry.handle.snapshot();
			if (snapshot !== entry.base) recordChange(entry, snapshot);
		}
	});
	try {
		fn();
	} finally {
		for (const entry of entries.values()) rebase(entry);
	}
}

export function registerUndoable(handle: UndoableHandle): UndoableRegistration {
	if (typeof window === 'undefined') return { rebase: () => {} };
	const entry: Entry = { handle, base: handle.snapshot(), suspended: false };
	entries.set(handle.key, entry);
	$effect.root(() => {
		$effect(() => {
			// Checked before reading the store: while suspended this effect tracks only the
			// suspensions, so per-frame playback changes do not even re-run it.
			if (isSuspended()) {
				entry.suspended = true;
				untrack(commit);
				return;
			}
			const snapshot = handle.snapshot();
			if (entry.suspended) {
				// What changed during the suspension is not a step: it becomes the baseline.
				entry.suspended = false;
				entry.base = snapshot;
				return;
			}
			if (snapshot !== entry.base) untrack(() => recordChange(entry, snapshot));
		});
	});
	return { rebase: () => rebase(entry) };
}

if (typeof window !== 'undefined') {
	const release = () => {
		pointerDown = false;
		commit();
	};
	window.addEventListener(
		'pointerdown',
		() => {
			pointerDown = true;
		},
		{ capture: true }
	);
	window.addEventListener('pointerup', release, { capture: true });
	window.addEventListener('pointercancel', release, { capture: true });
}
