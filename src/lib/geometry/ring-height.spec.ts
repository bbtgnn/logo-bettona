import { describe, expect, it } from 'vitest';
import { resolveRingHeight } from './ring-height';

describe('resolveRingHeight', () => {
	it('a ring without an exception takes the mark height', () => {
		expect(resolveRingHeight({}, 0.12)).toBe(0.12);
		expect(resolveRingHeight({ ringHeightOverride: null }, 0.3)).toBe(0.3);
	});

	it('an exception wins over the mark height', () => {
		expect(resolveRingHeight({ ringHeightOverride: 0.2 }, 0.12)).toBe(0.2);
	});
});
