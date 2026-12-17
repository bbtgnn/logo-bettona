import { untrack } from 'svelte';
import { registerUndoable } from './history.svelte';
import {
	backupKey,
	decodeStored,
	encodeEnvelope,
	sameData,
	type Migrations
} from './persisted-codec';

/**
 * The single tool for data the app saves between visits. Every store built with it
 * is a `$state` object kept in localStorage inside a versioned envelope, so that:
 *  - older (or newer) saved data is converted through `migrations` + `normalize`,
 *    and the raw value is copied to a backup key before any automatic rewrite;
 *  - storage errors (private mode, full quota) never break the app;
 *  - other tabs' writes are applied live (`crossTab`);
 *  - writes pause while any `holdWritesWhile` predicate is true (e.g. during playback,
 *    which mutates saved fields every frame) and happen once when it turns false.
 *    Held changes are also written when the page is hidden or unloaded;
 *  - the store joins the session's undo history (`undoable`, see history.svelte.ts);
 *    other tabs' writes never become undo steps of this tab, and undoing here keeps them.
 */
export type PersistedOptions<T extends object> = {
	/** localStorage key; existing keys stay unchanged so current saves are found. */
	key: string;
	/** Current schema version (integer ≥ 1). Data saved without an envelope is version 0. */
	version: number;
	/** Value used when nothing valid is stored. Cloned, never mutated. */
	initial: T;
	/** Turns any loaded (already migrated) data into a valid T. Runs on every load. */
	normalize: (data: unknown) => T;
	/** What gets written; defaults to the whole state. Use it to drop transient fields. */
	serialize?: (state: T) => Partial<T>;
	/** `migrations[n]` upgrades data saved at version n to n + 1. */
	migrations?: Migrations;
	/** Apply other tabs' writes to this tab's state (default true). */
	crossTab?: boolean;
	/**
	 * What undo covers: true (default) = what `serialize` returns; false = the store stays
	 * out of the undo history; a function = the fields undo records and puts back.
	 */
	undoable?: boolean | ((state: T) => Partial<T>);
	/**
	 * States of other persisted stores this one refers to. Before every write of this
	 * store (automatic rewrite on load, write effect, `flushPersistedWrites`) each listed
	 * store is written first, even while writes are held. If one cannot be saved, this
	 * store does not write and tries again on its next change or flush, so saved data
	 * never refers to something that was not saved.
	 */
	savedAfter?: object[];
};

/** `flush` returns true when reloading now would give the current value: nothing left to write, or written. */
type Store = { flush: () => boolean };

const stores: Store[] = [];
const storeOf = new WeakMap<object, Store>();
// Reactive so that registering or releasing a hold re-runs every store's write effect.
const holds = $state<Array<() => boolean>>([]);

function writesHeld(): boolean {
	return holds.some((hold) => hold());
}

/** While `predicate` returns true no persisted store writes; returns the release. */
export function holdWritesWhile(predicate: () => boolean): () => void {
	holds.push(predicate);
	return () => {
		const index = holds.indexOf(predicate);
		if (index >= 0) holds.splice(index, 1);
	};
}

/** Writes every changed store now, even while held (page hidden or unloaded). */
export function flushPersistedWrites(): void {
	// Every store gets its chance, even when an earlier one fails.
	for (const store of stores) store.flush();
}

if (typeof window !== 'undefined') {
	window.addEventListener('pagehide', flushPersistedWrites);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') flushPersistedWrites();
	});
}

function readRaw(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeRaw(key: string, value: string): boolean {
	try {
		localStorage.setItem(key, value);
		return true;
	} catch (error) {
		console.warn(`[persisted] could not save "${key}"`, error);
		return false;
	}
}

export function createPersisted<T extends object>(options: PersistedOptions<T>): T {
	const {
		key,
		version,
		initial,
		normalize,
		migrations,
		crossTab = true,
		undoable = true,
		savedAfter = []
	} = options;
	const serialize = options.serialize ?? ((state: T) => state);
	const fresh = () => structuredClone(initial);

	if (typeof window === 'undefined') {
		const state = $state(fresh());
		return state;
	}

	const raw = readRaw(key);
	const decoded = decodeStored(raw, version, migrations);
	let loaded: T;
	// Set when the stored value must be replaced automatically: names its backup.
	let rewriteLabel: string | null = null;

	if (decoded.kind === 'empty') {
		loaded = fresh();
	} else if (decoded.kind === 'unreadable') {
		loaded = fresh();
		rewriteLabel = 'unreadable';
	} else {
		try {
			loaded = normalize(decoded.data);
			const repaired = !sameData(JSON.parse(JSON.stringify(serialize(loaded))), decoded.data);
			if (decoded.from !== version || repaired) rewriteLabel = `v${decoded.from}`;
		} catch {
			loaded = fresh();
			rewriteLabel = 'unreadable';
		}
	}

	const state = $state(loaded);
	let lastSaved = JSON.stringify(serialize(loaded));

	// Writes the stores this one refers to; true only when all of them are saved.
	// Every one is tried, whatever the others do.
	const dependenciesSaved = (): boolean =>
		untrack(() =>
			savedAfter.map((dep) => storeOf.get(dep)?.flush() ?? true).every((saved) => saved)
		);

	if (rewriteLabel !== null && raw !== null) {
		// Never replace saved data automatically unless its backup was written first.
		if (writeRaw(backupKey(key, rewriteLabel), raw)) {
			if (dependenciesSaved()) {
				writeRaw(key, encodeEnvelope(version, lastSaved));
			} else {
				console.warn(`[persisted] kept "${key}" as stored: a store it refers to is not saved`);
				// Not written yet: the write effect retries.
				lastSaved = '';
			}
		} else {
			console.warn(`[persisted] kept "${key}" as stored: its backup could not be written`);
		}
	}

	// Once data saved by a newer version of the app shows up (another tab running newer
	// code), this tab never writes this store again: it cannot read that data, and
	// overwriting it would silently drop what the newer version added.
	let superseded = false;
	const supersede = () => {
		if (superseded) return;
		superseded = true;
		console.warn(`[persisted] "${key}" was saved by a newer version: this tab stops saving it`);
	};
	const currentPrefix = `{"$version":${version},`;
	const newerVersionStored = (): boolean => {
		const stored = readRaw(key);
		if (stored === null || stored.startsWith(currentPrefix)) return false;
		const decoded = decodeStored(stored, version, migrations);
		return decoded.kind === 'stored' && decoded.from > version;
	};

	const serialized = () => JSON.stringify(serialize($state.snapshot(state) as T));
	const save = (next: string): boolean => {
		if (superseded) return false;
		if (next === lastSaved) return true;
		if (newerVersionStored()) {
			supersede();
			return false;
		}
		if (!dependenciesSaved()) return false;
		if (!writeRaw(key, encodeEnvelope(version, next))) return false;
		lastSaved = next;
		return true;
	};

	$effect.root(() => {
		$effect(() => {
			// Checked before reading the state: while held, this effect tracks only the
			// holds, so per-frame playback mutations do not even re-run it.
			if (writesHeld()) return;
			const next = serialized();
			untrack(() => save(next));
		});
	});

	const store: Store = { flush: () => save(serialized()) };
	stores.push(store);
	storeOf.set(state, store);

	const undoProjection = undoable === true ? serialize : undoable;
	const registration =
		undoProjection === false
			? null
			: registerUndoable({
					key,
					snapshot: () => JSON.stringify(undoProjection($state.snapshot(state) as T)),
					restore: (json) => Object.assign(state, JSON.parse(json))
				});

	if (crossTab) {
		window.addEventListener('storage', (event) => {
			if (event.key !== key || event.newValue === null) return;
			const remote = decodeStored(event.newValue, version, migrations);
			if (remote.kind !== 'stored') return;
			if (remote.from > version) return supersede();
			try {
				Object.assign(state, serialize(normalize(remote.data)));
				lastSaved = JSON.stringify(serialize($state.snapshot(state) as T));
				// Another tab's edit is not an undo step of this tab: it becomes the baseline.
				registration?.rebase();
			} catch {
				// Malformed data from another tab: keep this tab's state.
			}
		});
	}

	return state;
}
