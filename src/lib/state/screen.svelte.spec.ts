import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { phone, PHONE_QUERY } from './screen.svelte';
import css from '../../routes/layout.css?raw';

describe('screen', () => {
	it('the variant phone in the CSS and in the code are the same', () => {
		expect(css).toContain(`@custom-variant phone (@media ${PHONE_QUERY});`);
	});

	it.each([
		[390, 844, true],
		[767, 1024, true],
		// Lying down: the panel stays beside the mark, where there is room for both.
		[667, 375, false],
		[640, 360, false],
		[568, 320, true],
		// A window of 1280 × 1024 at 400 %, and a phone whose keyboard takes half of the page.
		[320, 256, true],
		[390, 380, true],
		[768, 1024, false],
		[1280, 720, false]
	])('at %i×%i phone is %s', async (width, height, expected) => {
		await page.viewport(width, height);
		await expect.poll(() => phone.current).toBe(expected);
	});
});
