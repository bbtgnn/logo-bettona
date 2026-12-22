import { describe, expect, it } from 'vitest';
import { resolveRingColor } from './ring-color';

describe('resolveRingColor', () => {
	it('is the scheme colour without an exception', () => {
		expect(resolveRingColor({ color: '#000000' })).toBe('#000000');
		expect(resolveRingColor({ color: '#000000', colorOverride: null })).toBe('#000000');
	});

	it('is the exception when the ring has one', () => {
		expect(resolveRingColor({ color: '#000000', colorOverride: '#ff0000' })).toBe('#ff0000');
	});
});
