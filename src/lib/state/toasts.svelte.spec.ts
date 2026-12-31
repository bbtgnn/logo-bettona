import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ToastsModule = typeof import('./toasts.svelte');
let generation = 0;
async function fresh(): Promise<ToastsModule> {
	return import(/* @vite-ignore */ `./toasts.svelte.ts?fresh=${++generation}`);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('toasts', () => {
	it('shows a notice and closes it after six seconds', async () => {
		const t = await fresh();
		t.showToast({ message: 'Anello 1 eliminato' });
		expect(t.toasts.items.map((x) => x.message)).toEqual(['Anello 1 eliminato']);
		vi.advanceTimersByTime(t.TOAST_DURATION_MS - 1);
		expect(t.toasts.items).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('keeps a notice until it is closed, when asked to', async () => {
		const t = await fresh();
		const id = t.showToast({ message: 'x', durationMs: null });
		vi.advanceTimersByTime(3_600_000);
		expect(t.toasts.items).toHaveLength(1);
		t.dismissToast(id);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('closes a notice on request', async () => {
		const t = await fresh();
		const id = t.showToast({ message: 'x' });
		t.dismissToast(id);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('keeps at most three notices, dropping the oldest', async () => {
		const t = await fresh();
		for (const message of ['a', 'b', 'c', 'd']) t.showToast({ message });
		expect(t.toasts.items.map((x) => x.message)).toEqual(['b', 'c', 'd']);
	});
	it('keeps the notices while they are in use, and gives them their whole time after', async () => {
		const t = await fresh();
		t.showToast({ message: 'a' });
		vi.advanceTimersByTime(5000);
		t.holdToasts();
		t.showToast({ message: 'b' });
		vi.advanceTimersByTime(60_000);
		expect(t.toasts.items.map((x) => x.message)).toEqual(['a', 'b']);
		t.releaseToasts();
		vi.advanceTimersByTime(t.TOAST_DURATION_MS - 1);
		expect(t.toasts.items).toHaveLength(2);
		vi.advanceTimersByTime(1);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('a hold ends with the last notice: the next one goes away by itself', async () => {
		const t = await fresh();
		const id = t.showToast({ message: 'a' });
		t.holdToasts();
		t.dismissToast(id);
		t.showToast({ message: 'b' });
		vi.advanceTimersByTime(t.TOAST_DURATION_MS);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('a notice without an end has none after a hold either', async () => {
		const t = await fresh();
		t.showToast({ message: 'x', durationMs: null });
		t.holdToasts();
		t.releaseToasts();
		vi.advanceTimersByTime(3_600_000);
		expect(t.toasts.items).toHaveLength(1);
	});
});
