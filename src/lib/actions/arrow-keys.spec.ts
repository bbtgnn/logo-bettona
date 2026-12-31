import { describe, expect, it } from 'vitest';
import { arrowOf, slideOf } from './arrow-keys';

const press = (key: string, held: Partial<Parameters<typeof arrowOf>[0]> = {}) =>
	arrowOf({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...held });

describe('arrowOf', () => {
	it('says where each arrow goes: up is 1', () => {
		expect(press('ArrowLeft')).toEqual({ dx: -1, dy: 0, times: 1 });
		expect(press('ArrowRight')).toEqual({ dx: 1, dy: 0, times: 1 });
		expect(press('ArrowUp')).toEqual({ dx: 0, dy: 1, times: 1 });
		expect(press('ArrowDown')).toEqual({ dx: 0, dy: -1, times: 1 });
	});

	it('goes ten times as far with Shift', () => {
		expect(press('ArrowUp', { shiftKey: true })).toEqual({ dx: 0, dy: 1, times: 10 });
	});

	it('leaves to the browser the other keys, and the arrows with Alt, Ctrl or Cmd', () => {
		expect(press('a')).toBeNull();
		for (const held of ['altKey', 'ctrlKey', 'metaKey']) {
			expect(press('ArrowUp', { [held]: true }), held).toBeNull();
		}
	});
});

describe('slideOf', () => {
	const slide = (key: string, held = {}) =>
		slideOf({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...held });

	it('says how many steps a key moves a slider, or to which end', () => {
		const keys = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End', 'a'];
		expect(keys.map((key) => slide(key))).toEqual([1, 1, -1, -1, 'start', 'end', null]);
		expect(slide('ArrowLeft', { shiftKey: true })).toBe(-10);
		expect(slide('Home', { metaKey: true })).toBeNull();
	});
});
