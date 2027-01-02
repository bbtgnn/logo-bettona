import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Path } from '$lib/types';
import { RETIRED_CURVES, withBuiltinCurves } from './builtin-curves';

let generation = 0;

function fresh(): Promise<typeof import('./path-library')> {
	return import(/* @vite-ignore */ `./path-library.ts?fresh=${++generation}`);
}

const add = (mod: typeof import('./path-library'), path: Path) =>
	mod.addCurve({ name: 'Mine', path });

describe('addCurve', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
	});

	it('appends a curve with a unique id, under a name no other curve has', async () => {
		const mod = await import('./path-library');
		mod.pathLibrary.entries = withBuiltinCurves([]);
		const path: Path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

		const a = add(mod, path);
		const b = add(mod, path);

		expect(mod.pathLibrary.entries.slice(-2).map((e) => e.name)).toEqual(['Mine', 'Mine 2']);
		expect(a.id).not.toBe(b.id);
	});

	it('deep-clones the stored path (mutating source does not change entry)', async () => {
		const mod = await import('./path-library');
		const path: Path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

		const entry = add(mod, path);
		path.crds[0] = 999;

		expect(entry.path.crds[0]).toBe(0);
	});
});

describe('removeEntry', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
	});

	it('removes the entry with the given id', async () => {
		const mod = await import('./path-library');
		mod.pathLibrary.entries = [];
		const a = add(mod, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] });
		const b = add(mod, { cmds: ['M', 'L'], crds: [2, 2, 3, 3] });

		mod.removeEntry(a.id);

		expect(mod.pathLibrary.entries.map((e) => e.id)).toEqual([b.id]);
	});

	it('never removes a builtin entry', async () => {
		const mod = await import('./path-library');
		mod.pathLibrary.entries = [];
		const a = add(mod, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] });
		mod.pathLibrary.entries = mod.pathLibrary.entries.map((e) =>
			e.id === a.id ? { ...e, builtin: true } : e
		);

		mod.removeEntry(a.id);

		expect(mod.pathLibrary.entries).toHaveLength(1);
	});
});

describe('renameEntry', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
	});

	it('renames a user entry (trimmed)', async () => {
		const mod = await import('./path-library');
		mod.pathLibrary.entries = [];
		const a = add(mod, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] });

		mod.renameEntry(a.id, '  Logo cerchio  ');

		expect(mod.pathLibrary.entries[0].name).toBe('Logo cerchio');
	});

	it('ignores an empty/whitespace name', async () => {
		const mod = await import('./path-library');
		mod.pathLibrary.entries = [];
		const a = add(mod, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] });

		mod.renameEntry(a.id, '   ');

		expect(mod.pathLibrary.entries[0].name).toBe('Mine');
	});

	it('never renames a builtin entry', async () => {
		const mod = await import('./path-library');
		mod.pathLibrary.entries = [];
		const a = add(mod, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] });
		mod.pathLibrary.entries = mod.pathLibrary.entries.map((e) =>
			e.id === a.id ? { ...e, builtin: true } : e
		);

		mod.renameEntry(a.id, 'Cambiato');

		expect(mod.pathLibrary.entries[0].name).toBe('Mine');
	});
});

describe('path library storage', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
	});
	it('loads a library saved before versioning and keeps a backup', async () => {
		const raw = JSON.stringify({
			entries: [
				{
					id: 'u1',
					name: 'Mia',
					createdAt: 1,
					path: { cmds: ['M', 'L'], crds: [0, 0, 1, 1] }
				}
			]
		});
		localStorage.setItem('path-library', raw);
		const mod = await fresh();
		expect(mod.pathLibrary.entries.map((e) => e.id)).toContain('u1');
		expect(localStorage.getItem('bettona-backup:path-library:v0')).toBe(raw);
	});
	it('has the base curves from the first visit, without an undo step', async () => {
		const { history } = await import('./history.svelte');
		const mod = await fresh();
		flushSync();
		// Settles what other specs left in the shared history, then checks nothing new is pending.
		history.commit();
		flushSync();
		expect(mod.pathLibrary.entries.filter((e) => e.builtin)).toHaveLength(8);
		expect(history.commit()).toBeNull();
	});
	it('converts a library saved by the previous version, keeping a backup', async () => {
		const path = { cmds: ['M', 'L'], crds: [0, 0, 1, 1] };
		const other = { cmds: ['M', 'L'], crds: [0, 0, 5, 5] };
		const raw = JSON.stringify({
			$version: 1,
			data: {
				entries: [{ id: 'u1', name: 'Petali', createdAt: 3, path, secondaryPath: other }]
			}
		});
		localStorage.setItem('path-library', raw);
		const mod = await fresh();
		const mine = mod.pathLibrary.entries.filter((e) => !e.builtin);
		expect(mine.map((e) => e.id)).toEqual(['u1', 'u1-arrival']);
		expect(mine[1].path).toEqual(other);
		expect(mod.pathLibrary.entries.filter((e) => e.builtin)).toHaveLength(8);
		expect(localStorage.getItem('bettona-backup:path-library:v1')).toBe(raw);
		expect(JSON.parse(localStorage.getItem('path-library')!).$version).toBe(2);
	});
	it('a library saved with the eleven base curves opens with eight, keeping a backup', async () => {
		const entries = withBuiltinCurves([]).concat(
			RETIRED_CURVES.map((c) => ({ ...c, builtin: true }))
		);
		const raw = JSON.stringify({ $version: 2, data: { entries } });
		localStorage.setItem('path-library', raw);
		const mod = await fresh();
		expect(mod.pathLibrary.entries.map((e) => e.id)).toEqual(entries.slice(0, 8).map((e) => e.id));
		expect(localStorage.getItem('bettona-backup:path-library:v2')).toBe(raw);
	});
	it('gives copies a name of their own', async () => {
		const { switchLocale } = await import('./locale.svelte');
		switchLocale('it');
		try {
			const mod = await fresh();
			const source = add(mod, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] });
			mod.renameEntry(source.id, 'Petali');
			const first = mod.duplicateEntry(mod.pathLibrary.entries.find((e) => e.id === source.id)!);
			const second = mod.duplicateEntry(mod.pathLibrary.entries.find((e) => e.id === source.id)!);
			expect(first.name).toBe('Petali (copia)');
			expect(second.name).toBe('Petali (copia) 2');
		} finally {
			switchLocale('en');
		}
	});
});
