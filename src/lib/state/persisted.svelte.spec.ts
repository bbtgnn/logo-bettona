import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { flushSync } from 'svelte';
import {
	asConversion,
	asLoaded,
	createPersisted,
	flushPersistedWrites,
	holdWritesWhile,
	savedData,
	type PersistedOptions
} from './persisted.svelte';
import { history } from './history.svelte';

type Doc = { n: number; label: string; temp?: number };
const INITIAL: Doc = { n: 0, label: 'a' };

let counter = 0;
const freshKey = () => `test-persisted-${++counter}`;
const normalizeDoc = (data: unknown): Doc => {
	const d = (data ?? {}) as Partial<Doc>;
	return {
		n: typeof d.n === 'number' ? d.n : 0,
		label: typeof d.label === 'string' ? d.label : 'a'
	};
};
const make = (key: string, extra: Partial<PersistedOptions<Doc>> = {}) =>
	createPersisted<Doc>({ key, version: 1, initial: INITIAL, normalize: normalizeDoc, ...extra });
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const envelope = (data: unknown, version = 1) => JSON.stringify({ $version: version, data });
const writesTo = (spy: MockInstance, key: string) => spy.mock.calls.filter(([k]) => k === key);

afterEach(() => {
	vi.restoreAllMocks();
});

describe('createPersisted: loading', () => {
	it('starts from the initial value and writes nothing when storage is empty', () => {
		const key = freshKey();
		const state = make(key);
		flushSync();
		expect($state.snapshot(state)).toEqual(INITIAL);
		expect(localStorage.getItem(key)).toBeNull();
	});
	it('loads data saved at the current version', () => {
		const key = freshKey();
		localStorage.setItem(key, envelope({ n: 3, label: 'b' }));
		expect($state.snapshot(make(key))).toEqual({ n: 3, label: 'b' });
	});
	it('converts unversioned data after backing up the original', () => {
		const key = freshKey();
		const raw = JSON.stringify({ n: 5, label: 'old' });
		localStorage.setItem(key, raw);
		const state = make(key, { migrations: { 0: (d) => ({ ...(d as Doc), n: (d as Doc).n + 1 }) } });
		expect(state.n).toBe(6);
		expect(localStorage.getItem(`bettona-backup:${key}:v0`)).toBe(raw);
		expect(stored(key)).toEqual({ $version: 1, data: { n: 6, label: 'old' } });
	});
	it('backs up data written by a newer version before replacing it', () => {
		const key = freshKey();
		const raw = envelope({ n: 4, label: 'future' }, 3);
		localStorage.setItem(key, raw);
		expect(make(key).n).toBe(4);
		expect(localStorage.getItem(`bettona-backup:${key}:v3`)).toBe(raw);
		expect(stored(key).$version).toBe(1);
	});
	it('rewrites data repaired by normalize, keeping a backup', () => {
		const key = freshKey();
		const raw = envelope({ n: 'bad', label: 'x' });
		localStorage.setItem(key, raw);
		expect(make(key).n).toBe(0);
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBe(raw);
		expect(stored(key).data).toEqual({ n: 0, label: 'x' });
	});
	it('does not rewrite current data that only differs in key order', () => {
		const key = freshKey();
		localStorage.setItem(key, envelope({ label: 'x', n: 2 }));
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		make(key);
		expect(writesTo(setItem, key)).toHaveLength(0);
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBeNull();
	});
	it('starts from the initial value when the stored value is unreadable, keeping it as a backup', () => {
		const key = freshKey();
		localStorage.setItem(key, '{oops');
		expect($state.snapshot(make(key))).toEqual(INITIAL);
		expect(localStorage.getItem(`bettona-backup:${key}:unreadable`)).toBe('{oops');
		expect(stored(key)).toEqual({ $version: 1, data: INITIAL });
	});
	it('keeps working in memory when storage is unavailable', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('denied', 'SecurityError');
		});
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('full', 'QuotaExceededError');
		});
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const state = make(freshKey());
		expect(state.n).toBe(0);
		expect(() => flushSync(() => (state.n = 3))).not.toThrow();
		expect(state.n).toBe(3);
	});
});

describe('createPersisted: saveInitial', () => {
	it('saveInitial writes the initial value when nothing is stored', () => {
		const key = freshKey();
		make(key, { saveInitial: true });
		flushSync();
		expect(stored(key)).toEqual({ $version: 1, data: INITIAL });
		expect(Object.keys(localStorage).filter((k) => k.includes(key))).toEqual([key]);
	});
	it('saveInitial leaves a stored value alone', () => {
		const key = freshKey();
		const raw = envelope({ n: 3, label: 'b' });
		localStorage.setItem(key, raw);
		const state = make(key, { saveInitial: true });
		flushSync();
		expect(state.n).toBe(3);
		expect(localStorage.getItem(key)).toBe(raw);
	});
});

describe('createPersisted: writing', () => {
	it('saves every change as a versioned envelope', () => {
		const key = freshKey();
		const state = make(key);
		flushSync(() => (state.n = 4));
		expect(stored(key)).toEqual({ $version: 1, data: { n: 4, label: 'a' } });
	});
	it('writes only what serialize returns', () => {
		const key = freshKey();
		const state = make(key, { serialize: ({ n, label }) => ({ n, label }) });
		flushSync(() => (state.temp = 9));
		expect(localStorage.getItem(key)).toBeNull();
		flushSync(() => (state.n = 2));
		expect(stored(key).data).toEqual({ n: 2, label: 'a' });
	});
	it('writes nothing while held and once when released', () => {
		const key = freshKey();
		const state = make(key);
		const gate = $state({ on: true });
		const release = holdWritesWhile(() => gate.on);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		try {
			for (let i = 1; i <= 5; i++) flushSync(() => (state.n = i));
			expect(writesTo(setItem, key)).toHaveLength(0);
			flushSync(() => (gate.on = false));
			expect(writesTo(setItem, key)).toHaveLength(1);
			expect(stored(key).data.n).toBe(5);
		} finally {
			release();
		}
	});
	it('writes held changes when the page is hidden or unloaded', () => {
		const key = freshKey();
		const state = make(key);
		const release = holdWritesWhile(() => true);
		try {
			flushSync(() => (state.n = 9));
			expect(localStorage.getItem(key)).toBeNull();
			window.dispatchEvent(new Event('pagehide'));
			expect(stored(key).data.n).toBe(9);
		} finally {
			release();
		}
	});
});

describe('createPersisted: other tabs', () => {
	it('applies an update from another tab without writing it back', () => {
		const key = freshKey();
		const state = make(key);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		window.dispatchEvent(
			new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'remote' }) })
		);
		flushSync();
		expect(state.n).toBe(7);
		expect(writesTo(setItem, key)).toHaveLength(0);
	});
	it('ignores other tabs when crossTab is false', () => {
		const key = freshKey();
		const state = make(key, { crossTab: false });
		window.dispatchEvent(
			new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'r' }) })
		);
		expect(state.n).toBe(0);
	});
	it('keeps a remote update received while held and saves it with local edits on release', () => {
		const key = freshKey();
		const state = make(key);
		const gate = $state({ on: true });
		const release = holdWritesWhile(() => gate.on);
		try {
			window.dispatchEvent(
				new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'remote' }) })
			);
			flushSync(() => (state.label = 'local'));
			flushSync(() => (gate.on = false));
			expect(stored(key).data).toEqual({ n: 7, label: 'local' });
		} finally {
			release();
		}
	});
});

describe('createPersisted: data saved by a newer version of the app', () => {
	// First: the flag stays up once any store of this module is superseded.
	it('says this tab no longer saves, only once a newer version has written', () => {
		const key = freshKey();
		const state = make(key);
		localStorage.setItem(key, JSON.stringify({ n: 9, label: 'pre-versioning' }));
		flushSync(() => (state.n = 1));
		const changes: boolean[] = [];
		const stop = $effect.root(() => {
			$effect(() => void changes.push(savedData.outdated));
		});
		flushSync();
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const newer = envelope({ n: 50, label: 'v2' }, 2);
		window.dispatchEvent(new StorageEvent('storage', { key, newValue: newer }));
		flushSync();
		expect(changes).toEqual([false, true]);
		stop();
	});
	it('does not apply it from another tab and never writes over it', () => {
		const key = freshKey();
		const state = make(key);
		flushSync(() => (state.n = 1));
		// A tab running a newer version saves its data (the event reaches only other tabs).
		const newer = envelope({ n: 50, label: 'v2', curveId: 'c1' }, 2);
		localStorage.setItem(key, newer);
		window.dispatchEvent(new StorageEvent('storage', { key, newValue: newer }));
		expect(state.n).toBe(1);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		flushSync(() => (state.label = 'old-tab-edit'));
		window.dispatchEvent(new Event('pagehide'));
		expect(localStorage.getItem(key)).toBe(newer);
	});
	it('never writes over it even when no storage event arrived', () => {
		const key = freshKey();
		const state = make(key, { crossTab: false });
		const newer = envelope({ n: 50, label: 'v2' }, 2);
		localStorage.setItem(key, newer);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		flushSync(() => (state.n = 3));
		expect(localStorage.getItem(key)).toBe(newer);
	});
	it('still writes over data left by an older version', () => {
		const key = freshKey();
		const state = make(key, { crossTab: false });
		localStorage.setItem(key, JSON.stringify({ n: 9, label: 'pre-versioning' }));
		flushSync(() => (state.n = 4));
		expect(stored(key)).toEqual({ $version: 1, data: { n: 4, label: 'a' } });
	});
});

describe('createPersisted: undo history', () => {
	it('registers every store with the undo history', () => {
		flushSync();
		history.commit();
		const state = make(freshKey());
		flushSync(() => (state.n = 5));
		history.commit();
		history.undo();
		expect(state.n).toBe(0);
	});
	it('keeps a store out of history with undoable: false', () => {
		flushSync();
		history.commit();
		const state = make(freshKey(), { undoable: false });
		flushSync(() => (state.n = 5));
		history.commit();
		history.undo();
		expect(state.n).toBe(5);
	});
	it('leaves fields outside the undoable projection untouched by undo', () => {
		flushSync();
		history.commit();
		const state = make(freshKey(), { undoable: ({ n }) => ({ n }) });
		flushSync(() => {
			state.n = 1;
			state.label = 'x';
		});
		history.commit();
		history.undo();
		expect(state.n).toBe(0);
		expect(state.label).toBe('x');
	});
	it('does not turn a change from another tab into an undo step', () => {
		const key = freshKey();
		const state = make(key);
		flushSync();
		history.commit();
		const before = history.latestStepId;
		window.dispatchEvent(
			new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'remote' }) })
		);
		flushSync();
		expect(state.n).toBe(7);
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});

	type Rings = { rings: Array<{ id: string; height: number }> };
	const makeRings = (key: string) =>
		createPersisted<Rings>({
			key,
			version: 1,
			initial: { rings: [{ id: 'a', height: 1 }] },
			normalize: (data) => data as Rings
		});
	const remoteWrite = (key: string, data: Rings) =>
		window.dispatchEvent(new StorageEvent('storage', { key, newValue: envelope(data) }));

	it.each([
		{ when: 'after the local step closed', closeFirst: true },
		{ when: 'while the local step is pending', closeFirst: false }
	])('undo and redo keep a ring another tab added $when', ({ closeFirst }) => {
		flushSync();
		history.commit();
		const key = freshKey();
		const state = makeRings(key);
		flushSync();
		flushSync(() => (state.rings[0].height = 2));
		if (closeFirst) history.commit();
		const both = [
			{ id: 'a', height: 2 },
			{ id: 'b', height: 5 }
		];
		remoteWrite(key, { rings: both });
		flushSync();
		if (!closeFirst) {
			// The local gesture goes on after the remote write: still the same step.
			flushSync(() => (state.rings[0].height = 3));
			both[0].height = 3;
		}
		expect(history.undo()).toBe(true);
		expect($state.snapshot(state.rings)).toEqual([{ id: 'a', height: 1 }, both[1]]);
		expect(history.redo()).toBe(true);
		expect($state.snapshot(state.rings)).toEqual(both);
	});
});

describe('createPersisted: savedAfter', () => {
	const failFor = (blocked: () => string) => {
		const real = Storage.prototype.setItem;
		return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
			this: Storage,
			k,
			v
		) {
			if (k === blocked()) throw new DOMException('full', 'QuotaExceededError');
			return real.call(this, k, v);
		});
	};

	it('writes the stores it depends on first', () => {
		const depKey = freshKey();
		const key = freshKey();
		const dep = make(depKey);
		const state = make(key, { savedAfter: [dep] });
		flushSync();
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		flushSync(() => {
			state.n = 1;
			dep.n = 1;
		});
		const order = setItem.mock.calls.map(([k]) => k).filter((k) => k === depKey || k === key);
		expect(order).toEqual([depKey, key]);
	});
	it('does not write while a store it depends on cannot be saved, and catches up later', () => {
		const depKey = freshKey();
		const key = freshKey();
		const dep = make(depKey);
		const state = make(key, { savedAfter: [dep] });
		flushSync();
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const blocker = failFor(() => depKey);
		flushSync(() => {
			state.n = 7;
			dep.n = 8;
		});
		expect(localStorage.getItem(key)).toBeNull();
		expect(state.n).toBe(7);
		blocker.mockRestore();
		flushPersistedWrites();
		expect(stored(depKey).data.n).toBe(8);
		expect(stored(key).data.n).toBe(7);
	});
	it('keeps an old save as stored, with its backup, while a store it depends on cannot be saved', () => {
		const depKey = freshKey();
		const key = freshKey();
		const raw = JSON.stringify({ n: 5, label: 'old' });
		localStorage.setItem(key, raw);
		const dep = make(depKey);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const blocker = failFor(() => depKey);
		const state = make(key, {
			savedAfter: [dep],
			normalize: (data) => {
				dep.n = 3;
				return normalizeDoc(data);
			}
		});
		expect(localStorage.getItem(key)).toBe(raw);
		expect(localStorage.getItem(`bettona-backup:${key}:v0`)).toBe(raw);
		blocker.mockRestore();
		flushPersistedWrites();
		expect(stored(depKey).data.n).toBe(3);
		expect(stored(key)).toEqual({ $version: 1, data: { n: 5, label: 'old' } });
		expect(state.n).toBe(5);
	});
	it('a store whose content is already saved does not stop the ones that depend on it', () => {
		const dep = make(freshKey());
		const key = freshKey();
		const state = make(key, { savedAfter: [dep] });
		flushSync(() => (state.n = 2));
		expect(stored(key).data.n).toBe(2);
	});
});

describe('createPersisted: a rewrite that did not happen stays pending', () => {
	const failFor = (blocked: () => string) => {
		const real = Storage.prototype.setItem;
		return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
			this: Storage,
			k,
			v
		) {
			if (k === blocked()) throw new DOMException('full', 'QuotaExceededError');
			return real.call(this, k, v);
		});
	};
	const oldRaw = JSON.stringify({ n: 5, label: 'old' });
	const backupOf = (key: string, label = 'v0') => `bettona-backup:${key}:${label}`;

	it('retries its own write after it failed at load', () => {
		const key = freshKey();
		localStorage.setItem(key, oldRaw);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const blocker = failFor(() => key);
		make(key);
		expect(localStorage.getItem(key)).toBe(oldRaw);
		blocker.mockRestore();
		flushPersistedWrites();
		expect(stored(key)).toEqual({ $version: 1, data: { n: 5, label: 'old' } });
		expect(localStorage.getItem(backupOf(key))).toBe(oldRaw);
	});
	it('writes nothing while only the conversion waits for a backup, then catches up with it', () => {
		const key = freshKey();
		localStorage.setItem(key, oldRaw);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const blocker = failFor(() => backupOf(key));
		make(key);
		flushSync();
		flushPersistedWrites();
		expect(localStorage.getItem(key)).toBe(oldRaw);
		blocker.mockRestore();
		flushPersistedWrites();
		expect(localStorage.getItem(backupOf(key))).toBe(oldRaw);
		expect(stored(key).$version).toBe(1);
	});
	it('writes a real change even when the backup still cannot be saved', () => {
		const key = freshKey();
		localStorage.setItem(key, oldRaw);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		failFor(() => backupOf(key));
		const state = make(key);
		flushSync(() => (state.n = 9));
		expect(stored(key)).toEqual({ $version: 1, data: { n: 9, label: 'old' } });
	});
	describe('a conversion of one store that adds to another', () => {
		/** Both stores saved at version 0; converting the second adds to the first. */
		function convertBoth(blocked: (depKey: string, key: string) => string[]) {
			const depKey = freshKey();
			const key = freshKey();
			localStorage.setItem(depKey, oldRaw);
			localStorage.setItem(key, oldRaw);
			vi.spyOn(console, 'warn').mockImplementation(() => {});
			const names = blocked(depKey, key);
			const real = Storage.prototype.setItem;
			const blocker = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
				this: Storage,
				k,
				v
			) {
				if (names.includes(k)) throw new DOMException('full', 'QuotaExceededError');
				return real.call(this, k, v);
			});
			const dep = make(depKey);
			flushSync();
			const state = make(key, {
				savedAfter: [dep],
				normalize: (data) => {
					asConversion(dep, () => (dep.label = 'added'));
					return normalizeDoc(data);
				}
			});
			flushSync();
			flushPersistedWrites();
			return { depKey, key, dep, state, blocker };
		}

		it('is still the converted value: the stored one waits for its backup', () => {
			const { depKey, key, dep, blocker } = convertBoth((d) => [backupOf(d)]);
			expect(dep.label).toBe('added');
			expect(localStorage.getItem(depKey)).toBe(oldRaw);
			expect(localStorage.getItem(key)).toBe(oldRaw);

			blocker.mockRestore();
			flushPersistedWrites();
			expect(localStorage.getItem(backupOf(depKey))).toBe(oldRaw);
			expect(stored(depKey).data).toEqual({ n: 5, label: 'added' });
			expect(stored(key).$version).toBe(1);
		});
		it('is written, backup or not, as soon as a real change refers to it', () => {
			const { depKey, key, state } = convertBoth((d, k) => [backupOf(d), backupOf(k)]);
			expect(localStorage.getItem(depKey)).toBe(oldRaw);
			flushSync(() => (state.n = 9));
			expect(stored(key).data).toEqual({ n: 9, label: 'old' });
			expect(stored(depKey).data).toEqual({ n: 5, label: 'added' });
		});
		it('does not hide a real change already made to the other store', () => {
			const key = freshKey();
			localStorage.setItem(key, oldRaw);
			vi.spyOn(console, 'warn').mockImplementation(() => {});
			failFor(() => backupOf(key));
			const state = make(key);
			state.n = 9;
			asConversion(state, () => (state.label = 'added'));
			flushSync();
			expect(stored(key).data).toEqual({ n: 9, label: 'added' });
		});
	});
	describe('a change that every load makes (asLoaded)', () => {
		it('is not written, and goes with the next real change', () => {
			const key = freshKey();
			const raw = envelope({ n: 3, label: 'b' });
			localStorage.setItem(key, raw);
			const state = make(key);
			flushSync(() => asLoaded(() => (state.n = 0)));
			flushPersistedWrites();
			expect(state.n).toBe(0);
			expect(localStorage.getItem(key)).toBe(raw);
			flushSync(() => (state.label = 'c'));
			expect(stored(key).data).toEqual({ n: 0, label: 'c' });
		});
		it('does not hide a real change that is not saved yet', () => {
			const key = freshKey();
			const state = make(key);
			state.label = 'mine';
			asLoaded(() => (state.n = 7));
			flushSync();
			expect(stored(key).data).toEqual({ n: 7, label: 'mine' });
		});
		it('is part of a conversion that waits for its backup', () => {
			const key = freshKey();
			localStorage.setItem(key, oldRaw);
			vi.spyOn(console, 'warn').mockImplementation(() => {});
			const blocker = failFor(() => backupOf(key));
			const state = make(key);
			flushSync(() => asLoaded(() => (state.n = 0)));
			flushPersistedWrites();
			expect(localStorage.getItem(key)).toBe(oldRaw);

			blocker.mockRestore();
			flushPersistedWrites();
			expect(localStorage.getItem(backupOf(key))).toBe(oldRaw);
			expect(stored(key).data).toEqual({ n: 0, label: 'old' });
		});
	});
	it('backs up and rewrites an older version written by another tab', () => {
		const key = freshKey();
		const state = make(key);
		flushSync();
		const remote = JSON.stringify({ n: 4, label: 'r' });
		localStorage.setItem(key, remote);
		window.dispatchEvent(new StorageEvent('storage', { key, newValue: remote }));
		expect(state.n).toBe(4);
		expect(localStorage.getItem(backupOf(key))).toBe(remote);
		expect(stored(key)).toEqual({ $version: 1, data: { n: 4, label: 'r' } });
	});
	it('writes the stores it depends on even while writes are held, on flush', () => {
		const depKey = freshKey();
		const key = freshKey();
		const dep = make(depKey);
		const state = make(key, { savedAfter: [dep] });
		flushSync();
		const release = holdWritesWhile(() => true);
		try {
			flushSync(() => {
				dep.n = 2;
				state.n = 1;
			});
			expect(localStorage.getItem(key)).toBeNull();
			flushPersistedWrites();
			expect(stored(depKey).data.n).toBe(2);
			expect(stored(key).data.n).toBe(1);
		} finally {
			release();
		}
	});
	it('throws when savedAfter holds a state that is not persisted', () => {
		expect(() => make(freshKey(), { savedAfter: [{}] })).toThrow(/not persisted/);
	});
});
