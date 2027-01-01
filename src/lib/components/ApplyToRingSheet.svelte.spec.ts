import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { DrawableComposition } from '$lib/types';
import { switchLocale } from '$lib/state/locale.svelte';
import { composition } from '$lib/state/composition';
import { findCurve } from '$lib/state/curve-links';
import { PETAL, THREE_POINTS, WIDE, curve, project, ring } from '$lib/state/fixtures/curve-project';
import { m } from '$lib/paraglide/messages';

// The result preview draws through the render pipeline: record what it is asked to draw.
const drawn = vi.hoisted(() => [] as DrawableComposition[]);
vi.mock('$lib/geometry/render-pipeline', () => ({
	createRenderPipeline: () => ({
		render: (input: { composition: DrawableComposition }) => {
			drawn.push(input.composition);
			return {
				renderedCount: 0,
				skippedCount: 0,
				warnings: [],
				renderDurationMs: 0,
				boundSide: 0,
				ringItems: []
			};
		},
		dispose: () => {}
	})
}));

import ApplyToRingSheet from './ApplyToRingSheet.svelte';

const library = () => [
	curve('u1', 'Petali', PETAL),
	curve('u2', 'Larga', WIDE),
	curve('u3', 'Tre punti', THREE_POINTS)
];

/** Opens the panel for curve `curveId` on the rings of the project. */
function open(curveId: string, onapply = vi.fn()) {
	return render(ApplyToRingSheet, {
		props: { open: true, entry: findCurve(curveId)!, rings: composition.rings, onapply }
	});
}

const radio = (testId: string) =>
	page.getByTestId(testId).element().querySelector('input') as HTMLInputElement;

describe('ApplyToRingSheet', () => {
	beforeEach(() => {
		switchLocale('en');
		drawn.length = 0;
		project([ring('a', 'u1'), ring('b', 'u1', 'u2')], library());
	});

	it('names the curve in the title', async () => {
		open('u2');
		await expect.element(page.getByText('Apply “Larga”')).toBeInTheDocument();
		await expect.element(page.getByText('Where do you use it?')).toBeInTheDocument();
	});

	it('offers a new ring first, and chooses it', async () => {
		open('u2');
		const targets = page.getByRole('radio');
		await expect.element(targets.nth(0)).toBeChecked();
		expect(radio('apply-target-new').checked).toBe(true);
		await expect
			.element(page.getByTestId('apply-target-new'))
			.toHaveTextContent('becomes Ring 3 (outer)');
	});

	it('names rings by position and name', async () => {
		composition.rings = [{ ...composition.rings[0], name: 'Cuore' }, composition.rings[1]];
		open('u2');
		await expect
			.element(page.getByTestId('apply-target-existing-0'))
			.toHaveTextContent('Ring 1 “Cuore”');
		await expect.element(page.getByTestId('apply-target-existing-1')).toHaveTextContent('Ring 2');
	});

	it('shows the current shape and the new one for each ring', async () => {
		open('u2');
		await expect.element(page.getByTestId('apply-shape-now-0')).toBeInTheDocument();
		await expect.element(page.getByTestId('apply-shape-next-0')).toBeInTheDocument();
		await expect.element(page.getByTestId('apply-shape-now-1')).toBeInTheDocument();
	});

	it('warns when a ring would lose its arrival shape', async () => {
		open('u3');
		const warning = page.getByTestId('apply-morph-warning-1');
		await expect.element(warning).toHaveTextContent(/^loses its arrival shape$/);
		await expect.element(page.getByTestId('apply-morph-warning-0')).not.toBeInTheDocument();
	});

	it('says what the warning means once, under the list, and only when there is one', async () => {
		const { rerender } = await open('u3');
		const hint = page.getByText(m.apply_morph_warning_hint());
		await expect.element(hint).toBeVisible();
		expect(hint.elements()).toHaveLength(1);
		const choice = (testId: string) => page.getByTestId(testId).getByRole('radio');
		await expect
			.element(choice('apply-target-existing-1'))
			.toHaveAccessibleDescription(m.apply_morph_warning_hint());
		await expect.element(choice('apply-target-existing-0')).not.toHaveAccessibleDescription();
		await rerender({ entry: findCurve('u2')! });
		await expect.element(page.getByText('Apply “Larga”')).toBeInTheDocument();
		expect(hint.query()).toBeNull();
	});

	it('previews the result of the choice', async () => {
		open('u2');
		await expect.element(page.getByTestId('apply-result-preview')).toBeInTheDocument();
		await expect.poll(() => drawn.at(-1)?.rings.length).toBe(3);
		await userEvent.click(page.getByTestId('apply-target-existing-1'));
		await expect.poll(() => drawn.at(-1)?.rings.length).toBe(2);
		expect(drawn.at(-1)!.rings[1].templatePath).toEqual(WIDE);
	});

	it('confirm on an existing ring calls onapply with that index', async () => {
		const onapply = vi.fn();
		open('u2', onapply);
		await userEvent.click(page.getByTestId('apply-target-existing-1'));
		await userEvent.click(page.getByTestId('apply-confirm'));
		expect(onapply).toHaveBeenCalledWith({ kind: 'existing', index: 1 });
	});

	it('confirm on the new-ring target calls onapply with kind new', async () => {
		const onapply = vi.fn();
		open('u2', onapply);
		await userEvent.click(page.getByTestId('apply-confirm'));
		expect(onapply).toHaveBeenCalledWith({ kind: 'new' });
	});

	it('opens again on a new ring after applying', async () => {
		const onapply = vi.fn();
		const { rerender } = open('u2', onapply);
		const props = { entry: findCurve('u2')!, rings: composition.rings, onapply };
		await userEvent.click(page.getByTestId('apply-target-existing-0'));
		await userEvent.click(page.getByTestId('apply-confirm'));
		await rerender({ ...props, open: false });
		await rerender({ ...props, open: true });
		await expect.element(page.getByTestId('apply-target-new')).toBeInTheDocument();
		expect(radio('apply-target-new').checked).toBe(true);
	});

	it('does not apply when the selected ring index is out of range after rings shrink', async () => {
		const onapply = vi.fn();
		const { rerender } = open('u2', onapply);
		await userEvent.click(page.getByTestId('apply-target-existing-1'));
		await rerender({
			open: true,
			entry: findCurve('u2')!,
			rings: composition.rings.slice(0, 1),
			onapply
		});
		await userEvent.click(page.getByTestId('apply-confirm'));
		expect(onapply).not.toHaveBeenCalled();
	});
});
