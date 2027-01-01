import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import RingEditor from './RingEditor.svelte';
import type { Path, Ring } from '$lib/types';
import { composition, isRingExpanded, setRingExpanded, uiState } from '$lib/state/composition';
import { animationState, setLayerEnabled, stopAnimation, togglePlay } from '$lib/state/animation';
import { keyframes } from '$lib/state/keyframes.svelte';
import { toasts } from '$lib/state/toasts.svelte';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary } from '$lib/state/path-library';
import { closeStep } from '$lib/state/fixtures/curve-project';
import { hoverRing, openRingFromCanvas, selectRing, selection } from '$lib/state/selection.svelte';

const PATH: Path = { cmds: ['M', 'L', 'Z'], crds: [0, 0, 10, 0] };
const ARRIVAL: Path = { cmds: ['M', 'L', 'Z'], crds: [0, 0, 10, 5] };

/** A ring with no exceptions, on a base curve. */
function plainRing(id: string): Ring {
	return { id, color: '#000', curveId: 'builtin-0', arrivalCurveId: null, morphT: 0 };
}

function morphRing(): Ring {
	return {
		id: 'test-ring',
		color: '#000',
		curveId: 'start',
		arrivalCurveId: 'arrival',
		morphT: 0.5,
		ringHeightOverride: 0.25
	};
}

describe('RingEditor', () => {
	beforeEach(() => {
		switchLocale('en');
		// Morph controls are only visible while no audio layer overrides the petal.
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		// The first ring of every test starts open.
		uiState.expandedRings = { a: true, r: true, 'test-ring': true };
		selectRing(null);
		hoverRing(null);
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'start', name: 'Forma', createdAt: 1, path: PATH },
			{ id: 'arrival', name: 'Forma · arrival', createdAt: 1, path: ARRIVAL }
		]);
	});

	it('changes the shape from the library, which marks the curve in use', async () => {
		composition.rings = [{ ...morphRing(), arrivalCurveId: null, morphT: 0 }];
		const count = pathLibrary.entries.length;
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-shape-change-0').click();
		await expect
			.element(page.getByTestId('library-picker-entry-start').getByRole('radio'))
			.toBeChecked();
		await page.getByTestId('library-picker-entry-builtin-2').click();
		await page.getByTestId('library-picker-confirm').click();
		expect(composition.rings[0].curveId).toBe('builtin-2');
		expect(pathLibrary.entries).toHaveLength(count);
	});

	it('shows which rings share the curve, and detaching gives this one its own', async () => {
		const still = { arrivalCurveId: null, morphT: 0 };
		composition.rings = [
			{ ...morphRing(), ...still },
			{ ...morphRing(), ...still, id: 'other', name: 'Corona' }
		];
		const { rerender } = render(RingEditor, { ring: composition.rings[0], index: 0 });
		const info = page.getByTestId('ring-curve-info-0');
		await expect.element(info).toHaveTextContent(/Forma · also used by Corona/);
		await page.getByTestId('ring-detach-0').click();
		expect(composition.rings[1].curveId).toBe('start');
		await rerender({ ring: composition.rings[0], index: 0 });
		await expect.element(info).toHaveTextContent('Forma (copy)');
		await expect.element(page.getByTestId('ring-detach-0')).toBeDisabled();
	});

	it('loading a curve with other points tells that the arrival shape is gone', async () => {
		composition.rings = [morphRing()];
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-shape-change-0').click();
		await page.getByTestId('library-picker-entry-builtin-10').click();
		await page.getByTestId('library-picker-confirm').click();
		expect(composition.rings[0]).toMatchObject({ curveId: 'builtin-10', arrivalCurveId: null });
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toMatch(
			/^Ring 1 now uses “Curve 11”\. Arrival shape removed.*\(Ring 1\)$/
		);
		notice.action!.run();
		expect(composition.rings[0]).toMatchObject({ curveId: 'start', arrivalCurveId: 'arrival' });
	});

	it('asks the page to edit the shape', async () => {
		composition.rings = [morphRing()];
		const onedit = vi.fn();
		render(RingEditor, { ring: composition.rings[0], index: 0, onedit });
		await page.getByTestId('ring-shape-edit-0').click();
		expect(onedit).toHaveBeenCalledWith('test-ring');
	});

	it('a ring without a shape offers only Change', async () => {
		composition.rings = [{ ...morphRing(), curveId: null, arrivalCurveId: null }];
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		await expect.element(page.getByText('No shape')).toBeInTheDocument();
		await expect.element(page.getByTestId('ring-shape-change-0')).toBeInTheDocument();
		expect(page.getByTestId('ring-shape-edit-0').query()).toBeNull();
	});

	it('has no points editor, library button or SVG import in the card', async () => {
		render(RingEditor, { ring: morphRing(), index: 0 });
		// Morph controls are gone from the editor.
		expect(page.getByRole('button', { name: 'Create morph shape' }).query()).toBeNull();
		expect(page.getByRole('button', { name: 'Remove morph shape' }).query()).toBeNull();
		// The shape is edited in the panel; importing happens in Paths.
		expect(page.getByTestId('curve-editor').query()).toBeNull();
		expect(page.getByTestId('ring-load-from-library-0').query()).toBeNull();
		expect(page.getByLabelText('Import SVG').query()).toBeNull();
		// Copies follow the mark, with an exception possible on every ring (innermost too).
		await expect.element(page.getByTestId('ring-copies-0-state')).toBeInTheDocument();
	});

	it('reflects a custom ring name in the header, falling back to the positional label when cleared', async () => {
		// The header reads the `ring` prop, which in the real app is refreshed by the
		// `#each composition.rings as ring, i (ring.id)` block in +page.svelte whenever
		// composition.rings changes. Emulate that here with an explicit rerender.
		composition.rings = [morphRing()];
		const result = render(RingEditor, { ring: composition.rings[0], index: 0 });

		const nameInput = page.getByTestId('ring-name-0');
		await expect.element(nameInput).toBeInTheDocument();

		await userEvent.fill(nameInput, 'Corona');
		await result.rerender({ ring: composition.rings[0], index: 0 });
		await expect.element(page.getByRole('button', { name: /^Corona/ })).toBeInTheDocument();

		await userEvent.fill(nameInput, '   ');
		await result.rerender({ ring: composition.rings[0], index: 0 });
		await expect.element(page.getByRole('button', { name: /^Ring 1/ })).toBeInTheDocument();
	});

	it('the innermost ring has no spacing', async () => {
		composition.rings = [plainRing('a'), plainRing('b')];
		setRingExpanded('b', true);
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		render(RingEditor, { ring: composition.rings[1], index: 1 });
		expect(page.getByTestId('ring-spacing-0-state').query()).toBeNull();
		await expect.element(page.getByTestId('ring-spacing-1-state')).toBeInTheDocument();
	});

	it('height, copies and spacing inherit from the mark until changed', async () => {
		composition.rings = [plainRing('a'), plainRing('b')];
		setRingExpanded('b', true);
		render(RingEditor, { ring: composition.rings[1], index: 1 });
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
		const { rerender } = render(RingEditor, { ring: composition.rings[0], index: 0 });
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

	it('deleting a ring shows a notice whose Undo brings back the ring and its tracks', async () => {
		composition.rings = [morphRing()];
		const track = 'ring.test-ring.morphT';
		keyframes.addKeyframe(track, { time: 0, value: 0 });
		// Close the setup as its own step, so the deletion is a step of its own.
		flushSync();
		history.commit();
		render(RingEditor, { ring: composition.rings[0], index: 0 });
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
		render(RingEditor, { ring: composition.rings[0], index: 0 });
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

	it('the colour follows the scheme until chosen, and reset brings it back', async () => {
		composition.rings = [{ ...plainRing('a'), color: '#000000' }];
		render(RingEditor, { ring: composition.rings[0], index: 0 });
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
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-color-0-reset').click();
		expect(composition.rings[0].colorOverride).toBeNull();
	});

	describe('row', () => {
		it('shows the exception count only when the ring has exceptions', async () => {
			composition.rings = [{ ...plainRing('r'), copiesOverride: 6, colorOverride: '#ff0000' }];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			const badge = page.getByTestId('ring-exceptions-0');
			await expect.element(badge).toHaveTextContent('*2');
			await expect.element(badge).toHaveAccessibleName('Exceptions: 2');
		});

		it('hides the exception count on a plain ring', async () => {
			composition.rings = [plainRing('r')];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await expect.element(page.getByTestId('ring-row-0')).toBeInTheDocument();
			expect(page.getByTestId('ring-exceptions-0').query()).toBeNull();
		});

		it('shows the thumbnail of the ring curve', async () => {
			composition.rings = [plainRing('r')];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await expect.element(page.getByTestId('ring-thumb-0')).toBeInTheDocument();
			expect(page.getByTestId('ring-thumb-empty-0').query()).toBeNull();
		});

		it('shows an empty thumbnail when the ring has no curve', async () => {
			composition.rings = [{ ...plainRing('r'), curveId: null }];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await expect.element(page.getByTestId('ring-thumb-empty-0')).toBeInTheDocument();
			expect(page.getByTestId('ring-thumb-0').query()).toBeNull();
		});

		it('shows the colour the ring is drawn with', async () => {
			composition.rings = [{ ...plainRing('r'), color: '#000000', colorOverride: '#ff0000' }];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await expect
				.element(page.getByTestId('ring-swatch-0'))
				.toHaveAttribute('data-color', '#ff0000');
		});

		it('duplicates from the actions menu', async () => {
			composition.rings = [plainRing('r')];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await page.getByRole('button', { name: 'Ring actions' }).click();
			await page.getByTestId('ring-duplicate-0').click();
			expect(composition.rings).toHaveLength(2);
		});

		it('selects and opens the copy, and leaves the original as it was', async () => {
			composition.rings = [plainRing('r'), plainRing('b')];
			setRingExpanded('r', false);
			selectRing('r');
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await page.getByTestId('ring-menu-0').click();
			await page.getByTestId('ring-duplicate-0').click();
			const copy = composition.rings[1].id;
			expect(selection.selectedId).toBe(copy);
			expect(composition.rings.map((r) => isRingExpanded(r.id))).toEqual([false, true, false]);
		});

		it('shows the curve beside a ring without a name, and in the notice of its deletion', async () => {
			composition.rings = [
				{ ...plainRing('r'), curveId: 'builtin-1' },
				{ ...plainRing('b'), curveId: 'builtin-3' }
			];
			const { rerender } = await render(RingEditor, { ring: composition.rings[0], index: 0 });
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

		it('selects the ring when its row is clicked', async () => {
			composition.rings = [plainRing('r')];
			setRingExpanded('r', false);
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			await page.getByRole('button', { name: /^Ring 1/ }).click();
			expect(selection.selectedId).toBe('r');
			await expect.element(page.getByTestId('ring-row-0')).toHaveAttribute('aria-current', 'true');
		});

		it('hovering the row highlights the ring', async () => {
			composition.rings = [plainRing('r')];
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			const row = page.getByTestId('ring-row-0');
			await userEvent.hover(row);
			expect(selection.hoveredId).toBe('r');
			await userEvent.unhover(row);
			expect(selection.hoveredId).toBeNull();
		});

		it('brings a card opened from the canvas into view once it has its full height', async () => {
			composition.rings = [plainRing('r')];
			setRingExpanded('r', false);
			const heights: number[] = [];
			const original = Element.prototype.scrollIntoView;
			Element.prototype.scrollIntoView = function (this: Element) {
				heights.push(this.getBoundingClientRect().height);
			};
			try {
				render(RingEditor, { ring: composition.rings[0], index: 0 });
				openRingFromCanvas('r');
				await expect.element(page.getByTestId('ring-name-0')).toBeVisible();
				await expect.poll(() => heights.length).toBeGreaterThan(0);
				const full = page.getByTestId('ring-row-0').element().getBoundingClientRect().height;
				expect(heights.at(-1)).toBe(full);
			} finally {
				Element.prototype.scrollIntoView = original;
			}
		});

		it('closing the selected ring card deselects it', async () => {
			composition.rings = [plainRing('r')];
			setRingExpanded('r', false);
			render(RingEditor, { ring: composition.rings[0], index: 0 });
			const trigger = page.getByRole('button', { name: /^Ring 1/ });
			await trigger.click();
			expect(selection.selectedId).toBe('r');
			await trigger.click();
			expect(selection.selectedId).toBeNull();
		});

		it('a row that goes away while hovered leaves no hover behind', async () => {
			composition.rings = [plainRing('r')];
			const result = render(RingEditor, { ring: composition.rings[0], index: 0 });
			await userEvent.hover(page.getByTestId('ring-row-0'));
			expect(selection.hoveredId).toBe('r');
			result.unmount();
			expect(selection.hoveredId).toBeNull();
		});
	});
});
