import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { flushSync } from 'svelte';
import MorphCard from './MorphCard.svelte';
import {
	animationState,
	scrubTo,
	setCombineMorph,
	setLayerEnabled,
	stopAnimation
} from '$lib/state/animation';
import { composition, reorderRings } from '$lib/state/composition';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { drawableRing, editRingCurve, findCurve } from '$lib/state/curve-links';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { addCurve, pathLibrary } from '$lib/state/path-library';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import type { Ring } from '$lib/types';

const ring = (id: string, arrival: string | null, name?: string): Ring => ({
	id,
	name,
	color: '#000',
	curveId: 'builtin-0',
	arrivalCurveId: arrival,
	morphT: 0
});

const reset = () => {
	stopAnimation();
	setLayerEnabled('morph', true);
	setLayerEnabled('audioBars', false);
	setCombineMorph(false);
	for (const id of Object.keys(keyframes.tracks)) keyframes.deleteTrack(id);
	for (const { id } of toasts.items) dismissToast(id);
	flushSync();
};
const row = (i: number) => page.getByTestId(`morph-row-${i}`);
const sheet = page.getByRole('dialog');
const option = (id: string) => page.getByTestId(`arrival-option-${id}`);
function open() {
	const onedit = vi.fn();
	render(MorphCard, { onedit });
	return { onedit };
}
const blend = (name: string) =>
	page.getByRole('spinbutton', { name: `${name} · Blend`, exact: true });
async function setBlend(name: string, value: string) {
	await userEvent.fill(blend(name), value);
	await userEvent.keyboard('{Enter}');
}

describe('MorphCard', () => {
	beforeEach(() => {
		switchLocale('en');
		reset();
		pathLibrary.entries = withBuiltinCurves([]);
		composition.rings = [ring('a', 'builtin-1', 'Petals'), ring('b', null)];
	});
	afterEach(reset);

	it('counts the rings with an arrival shape and has a row for each ring', async () => {
		render(MorphCard);
		await expect.element(page.getByText('Rings with an arrival shape: 1 of 2')).toBeVisible();
		await expect.element(row(0)).toHaveTextContent('Petals');
		expect(row(0).element().querySelectorAll('[data-testid^="morph-shape-"] svg')).toHaveLength(2);
		await expect.element(blend('Petals')).toBeVisible();
		await expect.element(row(1)).toHaveTextContent('Ring 2');
		await expect.element(row(1).getByRole('button', { name: 'Add arrival shape' })).toBeVisible();
		expect(row(1).getByRole('slider').query()).toBeNull();
	});

	it('lists each arrival shape under Advanced, with what can be done to it', async () => {
		const { onedit } = open();
		const item = page.getByTestId('ring-morph-config-0');
		await expect.element(item).not.toBeVisible();
		await userEvent.click(page.getByRole('button', { name: 'Advanced · Morph', exact: true }));
		await expect.element(item).toBeVisible();
		await expect.element(item).toHaveTextContent('Petals');
		await expect.element(item).toHaveTextContent('Curve 2');
		expect(page.getByTestId('ring-morph-config-1').query()).toBeNull();
		expect(item.getByTestId('curve-editor').query()).toBeNull();
		expect(item.element().querySelector('input')).toBeNull();
		await expect.element(item.getByRole('button', { name: 'Make independent' })).toBeVisible();

		await userEvent.click(item.getByRole('button', { name: 'Edit · Petals' }));
		expect(onedit.mock.calls).toEqual([['a']]);
		await userEvent.click(item.getByRole('button', { name: 'Change · Petals' }));
		await expect.element(sheet).toHaveTextContent('Arrival shape for “Petals”');
		await expect.element(option('builtin-1')).toHaveTextContent('in use');
		await userEvent.click(option('builtin-5'));
		await userEvent.click(page.getByTestId('arrival-apply'));
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-5');
		await expect.poll(() => sheet.query()).toBeNull();

		await userEvent.click(item.getByRole('button', { name: 'Remove arrival shape · Petals' }));
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		await expect.element(row(0).getByRole('button', { name: 'Add arrival shape' })).toBeVisible();
	});

	it('a removed arrival shape is told; Undo brings back the shape and its track', async () => {
		keyframes.addKeyframe('ring.a.morphT', { time: 0, value: 0.5 });
		flushSync();
		open();
		await userEvent.click(page.getByTestId('effect-advanced-morph'));
		await userEvent.click(page.getByTestId('morph-remove-0'));
		expect(composition.rings[0].arrivalCurveId).toBeNull();
		expect(keyframes.tracks['ring.a.morphT']).toBeUndefined();
		expect(toasts.items.map((t) => t.message)).toEqual(['Arrival shape removed: Petals']);
		// Its own button is gone: the focus is on the one that makes another.
		await expect.element(page.getByTestId('morph-create-0')).toHaveFocus();

		toasts.items[0].action!.run();
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-1');
		expect(keyframes.tracks['ring.a.morphT'].keyframes).toHaveLength(1);
	});

	it('without arrival shapes has no Advanced, and without rings says what to do', async () => {
		composition.rings = [ring('b', null)];
		render(MorphCard);
		await expect.element(row(0)).toBeVisible();
		expect(page.getByTestId('effect-advanced-morph').query()).toBeNull();
		composition.rings = [];
		await expect
			.element(page.getByText(/^No rings yet\..*add an arrival shape here\.$/))
			.toBeVisible();
	});

	it('a ring without a shape cannot get an arrival one: it says why', async () => {
		composition.rings = [{ ...ring('b', null), curveId: null }];
		render(MorphCard);
		await expect.element(row(0)).toHaveTextContent('This ring has no shape yet.');
		expect(row(0).getByRole('button').query()).toBeNull();
	});

	it('"Arrival shape" asks for the shape, and the chosen one starts the morph', async () => {
		const { onedit } = open();
		await userEvent.click(
			page.getByRole('button', { name: 'Add arrival shape · Ring 2', exact: true })
		);
		await expect.element(sheet).toHaveTextContent('Arrival shape for “Ring 2”');
		expect(composition.rings[1].arrivalCurveId).toBeNull();
		await userEvent.click(option('builtin-5'));
		await userEvent.click(page.getByTestId('arrival-apply'));
		expect(composition.rings[1].arrivalCurveId).toBe('builtin-5');
		await expect.element(blend('Ring 2')).toBeVisible();
		expect(row(1).element().querySelectorAll('[data-testid^="morph-shape-"] svg')).toHaveLength(2);
		expect(keyframes.tracks['ring.b.morphT'].keyframes).toHaveLength(2);
		expect(onedit).not.toHaveBeenCalled();
		// Its button is gone: the focus is on the row.
		await expect.poll(() => document.activeElement).toBe(row(1).element());
	});

	it('made from the starting shape it opens the editor, and says it does not move yet', async () => {
		const { onedit } = open();
		expect(page.getByTestId('morph-same-0').query()).toBeNull();
		await userEvent.click(page.getByTestId('morph-create-1'));
		await userEvent.click(page.getByTestId('arrival-create'));
		await expect.poll(() => onedit.mock.calls).toEqual([['b']]);
		const made = drawableRing(composition.rings[1]);
		expect(made.secondaryTemplatePath).toEqual(made.templatePath);
		expect(composition.rings[1].arrivalCurveId).not.toBe('builtin-0');

		const same = page.getByTestId('morph-same-1');
		await expect.element(same).toHaveTextContent('Same as the starting shape');
		await userEvent.click(same.getByRole('button', { name: 'Edit · Ring 2' }));
		expect(onedit.mock.calls).toEqual([['b'], ['b']]);
		editRingCurve(1, 'arrival', findCurve('builtin-3')!.path);
		await expect.element(same).not.toBeInTheDocument();
	});

	it('one curve as both shapes: Edit on the hint edits a copy, so the morph can move', async () => {
		const { id } = addCurve({ name: 'Mine', path: findCurve('builtin-0')!.path });
		composition.rings = [{ ...ring('a', id), curveId: id }];
		const { onedit } = open();
		const same = page.getByTestId('morph-same-0');
		await userEvent.click(same.getByRole('button', { name: 'Edit · Ring 1' }));
		expect(onedit.mock.calls).toEqual([['a']]);
		expect(composition.rings[0].curveId).toBe(id);
		expect(composition.rings[0].arrivalCurveId).not.toBe(id);
		editRingCurve(0, 'arrival', findCurve('builtin-3')!.path);
		await expect.element(same).not.toBeInTheDocument();
		expect(findCurve(id)!.path).toEqual(findCurve('builtin-0')!.path);
	});

	it('the sheet stays on its ring when the rings are reordered', async () => {
		open();
		await userEvent.click(page.getByTestId('morph-create-1'));
		await expect.element(sheet).toHaveTextContent('Ring 2');
		reorderRings(0, 1);
		await expect.element(sheet).toHaveTextContent('Arrival shape for “Ring 1”');
		await userEvent.click(option('builtin-5'));
		await userEvent.click(page.getByTestId('arrival-apply'));
		expect(composition.rings.map((r) => [r.id, r.arrivalCurveId])).toEqual([
			['b', 'builtin-5'],
			['a', 'builtin-1']
		]);
	});

	it('Cancel gives the focus back to the button that opened the sheet', async () => {
		open();
		await userEvent.click(page.getByTestId('morph-create-1'));
		await expect.element(sheet).toBeVisible();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => sheet.query()).toBeNull();
		await expect
			.poll(() => document.activeElement)
			.toBe(page.getByTestId('morph-create-1').element());
		expect(composition.rings[1].arrivalCurveId).toBeNull();
	});

	it('Blend writes a keyframe at the playhead while its stopwatch is on', async () => {
		const track = 'ring.a.morphT';
		keyframes.addKeyframe(track, { time: 0, value: 0 });
		keyframes.addKeyframe(track, { time: 1, value: 1 });
		keyframes.setTrackEnabled(track, true);
		scrubTo(0.5);
		render(MorphCard);
		await setBlend('Petals', '0.9');
		expect(keyframes.tracks[track].keyframes).toHaveLength(3);
		scrubTo(0);
		expect(composition.rings[0].morphT).toBe(0);
		scrubTo(0.5);
		expect(composition.rings[0].morphT).toBeCloseTo(0.9, 6);
	});

	it('Blend sets the ring directly while its stopwatch is off', async () => {
		render(MorphCard);
		await setBlend('Petals', '0.4');
		expect(composition.rings[0].morphT).toBe(0.4);
		expect(keyframes.tracks['ring.a.morphT']).toBeUndefined();
	});

	it('after a reorder Blend moves the ring its row is named after', async () => {
		composition.rings = [ring('a', 'builtin-1', 'Petals'), ring('b', 'builtin-1', 'Crown')];
		render(MorphCard);
		reorderRings(0, 1);
		await expect.element(row(0)).toHaveTextContent('Crown');
		await setBlend('Petals', '0.7');
		expect(composition.rings.map((r) => [r.id, r.morphT])).toEqual([
			['b', 0],
			['a', 0.7]
		]);
	});

	it('says when an audio effect holds the morph back, and combines them on request', async () => {
		render(MorphCard);
		const notice = page.getByTestId('morph-suspended');
		await expect.element(blend('Petals')).toBeVisible();
		expect(notice.query()).toBeNull();

		setLayerEnabled('audioBars', true);
		await expect.element(notice).toHaveTextContent('On hold while an audio effect is on.');
		await expect.element(page.getByRole('status')).toHaveTextContent('On hold');
		await userEvent.click(page.getByTestId('morph-combine'));
		expect(animationState.combineMorph).toBe(true);
		expect(notice.query()).toBeNull();
		await expect.element(page.getByText('Combined with the audio.')).toBeVisible();

		await userEvent.click(page.getByTestId('morph-hold'));
		expect(animationState.combineMorph).toBe(false);
		await expect.element(notice).toBeVisible();
	});

	it.each<[string, () => void]>([
		['the morph is off', () => setLayerEnabled('morph', false)],
		['no ring has an arrival shape', () => (composition.rings = [ring('b', null)])]
	])('says nothing about the audio when %s', async (_, change) => {
		setLayerEnabled('audioBars', true);
		change();
		render(MorphCard);
		await expect.element(row(0)).toBeVisible();
		expect(page.getByTestId('morph-suspended').query()).toBeNull();
		expect(page.getByTestId('morph-hold').query()).toBeNull();
	});
});
