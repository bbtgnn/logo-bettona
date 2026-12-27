import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { DrawableComposition } from '$lib/types';
import { composition } from '$lib/state/composition';
import { curve, project, ring, LINE, THREE_POINTS } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';

// The preview draws through the render pipeline: record what it is asked to draw.
const drawn = vi.hoisted(() => [] as DrawableComposition[]);
vi.mock('$lib/geometry/render-pipeline', () => ({
	createRenderPipeline: () => ({
		render: (input: { composition: DrawableComposition }) => drawn.push(input.composition),
		dispose: () => {}
	})
}));

import ArrivalPickerSheet from './ArrivalPickerSheet.svelte';

function open(ringId = 'a') {
	const onapply = vi.fn();
	const oncreate = vi.fn();
	const view = render(ArrivalPickerSheet, { open: true, ringId, onapply, oncreate });
	return { ...view, onapply, oncreate };
}
const option = (id: string) => page.getByTestId(`arrival-option-${id}`);
const radio = (id: string) => option(id).element().querySelector('input') as HTMLInputElement;
const apply = page.getByTestId('arrival-apply');
const preview = page.getByTestId('arrival-preview');
const sheet = page.getByRole('dialog');

describe('ArrivalPickerSheet', () => {
	beforeEach(() => {
		switchLocale('en');
		drawn.length = 0;
		project(
			[{ ...ring('a', 'builtin-0'), name: 'Petals' }, ring('b', 'builtin-0', 'builtin-3')],
			[curve('fits', 'Three points', THREE_POINTS), curve('short', 'Two points', LINE)]
		);
	});

	it('names the ring, and offers the curves that fit by name', async () => {
		open();
		await expect.element(page.getByText('Arrival shape for “Petals”')).toBeVisible();
		await expect.element(page.getByRole('radio', { name: 'Three points' })).toBeEnabled();
		await expect.element(option('builtin-1')).toHaveTextContent('Curve 2');
		expect(page.getByTestId('arrival-option-builtin-0').query()).toBeNull();
	});

	it('shows the curves that do not fit, says why, and does not let them be chosen', async () => {
		open();
		await expect
			.element(page.getByText('Not compatible (different point structure)'))
			.toBeVisible();
		await expect.element(page.getByText(/as many points as the starting shape/)).toBeVisible();
		await expect.element(page.getByRole('radio', { name: 'Two points' })).toBeDisabled();
		(option('short').element() as HTMLElement).click();
		expect(radio('short').checked).toBe(false);
		await expect.element(apply).toBeDisabled();
		expect(preview.query()).toBeNull();
	});

	it('says nothing about curves that do not fit when there are none', async () => {
		project([ring('a', 'builtin-0')]);
		open();
		await expect.element(option('builtin-1')).toBeVisible();
		expect(page.getByText(/Not compatible/).query()).toBeNull();
	});

	it('shows the chosen morph on the ring as it is, then applies it and closes', async () => {
		composition.rings[0] = { ...composition.rings[0], copiesOverride: 5, ringHeightOverride: 0.3 };
		const { onapply } = open();
		await userEvent.click(option('fits'));
		await expect.element(preview).toBeVisible();
		await expect.element(preview.getByRole('button', { name: 'Try' })).toBeVisible();
		await vi.waitFor(() =>
			expect(drawn.at(-1)).toMatchObject({
				copies: 5,
				rings: [{ ringHeight: 0.3, morphT: 1, secondaryTemplatePath: THREE_POINTS }]
			})
		);
		expect(onapply).not.toHaveBeenCalled();
		await userEvent.click(apply);
		expect(onapply.mock.calls).toEqual([['fits']]);
		await expect.poll(() => sheet.query()).toBeNull();
	});

	it('marks the curve in use, and applies only another one', async () => {
		const { onapply } = open('b');
		await expect.element(option('builtin-3')).toHaveTextContent('in use');
		expect(radio('builtin-3').checked).toBe(true);
		await expect.element(preview).toBeVisible();
		await expect.element(apply).toBeDisabled();
		await userEvent.click(option('builtin-4'));
		await userEvent.click(apply);
		expect(onapply.mock.calls).toEqual([['builtin-4']]);
	});

	it('without a curve that fits says so, and can make one from the starting shape', async () => {
		project([ring('a', 'short')], [curve('short', 'Two points', LINE)]);
		const { onapply, oncreate } = open();
		await expect.element(page.getByText(/^No compatible curve\./)).toBeVisible();
		await userEvent.click(page.getByRole('button', { name: '+ Create from starting shape' }));
		await expect.poll(() => oncreate.mock.calls.length).toBe(1);
		// Once closed: what it opens next can take the focus.
		expect(sheet.query()).toBeNull();
		expect(onapply).not.toHaveBeenCalled();
	});

	it('forgets the choice when it closes', async () => {
		const { rerender } = open();
		await userEvent.click(option('fits'));
		await rerender({ open: false });
		await expect.poll(() => sheet.query()).toBeNull();
		await rerender({ open: true, ringId: 'b' });
		await expect.element(option('fits')).toBeVisible();
		expect(radio('fits').checked).toBe(false);
		expect(radio('builtin-3').checked).toBe(true);
	});

	it('closes when its ring goes away', async () => {
		open('b');
		await expect.element(option('builtin-3')).toBeVisible();
		composition.rings = composition.rings.slice(0, 1);
		await expect.poll(() => sheet.query()).toBeNull();
	});
});
