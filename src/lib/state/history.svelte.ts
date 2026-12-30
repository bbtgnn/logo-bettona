import { flushSync, untrack } from 'svelte';
import { applyChange } from './history-merge';

/**
 * The session's undo history (never saved between visits). Each registered store is
 * compared, through its JSON snapshot, with a baseline: whatever differs joins the
 * pending step, which closes once changes stop for `HISTORY_SETTLE_MS` or when the
 * pointer is released (so a drag is one step however long it lasts). An arrow key held
 * down keeps it open too; letting go starts the quiet period again. A step holds the
 * "before" / "after" snapshots of every store it changed; undo and redo apply only the
 * difference between the two to each store's current value (see history-merge.ts), so
 * what is not in the step (another tab's write, edits made during playback) stays.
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
const repairs: Array<() => void> = [];
let undoStack = $state.raw<Step[]>([]);
let redoStack = $state.raw<Step[]>([]);
let pending: Omit<Step, 'id'> | null = null;
let lastStepId = 0;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
let pointerDown = false;
let arrowDown = false;
// How many `withoutHistory` are running, one inside the other.
let appChanges = 0;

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

/**
 * Runs `repair` after each undo or redo, once every store of the step is put back: what it
 * changes, in any store, belongs to that move and is never a step of its own.
 */
export function onStepPutBack(repair: () => void): void {
	repairs.push(repair);
}

/** Applies the `from` → `to` difference to `current` (all snapshots). */
function mergeSnapshot(current: string, from: string, to: string): string {
	if (from === to) return current;
	if (current === from) return to;
	return JSON.stringify(applyChange(JSON.parse(current), JSON.parse(from), JSON.parse(to)));
}

function rebase(entry: Entry): void {
	const { key } = entry.handle;
	const base = untrack(() => entry.handle.snapshot());
	// What the new baseline brings in happened outside the pending step: it goes on both
	// sides of it, so undoing the step does not take it away.
	if (pending !== null && key in pending.before && base !== entry.base) {
		pending.before[key] = mergeSnapshot(pending.before[key], entry.base, base);
		pending.after[key] = base;
	}
	entry.base = base;
}

function recordChange(entry: Entry, snapshot: string): void {
	pending ??= { before: {}, after: {} };
	pending.before[entry.handle.key] ??= entry.base;
	pending.after[entry.handle.key] = snapshot;
	entry.base = snapshot;
	settle();
}

/** Closes the pending step after the quiet period, unless a gesture is still going on. */
function settle(): void {
	clearTimeout(settleTimer);
	settleTimer = setTimeout(() => {
		if (!pointerDown && !arrowDown) commit();
	}, HISTORY_SETTLE_MS);
}

/** Closes the pending step; returns its id, or null when nothing changed. */
function commit(): number | null {
	if (pending === null) return null;
	const { before, after } = pending;
	pending = null;
	for (const key of Object.keys(before)) {
		if (before[key] !== after[key]) continue;
		delete before[key];
		delete after[key];
	}
	if (Object.keys(before).length === 0) return null;
	const step: Step = { id: ++lastStepId, before, after };
	undoStack = [...undoStack, step].slice(-HISTORY_LIMIT);
	redoStack = [];
	return step.id;
}

// The baselines are read right after the restore and the repairs: the effects that follow
// find no difference, so putting a step back is never recorded as a new step.
// Returns what each store held right before and after: the opposite move starts from
// these, so a value tuned during playback after the step was made is not lost by an undo
// followed by a redo (or the other way round).
function applyStep(from: Snapshots, to: Snapshots): { previous: Snapshots; applied: Snapshots } {
	const previous = { ...from };
	const applied = { ...to };
	for (const key of Object.keys(to)) {
		const entry = entries.get(key);
		if (entry === undefined) continue;
		const current = untrack(() => entry.handle.snapshot());
		entry.handle.restore(mergeSnapshot(current, from[key], to[key]));
		previous[key] = current;
	}
	untrack(() => repairs.forEach((repair) => repair()));
	for (const [key, entry] of entries) {
		rebase(entry);
		if (key in to) applied[key] = entry.base;
	}
	return { previous, applied };
}

function undo(): boolean {
	if (isSuspended()) return false;
	flushSync();
	commit();
	const step = undoStack.at(-1);
	if (step === undefined) return false;
	undoStack = undoStack.slice(0, -1);
	const { previous, applied } = applyStep(step.after, step.before);
	redoStack = [...redoStack, { id: step.id, before: applied, after: previous }];
	return true;
}

function redo(): boolean {
	if (isSuspended()) return false;
	flushSync();
	commit();
	const step = redoStack.at(-1);
	if (step === undefined) return false;
	redoStack = redoStack.slice(0, -1);
	const { previous, applied } = applyStep(step.before, step.after);
	undoStack = [...undoStack, { id: step.id, before: previous, after: applied }];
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
 * on its own (curves added by a conversion, the playhead, Stop) never
 * become steps. A pending step stays open, without them. One may run inside another.
 */
export function withoutHistory(fn: () => void): void {
	// A user edit its store's effect has not seen yet (effects run in the microtask after
	// the write) is recorded first: the rebase below would otherwise absorb it. Inside
	// another call, what is not recorded yet is the app's own change.
	untrack(() => {
		if (appChanges > 0 || isSuspended()) return;
		for (const entry of entries.values()) {
			if (entry.suspended) continue;
			const snapshot = entry.handle.snapshot();
			if (snapshot !== entry.base) recordChange(entry, snapshot);
		}
	});
	appChanges++;
	try {
		fn();
	} finally {
		appChanges--;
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
	// A release can get lost (the window loses focus, a context menu opens): without these
	// the gesture would never end and later edits would pile up in its step.
	// Not in the capture phase, which would also see every element's own blur.
	window.addEventListener('blur', () => {
		arrowDown = false;
		release();
	});
	window.addEventListener(
		'pointermove',
		(event) => {
			if (pointerDown && event.buttons === 0) release();
		},
		{ capture: true }
	);
	window.addEventListener(
		'keydown',
		(event) => {
			// With Cmd held, macOS never says that the arrow was let go.
			if (event.key.startsWith('Arrow') && !event.metaKey) arrowDown = true;
		},
		{ capture: true }
	);
	// Any key: a repeat of the arrow still held says so again.
	window.addEventListener(
		'keyup',
		() => {
			if (!arrowDown) return;
			arrowDown = false;
			settle();
		},
		{ capture: true }
	);
}
