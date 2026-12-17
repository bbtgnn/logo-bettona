import { describe, expect, it } from 'vitest';
import { applyChange } from './history-merge';

type Item = { id: string; v?: number; w?: number };
const items = (ids: string): Item[] => [...ids].map((id) => ({ id }));
const ids = (value: unknown) => (value as Item[]).map((item) => item.id).join('');
const merged = (current: string, from: string, to: string) =>
	ids(applyChange(items(current), items(from), items(to)));

describe('applyChange: objects', () => {
	it('keeps current when nothing changed, whatever the key order', () => {
		const current = { a: 9, b: 9 };
		expect(applyChange(current, { a: 1, b: 2 }, { b: 2, a: 1 })).toEqual({ a: 9, b: 9 });
	});
	it('takes only the changed keys', () => {
		expect(applyChange({ a: 1, b: 9 }, { a: 1, b: 2 }, { a: 5, b: 2 })).toEqual({ a: 5, b: 9 });
	});
	it('removes a key missing in `to` and sets a key missing in `from`', () => {
		expect(applyChange({ a: 1, x: 9 }, { a: 1 }, { b: 2 })).toEqual({ x: 9, b: 2 });
	});
	it('recurses into nested objects', () => {
		expect(
			applyChange(
				{ z: { bass: 1, mid: 9 } },
				{ z: { bass: 1, mid: 2 } },
				{ z: { bass: 4, mid: 2 } }
			)
		).toEqual({ z: { bass: 4, mid: 9 } });
	});
	it('replaces a path as a whole', () => {
		const from = { path: { cmds: ['M'], crds: [0, 0] } };
		const to = { path: { cmds: ['M'], crds: [5, 5] } };
		const current = { path: { cmds: ['M', 'L'], crds: [0, 0, 1, 1] } };
		expect(applyChange(current, from, to)).toEqual(to);
		expect(applyChange(current, from, from)).toEqual(current);
	});
});

describe('applyChange: arrays with ids', () => {
	it('removes the items the change removed and keeps unknown ones', () => {
		expect(merged('abxc', 'abc', 'ac')).toBe('axc');
	});
	it('recurses into items present everywhere', () => {
		expect(
			applyChange([{ id: 'a', v: 1, w: 9 }], [{ id: 'a', v: 1, w: 2 }], [{ id: 'a', v: 5, w: 2 }])
		).toEqual([{ id: 'a', v: 5, w: 9 }]);
	});
	it('leaves deleted an item current no longer has', () => {
		expect(
			applyChange([{ id: 'b' }], [{ id: 'a', v: 1 }, { id: 'b' }], [{ id: 'a', v: 2 }, { id: 'b' }])
		).toEqual([{ id: 'b' }]);
	});
	it('inserts a new item after its nearest predecessor that is present', () => {
		expect(merged('axcy', 'ac', 'abc')).toBe('abxcy');
		expect(merged('axd', 'acd', 'abcd')).toBe('abxd');
		expect(merged('ax', 'ac', 'acb')).toBe('abx');
	});
	it('inserts at the start when no predecessor is present', () => {
		expect(merged('xb', 'b', 'ab')).toBe('axb');
		expect(merged('', 'c', 'abc')).toBe('ab');
	});
	it('does not insert twice an item current already has', () => {
		expect(
			applyChange([{ id: 'b', v: 9 }, { id: 'a' }], [{ id: 'a' }], [{ id: 'a' }, { id: 'b', v: 1 }])
		).toEqual([{ id: 'b', v: 9 }, { id: 'a' }]);
	});
	it('works from and to an empty list', () => {
		expect(merged('x', '', 'a')).toBe('ax');
		expect(merged('ax', 'a', '')).toBe('x');
	});
	it('takes the order of `to` when the change reordered, unknown items following their predecessor', () => {
		expect(merged('xabyzc', 'abc', 'cba')).toBe('xcbyza');
	});
	it("keeps current's order when the change did not reorder", () => {
		expect(
			applyChange(
				[{ id: 'b' }, { id: 'a', v: 1 }],
				[{ id: 'a', v: 1 }, { id: 'b' }],
				[{ id: 'a', v: 2 }, { id: 'b' }]
			)
		).toEqual([{ id: 'b' }, { id: 'a', v: 2 }]);
	});
});

describe('applyChange: everything else', () => {
	it('merges equally long lists of objects without ids by index', () => {
		expect(
			applyChange(
				[{ p: 1, b: 9 }, { p: 8 }],
				[{ p: 1, b: 2 }, { p: 3 }],
				[{ p: 5, b: 2 }, { p: 3 }]
			)
		).toEqual([{ p: 5, b: 9 }, { p: 8 }]);
	});
	it('takes `to` when the lists differ in length, have repeated ids or hold plain values', () => {
		expect(applyChange([{ p: 1 }, { p: 9 }], [{ p: 1 }], [{ p: 2 }])).toEqual([{ p: 2 }]);
		expect(applyChange(items('ax'), items('aa'), items('a'))).toEqual(items('a'));
		expect(applyChange([1, 9], [1, 2], [3, 2])).toEqual([3, 2]);
	});
	it('takes `to` for single values and when the kinds differ', () => {
		expect(applyChange(9, 1, 2)).toBe(2);
		expect(applyChange({ a: 1 }, null, { a: 2 })).toEqual({ a: 2 });
		expect(applyChange({ a: 1 }, { a: 1 }, null)).toBeNull();
	});
});

describe('applyChange: undo then redo', () => {
	const ring = (id: string, height = 1) => ({
		id,
		height,
		path: { cmds: ['M'], crds: [height, 0] },
		waveConfig: null
	});
	const track = (id: string) => ({ paramId: id, keyframes: [{ id: `${id}-k`, time: 0 }] });
	const cases: Array<[string, object, object]> = [
		[
			'a ring deleted in the middle',
			{ rings: [ring('a'), ring('b'), ring('c')] },
			{ rings: [ring('a'), ring('c')] }
		],
		[
			'a reorder with an edit, an addition and a removal',
			{ rings: [ring('a'), ring('b'), ring('c'), ring('d')] },
			{ rings: [ring('e'), ring('d'), ring('b', 2), ring('f'), ring('a')] }
		],
		[
			'deleted keyframe tracks',
			{ tracks: { 'ring.a.x': track('x'), 'ring.b.x': track('y') } },
			{ tracks: { 'ring.b.x': track('y') } }
		]
	];
	it.each(cases)('gives back exactly %s', (_name, before, after) => {
		const inputs = JSON.stringify([before, after]);
		const undone = applyChange(after, after, before);
		expect(undone).toEqual(before);
		expect(applyChange(undone, before, after)).toEqual(after);
		expect(JSON.stringify([before, after])).toBe(inputs);
	});
	it('never mutates its inputs when it keeps foreign changes', () => {
		const from = { rings: [ring('a'), ring('b')] };
		const to = { rings: [ring('b', 3), ring('c'), ring('a')] };
		const current = { rings: [ring('x'), ring('a', 7), ring('b')], extra: 1 };
		const inputs = JSON.stringify([from, to, current]);
		const result = applyChange(current, from, to) as typeof current;
		expect(ids(result.rings)).toBe('xbca');
		expect(result.rings.at(-1)!.height).toBe(7);
		expect(JSON.stringify([from, to, current])).toBe(inputs);
	});
});
