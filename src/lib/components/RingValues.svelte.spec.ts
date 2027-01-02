import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import RingValues from './RingValues.svelte';
import type { Ring } from '$lib/types';
import { composition } from '$lib/state/composition';
import { closeStep } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

/** A ring with no exceptions, on a base curve. */
function plainRing(id: string): Ring {
	return { id, color: '#000', curveId: 'builtin-0', arrivalCurveId: null, morphT: 0 };
}

describe('RingValues', () => {
	beforeEach(() => switchLocale('en'));

	it('the innermost ring has no spacing', async () => {
		composition.rings = [plainRing('a'), plainRing('b')];
		render(RingValues, { ring: composition.rings[0], index: 0 });
		render(RingValues, { ring: composition.rings[1], index: 1 });
		expect(page.getByTestId('ring-spacing-0-state').query()).toBeNull();
		await expect.element(page.getByTestId('ring-spacing-1-state')).toBeInTheDocument();
	});

	it('height, copies and spacing inherit from the mark until changed', async () => {
		composition.rings = [plainRing('a'), plainRing('b')];
		render(RingValues, { ring: composition.rings[1], index: 1 });
		for (const control of ['height', 'copies', 'spacing']) {
			await expect
				.element(page.getByTestId(`ring-${control}-1-state`))
				.toHaveTextContent('inherits');
		}
		await expect
			.element(page.getByTestId('ring-height-1-input'))
			.toHaveValue(composition.ringHeight);
	});

	it('changing the height makes an exception, and reset brings the mark value back', async () => {
		composition.rings = [plainRing('a')];
		closeStep();
		const { rerender } = render(RingValues, { ring: composition.rings[0], index: 0 });
		await userEvent.fill(page.getByTestId('ring-height-0-input'), '0.3');
		await userEvent.keyboard('{Enter}');
		closeStep();
		await rerender({ ring: composition.rings[0], index: 0 });
		await expect.element(page.getByTestId('ring-height-0-state')).toHaveTextContent('*');
		await page.getByTestId('ring-height-0-reset').click();
		closeStep();
		await rerender({ ring: composition.rings[0], index: 0 });
		expect(composition.rings[0].ringHeightOverride).toBeNull();
		await expect.element(page.getByTestId('ring-height-0-state')).toHaveTextContent('inherits');
		expect(history.undo()).toBe(true);
		expect(composition.rings[0].ringHeightOverride).toBe(0.3);
	});

	it('the colour follows the scheme until chosen, and reset brings it back', async () => {
		composition.rings = [{ ...plainRing('a'), color: '#000000' }];
		render(RingValues, { ring: composition.rings[0], index: 0 });
		const input = page.getByTestId('ring-color-0-input');
		await expect.element(input).toHaveValue('#000000');
		await expect.element(page.getByTestId('ring-color-0-state')).toHaveTextContent('inherits');
		const el = input.element() as HTMLInputElement;
		el.value = '#ff0000';
		el.dispatchEvent(new Event('input', { bubbles: true }));
		expect(composition.rings[0].colorOverride).toBe('#ff0000');
	});

	it('reset takes the colour exception away', async () => {
		composition.rings = [{ ...plainRing('a'), color: '#000000', colorOverride: '#ff0000' }];
		render(RingValues, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-color-0-reset').click();
		expect(composition.rings[0].colorOverride).toBeNull();
	});

	it('names the ring, and an empty name gives its number back', async () => {
		composition.rings = [plainRing('a')];
		render(RingValues, { ring: composition.rings[0], index: 0 });
		const field = page.getByTestId('ring-name-0');
		await expect.element(field).toHaveAttribute('placeholder', 'Ring 1');
		await userEvent.fill(field, 'Corona');
		expect(composition.rings[0].name).toBe('Corona');
		await userEvent.fill(field, '   ');
		expect(composition.rings[0].name?.trim() ?? '').toBe('');
	});
});
