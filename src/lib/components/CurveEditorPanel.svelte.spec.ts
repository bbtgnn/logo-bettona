import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Path } from '$lib/types';
import CurveEditorPanel from './CurveEditorPanel.svelte';
import { composition } from '$lib/state/composition';
import { findCurve } from '$lib/state/curve-links';
import { curve, project, ring } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';
import { pathLibrary } from '$lib/state/path-library';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import { m } from '$lib/paraglide/messages';

// 200 × 100: the panel's 360 px editor draws it at scale (360 - 32) / 200, centred, so
// the top of the triangle sits at (180, 98).
const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
const OTHER_TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 50, 20, 200, 100] };

const panel = () => page.getByTestId('curve-editor-panel');

async function dragTop() {
	const canvas = page.elementLocator(
		panel().element().querySelector('canvas') as HTMLCanvasElement
	);
	await userEvent.dragAndDrop(canvas, canvas, {
		sourcePosition: { x: 180, y: 98 },
		targetPosition: { x: 220, y: 130 }
	});
}

function open(ringId = 'one', onclose = vi.fn()) {
	render(CurveEditorPanel, { ringId, onclose });
	return onclose;
}

describe('CurveEditorPanel', () => {
	beforeEach(() => {
		switchLocale('en');
	});
	afterEach(() => {
		for (const { id } of toasts.items) dismissToast(id);
	});

	it('titles the panel with the curve and the ring', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toHaveTextContent('Edit “A”');
		await expect.element(panel()).toHaveTextContent('Ring 1');
	});

	it('says when other rings share the curve', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toHaveTextContent('Also used by Ring 2: edits apply there too');
	});

	it('says that a base curve is copied at the first edit', async () => {
		project([ring('one', 'builtin-0')]);
		open();
		await expect.element(panel()).toHaveTextContent(m.curve_panel_base());
	});

	it('a drag reshapes the curve the ring uses, and every ring that uses it', async () => {
		project([ring('one', 'a'), ring('two', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await dragTop();
		expect(findCurve('a')!.path).not.toEqual(TRIANGLE);
		expect(composition.rings.map((r) => r.curveId)).toEqual(['a', 'a']);
	});

	it('a drag on a base curve moves the ring to a copy, and the title follows', async () => {
		project([ring('one', 'builtin-0')]);
		// A base curve with the triangle's shape, so the drag hits its top point.
		pathLibrary.entries = pathLibrary.entries.map((e) =>
			e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
		);
		open();
		await dragTop();
		expect(composition.rings[0].curveId).not.toBe('builtin-0');
		expect(findCurve('builtin-0')!.path).toEqual(TRIANGLE);
		await expect.element(panel()).toHaveTextContent('Edit “Curve 1 (copy)”');
	});

	it('grid switches work on a base curve, and its copy keeps them', async () => {
		project([ring('one', 'builtin-0')]);
		pathLibrary.entries = pathLibrary.entries.map((e) =>
			e.id === 'builtin-0' ? { ...e, path: TRIANGLE } : e
		);
		open();
		const snap = page.getByTestId('grid-snap-toggle');
		await snap.click();
		await expect.element(snap).toHaveAttribute('aria-checked', 'true');
		await dragTop();
		const copy = findCurve(composition.rings[0].curveId)!;
		expect(copy.builtin).toBeFalsy();
		expect(copy.gridOptions).toMatchObject({ snap: true });
		await expect.element(snap).toHaveAttribute('aria-checked', 'true');
	});

	it('a drag keeps the morph of a ring that shares the curve', async () => {
		project(
			[ring('one', 'a'), ring('two', 'a', 'c')],
			[curve('a', 'A', TRIANGLE), curve('c', 'C', OTHER_TRIANGLE)]
		);
		open();
		await dragTop();
		expect(composition.rings[1].arrivalCurveId).toBe('c');
		expect(toasts.items).toEqual([]);
	});

	it('closes with Done and with Escape', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		const onclose = open();
		await page.getByTestId('curve-editor-panel-done').click();
		expect(onclose).toHaveBeenCalledTimes(1);
		await userEvent.keyboard('{Escape}');
		expect(onclose).toHaveBeenCalledTimes(2);
	});

	it('goes away with its ring', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toBeInTheDocument();
		composition.rings = [];
		await expect.element(panel()).not.toBeInTheDocument();
	});

	it('follows its ring when an earlier ring goes away', async () => {
		project(
			[ring('zero', 'b'), ring('one', 'a')],
			[curve('a', 'A', TRIANGLE), curve('b', 'B', TRIANGLE)]
		);
		open('one');
		await expect.element(panel()).toHaveTextContent('Ring 2');
		composition.rings = composition.rings.slice(1);
		await expect.element(panel()).toHaveTextContent('Edit “A”');
		await expect.element(panel()).toHaveTextContent('Ring 1');
	});

	it('takes the focus when it opens, named by its title', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		open();
		await expect.element(panel()).toBeInTheDocument();
		expect(panel().element().contains(document.activeElement)).toBe(true);
		await expect.element(page.getByRole('complementary', { name: 'Edit “A”' })).toBeInTheDocument();
	});

	it('gives the focus back to the button that opened it', async () => {
		project([ring('one', 'a')], [curve('a', 'A', TRIANGLE)]);
		const opener = document.createElement('button');
		opener.textContent = 'Edit';
		document.body.append(opener);
		opener.focus();
		open();
		await page.getByTestId('curve-editor-panel-done').click();
		expect(document.activeElement).toBe(opener);
		opener.remove();
	});
});
