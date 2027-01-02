import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import RingRow from './RingRow.svelte';
import type { Ring } from '$lib/types';
import { animationState, stopAnimation, togglePlay } from '$lib/state/animation';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { composition } from '$lib/state/composition';
import { PETAL, curve } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { pathLibrary } from '$lib/state/path-library';
import { hoverRing, openRingFromCanvas, selectRing, selection } from '$lib/state/selection.svelte';
import { toasts } from '$lib/state/toasts.svelte';

/** A ring with no exceptions, on a base curve. */
function plainRing(id: string): Ring {
	return { id, color: '#000', curveId: 'builtin-0', arrivalCurveId: null, morphT: 0 };
}

const morphRing = (): Ring => ({
	...plainRing('test-ring'),
	curveId: 'start',
	arrivalCurveId: 'start',
	morphT: 0.5
});

describe('RingRow', () => {
	beforeEach(() => {
		switchLocale('en');
		selectRing(null);
		hoverRing(null);
		pathLibrary.entries = withBuiltinCurves([curve('start', 'Forma', PETAL)]);
	});

	it('shows the name of the ring or, without one, its number', async () => {
		composition.rings = [plainRing('r')];
		const { rerender } = await render(RingRow, {
			ring: { ...plainRing('r'), name: 'Corona' },
			index: 0
		});
		await expect.element(page.getByRole('button', { name: /^Corona/ })).toBeVisible();
		await rerender({ ring: { ...plainRing('r'), name: '  ' }, index: 0 });
		await expect.element(page.getByRole('button', { name: /^Ring 1/ })).toBeVisible();
	});

	it('deleting a ring shows a notice whose Undo brings back the ring and its tracks', async () => {
		composition.rings = [morphRing()];
		const track = 'ring.test-ring.morphT';
		keyframes.addKeyframe(track, { time: 0, value: 0 });
		// Close the setup as its own step, so the deletion is a step of its own.
		flushSync();
		history.commit();
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-menu-0').click();
		await page.getByTestId('ring-delete-0').click();
		expect(composition.rings).toHaveLength(0);
		expect(keyframes.tracks[track]).toBeUndefined();
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toContain('Ring 1');
		notice.action!.run();
		expect(composition.rings.map((r) => r.id)).toEqual(['test-ring']);
		expect(keyframes.tracks[track]?.keyframes).toHaveLength(1);
	});

	it('deleting a ring during playback pauses first, so the notice can undo it', async () => {
		composition.rings = [morphRing(), { ...morphRing(), id: 'other-ring' }];
		flushSync();
		history.commit();
		render(RingRow, { ring: composition.rings[0], index: 0 });
		togglePlay();
		flushSync();
		try {
			await page.getByTestId('ring-menu-0').click();
			await page.getByTestId('ring-delete-0').click();
			expect(composition.rings.map((r) => r.id)).toEqual(['other-ring']);
			expect(animationState.isPlaying).toBe(false);
			expect(animationState.isPaused).toBe(true);
			toasts.items.at(-1)!.action!.run();
			expect(composition.rings.map((r) => r.id)).toEqual(['test-ring', 'other-ring']);
		} finally {
			stopAnimation();
		}
	});

	it('shows the exception count only when the ring has exceptions', async () => {
		composition.rings = [{ ...plainRing('r'), copiesOverride: 6, colorOverride: '#ff0000' }];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		const badge = page.getByTestId('ring-exceptions-0');
		await expect.element(badge).toHaveTextContent('*2');
		await expect.element(badge).toHaveAccessibleName('Exceptions: 2');
	});

	it('hides the exception count on a plain ring', async () => {
		composition.rings = [plainRing('r')];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await expect.element(page.getByTestId('ring-row-0')).toBeInTheDocument();
		expect(page.getByTestId('ring-exceptions-0').query()).toBeNull();
	});

	it('shows the thumbnail of the ring curve', async () => {
		composition.rings = [plainRing('r')];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await expect.element(page.getByTestId('ring-thumb-0')).toBeInTheDocument();
		expect(page.getByTestId('ring-thumb-empty-0').query()).toBeNull();
	});

	it('shows an empty thumbnail when the ring has no curve', async () => {
		composition.rings = [{ ...plainRing('r'), curveId: null }];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await expect.element(page.getByTestId('ring-thumb-empty-0')).toBeInTheDocument();
		expect(page.getByTestId('ring-thumb-0').query()).toBeNull();
	});

	it('shows the colour the ring is drawn with', async () => {
		composition.rings = [{ ...plainRing('r'), color: '#000000', colorOverride: '#ff0000' }];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await expect
			.element(page.getByTestId('ring-swatch-0'))
			.toHaveAttribute('data-color', '#ff0000');
	});

	it('duplicates from the actions menu', async () => {
		composition.rings = [plainRing('r')];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await page.getByRole('button', { name: 'Ring actions' }).click();
		await page.getByTestId('ring-duplicate-0').click();
		expect(composition.rings).toHaveLength(2);
	});

	it('selects the copy, which comes into view', async () => {
		composition.rings = [plainRing('r'), plainRing('b')];
		selectRing('r');
		const before = selection.openings;
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-menu-0').click();
		await page.getByTestId('ring-duplicate-0').click();
		expect(selection.selectedId).toBe(composition.rings[1].id);
		expect(selection.openings).toBe(before + 1);
	});

	it('shows the curve beside a ring without a name, and in the notice of its deletion', async () => {
		composition.rings = [
			{ ...plainRing('r'), curveId: 'builtin-1' },
			{ ...plainRing('b'), curveId: 'builtin-3' }
		];
		const { rerender } = await render(RingRow, { ring: composition.rings[0], index: 0 });
		const curve = page.getByTestId('ring-curve-name-0');
		await expect.element(page.getByRole('button', { name: 'Ring 1 Curve 2' })).toBeVisible();
		await expect.element(curve).toHaveTextContent('Curve 2');
		await page.getByTestId('ring-menu-0').click();
		await page.getByTestId('ring-delete-0').click();
		expect(toasts.items.at(-1)!.message).toBe('Ring 1 · Curve 2 deleted');

		await rerender({ ring: composition.rings[0], index: 0 });
		await expect.element(page.getByRole('button', { name: 'Ring 1 Curve 4' })).toBeVisible();
		await rerender({ ring: { ...composition.rings[0], name: 'Petali' }, index: 0 });
		await expect.element(page.getByRole('button', { name: /^Petali/ })).toBeVisible();
		await expect.element(curve).not.toBeInTheDocument();
	});

	it('selects the ring when it is pressed, and says that it is the current one', async () => {
		composition.rings = [plainRing('r')];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		const title = page.getByRole('button', { name: /^Ring 1/ });
		await expect.element(title).not.toHaveAttribute('aria-current');
		await title.click();
		expect(selection.selectedId).toBe('r');
		await expect.element(title).toHaveAttribute('aria-current', 'true');
	});

	it('hovering the row highlights the ring', async () => {
		composition.rings = [plainRing('r')];
		render(RingRow, { ring: composition.rings[0], index: 0 });
		const row = page.getByTestId('ring-row-0');
		await userEvent.hover(row);
		expect(selection.hoveredId).toBe('r');
		await userEvent.unhover(row);
		expect(selection.hoveredId).toBeNull();
	});

	it('a row that goes away while hovered leaves no hover behind', async () => {
		composition.rings = [plainRing('r')];
		const result = render(RingRow, { ring: composition.rings[0], index: 0 });
		await userEvent.hover(page.getByTestId('ring-row-0'));
		expect(selection.hoveredId).toBe('r');
		result.unmount();
		expect(selection.hoveredId).toBeNull();
	});

	it('deleting the chosen ring chooses the one that takes its place, or the whole mark', async () => {
		composition.rings = [plainRing('a'), plainRing('b')];
		selectRing('a');
		const { rerender } = await render(RingRow, { ring: composition.rings[0], index: 0 });
		const remove = async () => {
			await page.getByTestId('ring-menu-0').click();
			await page.getByTestId('ring-delete-0').click();
		};
		await remove();
		expect(selection.selectedId).toBe('b');
		await rerender({ ring: composition.rings[0], index: 0 });
		await remove();
		expect(composition.rings).toEqual([]);
		expect(selection.selectedId).toBeNull();
	});

	it('deleting another ring leaves the chosen one', async () => {
		composition.rings = [plainRing('a'), plainRing('b'), plainRing('c')];
		selectRing('c');
		render(RingRow, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-menu-0').click();
		await page.getByTestId('ring-delete-0').click();
		expect(selection.selectedId).toBe('c');
	});

	it('comes into view when its ring is opened from elsewhere, also again', async () => {
		composition.rings = [plainRing('r')];
		let shown = 0;
		const original = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = () => void shown++;
		try {
			render(RingRow, { ring: composition.rings[0], index: 0 });
			openRingFromCanvas('r');
			await expect.poll(() => shown).toBe(1);
			openRingFromCanvas('r');
			await expect.poll(() => shown).toBe(2);
		} finally {
			Element.prototype.scrollIntoView = original;
		}
	});
});
