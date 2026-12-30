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
	 * States of other persisted stores this one refers to (each must come from
	 * `createPersisted`, else it throws). Before every write of this store (automatic
	 * rewrite, write effect, `flushPersistedWrites`) each listed store is written first,
	 * even while writes are held. If one cannot be saved, or was superseded by a newer
	 * version, this store does not write either and tries again on its next change or
	 * flush. So what is added is saved after what it refers to; removals are not ordered.
	 * An automatic rewrite that did not happen stays pending and is retried the same way;
	 * a real change here writes the pending rewrites it refers to, backup or not.
	 */
	savedAfter?: object[];
	/**
	 * When nothing is stored, write `initial` on load instead of waiting for a change: for
	 * an initial value derived from other saved data, which must not follow that data later.
	 */
	saveInitial?: boolean;
};

type Store = {
	/**
	 * True when reloading now would give the current value: nothing left to write, or
	 * written. `needed`: a real change of another store refers to this value, so a pending
	 * rewrite does not wait for its backup.
	 */
	flush: (needed?: boolean) => boolean;
	asConversion: (change: () => void) => void;
	/** Before a change of `asLoaded`; what it answers is called after. */
	loading: () => () => void;
};

const stores: Store[] = [];
const storeOf = new WeakMap<object, Store>();
// Reactive so that registering or releasing a hold re-runs every store's write effect.
const holds = $state<Array<() => boolean>>([]);
let outdated = $state(false);

/** Reactive. */
export const savedData = {
	/**
	 * True once some data in storage comes from a newer version of the app: this tab no
	 * longer saves it, until it is reloaded.
	 */
	get outdated(): boolean {
		return outdated;
	}
};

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

/**
 * Runs a `change` the app makes to the persisted `state` because it is converting other
 * saved data. While the state waits for the backup of its own conversion, what `change`
 * does is part of it: it does not count as a change of the user's, which would be written
 * without the backup.
 */
export function asConversion(state: object, change: () => void): void {
	const store = storeOf.get(state);
	if (store) store.asConversion(change);
	else change();
}

/**
 * Runs a `change` to what was loaded that every load makes again, in any store: the values it
 * leaves count as the saved ones. So opening the app writes nothing, which would also reach the
 * other tabs; they are saved with the next real change of their store.
 */
export function asLoaded(change: () => void): void {
	const loaded = stores.map((store) => store.loading());
	change();
	for (const done of loaded) done();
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
		savedAfter = [],
		saveInitial = false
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
	// With saveInitial and nothing stored, no value counts as saved: the write effect saves it.
	let lastSaved = saveInitial && decoded.kind === 'empty' ? '' : JSON.stringify(serialize(loaded));

	// Writes the stores this one refers to; true only when all of them are saved.
	// Every one is tried, whatever the others do.
	const dependencies = savedAfter.map((dep) => {
		const store = storeOf.get(dep);
		if (!store)
			throw new Error(`[persisted] "${key}": savedAfter holds a state that is not persisted`);
		return store;
	});
	const dependenciesSaved = (needed: boolean): boolean =>
		untrack(() => dependencies.map((dep) => dep.flush(needed)).every((saved) => saved));

	// An automatic rewrite that has not happened yet, with the backup it needs first.
	// It stays pending, whatever made it fail, until the converted value is written.
	let pending: { label: string; raw: string; converted: string; backedUp: boolean } | null =
		rewriteLabel !== null && raw !== null
			? { label: rewriteLabel, raw, converted: lastSaved, backedUp: false }
			: null;

	// Once data saved by a newer version of the app shows up (another tab running newer
	// code), this tab never writes this store again: it cannot read that data, and
	// overwriting it would silently drop what the newer version added.
	let superseded = false;
	const supersede = () => {
		if (superseded) return;
		superseded = true;
		outdated = true;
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
	const save = (next: string, needed = false): boolean => {
		if (superseded) return false;
		if (next === lastSaved && !pending) return true;
		// A pending rewrite replaces the value it backed up: that is not a newer version's data.
		if ((!pending || readRaw(key) !== pending.raw) && newerVersionStored()) {
			supersede();
			return false;
		}
		const mustWrite = needed || next !== pending?.converted;
		if (pending && !pending.backedUp) {
			if (writeRaw(backupKey(key, pending.label), pending.raw)) pending.backedUp = true;
			// Only the conversion is waiting: keep the stored value until its backup exists.
			// A real change is written anyway: losing the session's work is worse.
			else if (!mustWrite) return false;
		}
		if (!dependenciesSaved(mustWrite)) return false;
		if (!writeRaw(key, encodeEnvelope(version, next))) return false;
		lastSaved = next;
		pending = null;
		return true;
	};
	if (pending) save(lastSaved);

	$effect.root(() => {
		$effect(() => {
			// Checked before reading the state: while held, this effect tracks only the
			// holds, so per-frame playback mutations do not even re-run it.
			if (writesHeld()) return;
			const next = serialized();
			untrack(() => save(next));
		});
	});

	const store: Store = {
		flush: (needed) => save(serialized(), needed),
		asConversion: (change) => {
			const waiting = untrack(() => (pending?.converted === serialized() ? pending : null));
			change();
			if (waiting) waiting.converted = untrack(serialized);
		},
		loading: () => {
			const settled = untrack(() => serialized() === (pending?.converted ?? lastSaved));
			return () => {
				if (!settled) return; // a real change is waiting to be written: this goes with it
				const next = untrack(serialized);
				if (pending) pending.converted = next;
				else lastSaved = next;
			};
		}
	};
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
				// An older version's value is not saved in this version yet: rewrite it here.
				// Same-version values are never written back, so tabs do not ping-pong.
				pending =
					remote.from < version
						? {
								label: `v${remote.from}`,
								raw: event.newValue,
								converted: lastSaved,
								backedUp: false
							}
						: null;
				// Another tab's edit is not an undo step of this tab: it becomes the baseline.
				registration?.rebase();
				if (pending) save(lastSaved);
			} catch {
				// Malformed data from another tab: keep this tab's state.
			}
		});
	}

	return state;
}
