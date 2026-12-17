import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';

type HistoryModule = typeof import('./history.svelte');

// Fresh module per test: history is a module singleton, and vi.resetModules() does not
// re-evaluate modules in the browser project, so a cache-busting query gives a new instance.
let generation = 0;
async function freshHistory(): Promise<HistoryModule> {
	return import(/* @vite-ignore */ `./history.svelte.ts?fresh=${++generation}`);
}

function fakeStore(h: HistoryModule, key: string, initial: Record<string, number>) {
	const state = $state({ ...initial });
	const registration = h.registerUndoable({
		key,
		snapshot: () => JSON.stringify(state),
		restore: (json) => Object.assign(state, JSON.parse(json))
	});
	flushSync();
	return { state, registration };
}

function settle(h: HistoryModule) {
	flushSync();
	vi.advanceTimersByTime(h.HISTORY_SETTLE_MS);
}

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('history', () => {
	it('records a settled change as one step that undo reverts and redo reapplies', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		expect(h.history.canUndo).toBe(true);
		expect(h.history.undo()).toBe(true);
		expect(state.v).toBe(0);
		expect(h.history.canRedo).toBe(true);
		expect(h.history.redo()).toBe(true);
		expect(state.v).toBe(1);
	});

	it('merges changes arriving within the settle window into one step', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		vi.advanceTimersByTime(h.HISTORY_SETTLE_MS - 1);
		state.v = 2;
		settle(h);
		h.history.undo();
		expect(state.v).toBe(0);
		expect(h.history.canUndo).toBe(false);
	});

	it('keeps a pointer gesture as one step however long it lasts', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		window.dispatchEvent(new PointerEvent('pointerdown'));
		state.v = 1;
		flushSync();
		vi.advanceTimersByTime(1000);
		state.v = 2;
		flushSync();
		vi.advanceTimersByTime(1000);
		expect(h.history.canUndo).toBe(false);
		window.dispatchEvent(new PointerEvent('pointerup'));
		expect(h.history.canUndo).toBe(true);
		h.history.undo();
		expect(state.v).toBe(0);
		expect(h.history.canUndo).toBe(false);
	});

	it('undoes changes made together to several stores as one step', async () => {
		const h = await freshHistory();
		const a = fakeStore(h, 'a', { v: 0 });
		const b = fakeStore(h, 'b', { w: 0 });
		a.state.v = 1;
		b.state.w = 1;
		settle(h);
		h.history.undo();
		expect([a.state.v, b.state.w]).toEqual([0, 0]);
		expect(h.history.canUndo).toBe(false);
	});

	it('does not record the restore as a new step', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		h.history.undo();
		settle(h);
		expect(h.history.canUndo).toBe(false);
		expect(h.history.canRedo).toBe(true);
	});

	it('drops the redo steps when a new change follows an undo', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		h.history.undo();
		state.v = 5;
		settle(h);
		expect(h.history.canRedo).toBe(false);
	});

	it('records nothing for what changes while suspended', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { v: 0 });
		gate.on = true;
		flushSync();
		state.v = 9;
		settle(h);
		gate.on = false;
		settle(h);
		expect(h.history.canUndo).toBe(false);
		expect(state.v).toBe(9);
	});

	it('closes the pending step when the suspension starts', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		gate.on = true;
		flushSync();
		gate.on = false;
		flushSync();
		expect(h.history.canUndo).toBe(true);
		expect(h.history.undo()).toBe(true);
		expect(state.v).toBe(0);
	});

	it('refuses undo and redo while suspended', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		gate.on = true;
		flushSync();
		expect(h.history.canUndo).toBe(false);
		expect(h.history.undo()).toBe(false);
		expect(state.v).toBe(1);
	});

	it('keeps at most HISTORY_LIMIT steps', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		for (let i = 1; i <= h.HISTORY_LIMIT + 5; i++) {
			state.v = i;
			settle(h);
		}
		let undone = 0;
		while (h.history.undo()) undone++;
		expect(undone).toBe(h.HISTORY_LIMIT);
		expect(state.v).toBe(5);
	});

	it('commit closes the pending step and undoIfLatest undoes only that step while latest', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		const id = h.history.commit();
		expect(id).not.toBeNull();
		expect(h.history.latestStepId).toBe(id);
		state.v = 2;
		flushSync();
		h.history.commit();
		expect(h.history.undoIfLatest(id!)).toBe(false);
		expect(state.v).toBe(2);
		h.history.undo();
		expect(h.history.undoIfLatest(id!)).toBe(true);
		expect(state.v).toBe(0);
	});

	it('never turns changes made inside withoutHistory into steps', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		h.withoutHistory(() => {
			state.v = 4;
		});
		settle(h);
		expect(h.history.canUndo).toBe(false);
		expect(state.v).toBe(4);
	});

	it('withoutHistory keeps a user edit made just before it as an undoable step', async () => {
		const h = await freshHistory();
		const a = fakeStore(h, 'a', { v: 0 });
		const b = fakeStore(h, 'b', { w: 0 });
		a.state.v = 1; // user edit: its history effect has not run yet
		h.withoutHistory(() => {
			b.state.w = 1;
		});
		settle(h);
		expect(h.history.canUndo).toBe(true);
		h.history.undo();
		expect(a.state.v).toBe(0);
		expect(b.state.w).toBe(1);
	});

	it('rebase makes the current value the new baseline without a step', async () => {
		const h = await freshHistory();
		const { state, registration } = fakeStore(h, 'a', { v: 0 });
		state.v = 3;
		registration.rebase();
		settle(h);
		expect(h.history.canUndo).toBe(false);
	});
});
