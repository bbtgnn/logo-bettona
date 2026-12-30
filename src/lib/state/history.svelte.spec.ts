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

	describe('an arrow key', () => {
		const key = (type: 'keydown' | 'keyup', init: KeyboardEventInit = {}) =>
			window.dispatchEvent(new KeyboardEvent(type, { key: 'ArrowRight', ...init }));

		it('a held arrow is one step', async () => {
			const h = await freshHistory();
			const { state } = fakeStore(h, 'a', { v: 0 });
			key('keydown');
			state.v = 1;
			flushSync();
			// The first repeat comes later than the quiet period.
			vi.advanceTimersByTime(500);
			for (let v = 2; v < 5; v++) {
				key('keydown', { repeat: true });
				state.v = v;
				flushSync();
				vi.advanceTimersByTime(30);
			}
			key('keyup');
			expect(h.history.canUndo).toBe(false);
			vi.advanceTimersByTime(h.HISTORY_SETTLE_MS);
			expect(h.history.canUndo).toBe(true);
			h.history.undo();
			expect(state.v).toBe(0);
			expect(h.history.canUndo).toBe(false);
		});

		it('quick presses are one step: letting go only starts the quiet period again', async () => {
			const h = await freshHistory();
			const { state } = fakeStore(h, 'a', { v: 0 });
			for (let v = 1; v < 4; v++) {
				key('keydown');
				state.v = v;
				flushSync();
				vi.advanceTimersByTime(300);
				key('keyup');
				vi.advanceTimersByTime(300);
			}
			settle(h);
			h.history.undo();
			expect(state.v).toBe(0);
			expect(h.history.canUndo).toBe(false);
		});

		it('is let go when the window loses the focus, or with Cmd, which hides its release', async () => {
			const h = await freshHistory();
			const { state } = fakeStore(h, 'a', { v: 0 });
			key('keydown');
			state.v = 1;
			flushSync();
			window.dispatchEvent(new Event('blur'));
			expect(h.history.canUndo).toBe(true);
			key('keydown', { metaKey: true });
			state.v = 2;
			settle(h);
			h.history.undo();
			expect(state.v).toBe(1);
		});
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

	it('what a repair changes after an undo is neither a step nor the end of redo', async () => {
		const h = await freshHistory();
		const a = fakeStore(h, 'a', { v: 0 });
		const b = fakeStore(h, 'b', { w: 0 });
		const seen: number[] = [];
		h.onStepPutBack(() => {
			seen.push(a.state.v);
			b.state.w += 1;
		});
		a.state.v = 1;
		settle(h);
		expect(h.history.undo()).toBe(true);
		settle(h);
		expect([seen, b.state.w]).toEqual([[0], 1]);
		expect(h.history.canUndo).toBe(false);
		expect(h.history.redo()).toBe(true);
		settle(h);
		expect([seen, a.state.v, b.state.w]).toEqual([[0, 1], 1, 2]);
		expect(h.history.canRedo).toBe(false);
		h.history.undo();
		expect(a.state.v).toBe(0);
		expect(h.history.canUndo).toBe(false);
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

	it('a change of the app inside another one is not a step either', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { user: 0, outer: 0, inner: 0 });
		h.withoutHistory(() => {
			state.outer = 1;
			h.withoutHistory(() => (state.inner = 1));
		});
		settle(h);
		expect(h.history.canUndo).toBe(false);

		// What the person did just before is still a step, of its own.
		state.user = 1;
		h.withoutHistory(() => {
			state.outer = 2;
			h.withoutHistory(() => (state.inner = 2));
		});
		settle(h);
		h.history.undo();
		expect(state).toEqual({ user: 0, outer: 2, inner: 2 });
		expect(h.history.canUndo).toBe(false);
	});

	it('an app change that fails inside another one leaves the history working', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		expect(() =>
			h.withoutHistory(() =>
				h.withoutHistory(() => {
					throw new Error('no');
				})
			)
		).toThrow('no');
		state.v = 1;
		h.withoutHistory(() => {});
		settle(h);
		expect(h.history.canUndo).toBe(true);
	});

	it('rebase makes the current value the new baseline without a step', async () => {
		const h = await freshHistory();
		const { state, registration } = fakeStore(h, 'a', { v: 0 });
		state.v = 3;
		registration.rebase();
		settle(h);
		expect(h.history.canUndo).toBe(false);
	});

	it('gives no step, and keeps redo, for a value moved away and back', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		h.history.undo();
		state.v = 5;
		flushSync();
		state.v = 0;
		flushSync();
		expect(h.history.commit()).toBeNull();
		expect(h.history.canUndo).toBe(false);
		expect(h.history.canRedo).toBe(true);
		h.history.redo();
		expect(state.v).toBe(1);
	});

	it('drops from a step the store that ended where it started', async () => {
		const h = await freshHistory();
		const a = fakeStore(h, 'a', { v: 0 });
		const b = $state({ w: 0 });
		const restoreB = vi.fn();
		h.registerUndoable({ key: 'b', snapshot: () => JSON.stringify(b), restore: restoreB });
		a.state.v = 1;
		b.w = 1;
		flushSync();
		b.w = 0;
		settle(h);
		h.history.undo();
		expect(a.state.v).toBe(0);
		expect(restoreB).not.toHaveBeenCalled();
	});

	// Runs `edit` as playback would: the history is suspended around it.
	function whileSuspended(h: HistoryModule, edit: () => void) {
		const gate = $state({ on: true });
		const release = h.suspendHistoryWhile(() => gate.on);
		flushSync();
		edit();
		flushSync();
		gate.on = false;
		flushSync();
		release();
		flushSync();
	}

	it('undo then redo returns the value the step field was tuned to while suspended', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 5 });
		state.v = 6;
		settle(h);
		whileSuspended(h, () => (state.v = 9));
		h.history.undo();
		expect(state.v).toBe(5);
		h.history.redo();
		expect(state.v).toBe(9);
		h.history.undo();
		expect(state.v).toBe(5);
	});

	it('undo then redo brings back an added item with the edits made to it while suspended', async () => {
		const h = await freshHistory();
		const state = $state({ rings: [{ id: 'a', height: 1 }] });
		h.registerUndoable({
			key: 'rings',
			snapshot: () => JSON.stringify(state),
			restore: (json) => Object.assign(state, JSON.parse(json))
		});
		flushSync();
		state.rings.push({ id: 'b', height: 1 });
		settle(h);
		whileSuspended(h, () => (state.rings[1].height = 7));
		h.history.undo();
		expect(state.rings.map((r) => r.id)).toEqual(['a']);
		h.history.redo();
		expect($state.snapshot(state.rings)).toEqual([
			{ id: 'a', height: 1 },
			{ id: 'b', height: 7 }
		]);
	});

	it('redo then undo returns the value tuned while suspended after the first undo', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 5 });
		state.v = 6;
		settle(h);
		h.history.undo();
		whileSuspended(h, () => (state.v = 7));
		h.history.redo();
		expect(state.v).toBe(6);
		h.history.undo();
		expect(state.v).toBe(7);
	});

	it('undo and redo keep an edit made while suspended', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { a: 0, b: 0, c: 0 });
		state.a = 1;
		settle(h);
		state.b = 1;
		settle(h);
		gate.on = true;
		flushSync();
		state.c = 7;
		flushSync();
		gate.on = false;
		flushSync();
		const seen: Array<Record<string, number>> = [];
		for (const move of ['undo', 'undo', 'redo', 'redo'] as const) {
			h.history[move]();
			seen.push({ ...state });
		}
		expect(seen).toEqual([
			{ a: 1, b: 0, c: 7 },
			{ a: 0, b: 0, c: 7 },
			{ a: 1, b: 0, c: 7 },
			{ a: 1, b: 1, c: 7 }
		]);
	});

	it('withoutHistory keeps its own change out of a step still pending', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0, w: 0 });
		state.v = 1;
		h.withoutHistory(() => {
			state.w = 1;
		});
		state.v = 2; // still the same step
		settle(h);
		h.history.undo();
		expect({ ...state }).toEqual({ v: 0, w: 1 });
		h.history.redo();
		expect({ ...state }).toEqual({ v: 2, w: 1 });
	});

	it('does not parse snapshots when a store without a pending step is rebased', async () => {
		const h = await freshHistory();
		const { state, registration } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		const parse = vi.spyOn(JSON, 'parse');
		registration.rebase();
		const calls = parse.mock.calls.length;
		parse.mockRestore();
		expect(calls).toBe(0);
	});

	it.each([
		{ lost: 'the window loses focus', signal: () => new Event('blur') },
		{
			lost: 'the pointer moves with no button held',
			signal: () => new PointerEvent('pointermove', { buttons: 0 })
		}
	])('ends a gesture whose release never arrived when $lost', async ({ signal }) => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		window.dispatchEvent(new PointerEvent('pointerdown', { buttons: 1 }));
		state.v = 1;
		settle(h);
		expect(h.history.canUndo).toBe(false);
		window.dispatchEvent(signal());
		expect(h.history.canUndo).toBe(true);
		// Later edits close on their own again.
		state.v = 2;
		settle(h);
		h.history.undo();
		expect(state.v).toBe(1);
	});

	it('keeps the gesture open while the button is held and focus moves inside the page', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		const field = document.body.appendChild(document.createElement('input'));
		field.focus();
		window.dispatchEvent(new PointerEvent('pointerdown', { buttons: 1 }));
		state.v = 1;
		settle(h);
		window.dispatchEvent(new PointerEvent('pointermove', { buttons: 1 }));
		field.dispatchEvent(new FocusEvent('blur'));
		field.remove();
		expect(h.history.canUndo).toBe(false);
		window.dispatchEvent(new PointerEvent('pointerup'));
		expect(h.history.canUndo).toBe(true);
	});

	it('leaves a pending edit open when the pointer moves without a gesture', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		window.dispatchEvent(new PointerEvent('pointermove', { buttons: 0 }));
		expect(h.history.canUndo).toBe(false);
	});
});
