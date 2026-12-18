import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import RingEditor from './RingEditor.svelte';
import type { Path, Ring } from '$lib/types';
import { composition, setRingExpanded } from '$lib/state/composition';
import { animationState, setLayerEnabled, stopAnimation, togglePlay } from '$lib/state/animation';
import { keyframes } from '$lib/state/keyframes.svelte';
import { toasts } from '$lib/state/toasts.svelte';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { editRingCurve, findCurve, setRingCurve } from '$lib/state/curve-links';
import { pathLibrary } from '$lib/state/path-library';

const PATH: Path = { cmds: ['M', 'L', 'Z'], crds: [0, 0, 10, 0] };
const ARRIVAL: Path = { cmds: ['M', 'L', 'Z'], crds: [0, 0, 10, 5] };

function morphRing(): Ring {
	return {
		id: 'test-ring',
		color: '#000',
		curveId: 'start',
		arrivalCurveId: 'arrival',
		morphT: 0.5,
		ringHeight: 0.25
	};
}

describe('RingEditor', () => {
	beforeEach(() => {
		switchLocale('en');
		// Morph controls are only visible while no audio layer overrides the petal.
		setLayerEnabled('audioBars', false);
		setLayerEnabled('audioZones', false);
		setRingExpanded(0, true);
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'start', name: 'Forma', createdAt: 1, path: PATH },
			{ id: 'arrival', name: 'Forma · arrival', createdAt: 1, path: ARRIVAL }
		]);
	});

	it('loading a curve from the library links the ring to it', async () => {
		composition.rings = [{ ...morphRing(), arrivalCurveId: null, morphT: 0 }];
		const count = pathLibrary.entries.length;
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		await page.getByTestId('ring-load-from-library-0').click();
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
		await page.getByTestId('ring-load-from-library-0').click();
		await page.getByTestId('library-picker-entry-builtin-10').click();
		await page.getByTestId('library-picker-confirm').click();
		expect(composition.rings[0]).toMatchObject({ curveId: 'builtin-10', arrivalCurveId: null });
		const notice = toasts.items.at(-1)!;
		expect(notice.message).toMatch(/^Arrival shape removed.*\(Ring 1\)$/);
		notice.action!.run();
		expect(composition.rings[0]).toMatchObject({ curveId: 'start', arrivalCurveId: 'arrival' });
	});

	it('an imported SVG becomes a curve named after the file, and the old one stays', async () => {
		composition.rings = [{ ...morphRing(), arrivalCurveId: null, morphT: 0 }];
		render(RingEditor, { ring: composition.rings[0], index: 0 });
		const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 C1 1 2 2 3 3"/></svg>';
		await userEvent.upload(
			page.getByLabelText('Import SVG'),
			new File([svg], 'petalo.v2.svg', { type: 'image/svg+xml' })
		);
		await expect.poll(() => findCurve(composition.rings[0].curveId)?.name).toBe('petalo.v2');
		expect(findCurve(composition.rings[0].curveId)!.path.cmds).toEqual(['M', 'C']);
		expect(findCurve('start')!.path).toEqual(PATH);
	});

	it('shows only the primary path editor, no morph controls', async () => {
		render(RingEditor, { ring: morphRing(), index: 0 });
		// Morph controls are gone from the editor.
		expect(page.getByRole('button', { name: 'Create morph shape' }).query()).toBeNull();
		expect(page.getByRole('button', { name: 'Remove morph shape' }).query()).toBeNull();
		expect(page.getByRole('button', { name: 'Secondary' }).query()).toBeNull();
		// The primary drawing + sizing controls stay. The CurveEditor editor is identified
		// by its grid-density slider (the old "Path editor" badge was replaced by it).
		await expect.element(page.getByTestId('grid-density-slider')).toBeInTheDocument();
		// Copies is global (SettingsSection) with an optional per-ring override shown
		// here — available on every ring, including the innermost (index 0).
		await expect.element(page.getByTestId('ring-copies-override-toggle-0')).toBeInTheDocument();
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
		await expect.element(page.getByRole('button', { name: /Corona/ })).toBeInTheDocument();

		await userEvent.fill(nameInput, '   ');
		await result.rerender({ ring: composition.rings[0], index: 0 });
		await expect.element(page.getByRole('button', { name: /Ring 1/ })).toBeInTheDocument();
	});

	it('hides the increment override block on the innermost ring (index 0)', async () => {
		render(RingEditor, { ring: morphRing(), index: 0 });
		expect(page.getByTestId('ring-increment-override-toggle-0').query()).toBeNull();
	});

	it('shows the increment override block on other rings, revealing the input seeded to the global value', async () => {
		composition.rings = [morphRing(), morphRing()];
		setRingExpanded(1, true);
		const result = render(RingEditor, { ring: composition.rings[1], index: 1 });

		const toggle = page.getByTestId('ring-increment-override-toggle-1');
		await expect.element(toggle).toBeInTheDocument();
		expect(page.getByTestId('ring-increment-override-input-1').query()).toBeNull();

		await userEvent.click(toggle);
		await result.rerender({ ring: composition.rings[1], index: 1 });

		const input = page.getByTestId('ring-increment-override-input-1');
		await expect.element(input).toBeInTheDocument();
		await expect.element(input).toHaveValue(composition.ringIncrement);
	});

	it('deleting a ring shows a notice whose Undo brings back the ring and its tracks', async () => {
		composition.rings = [morphRing()];
		const track = 'ring.test-ring.morphT';
		keyframes.ensureTrack(track);
		keyframes.addKeyframe(track, { time: 0, value: 0 });
		// Close the setup as its own step, so the deletion is a step of its own.
		flushSync();
		history.commit();
		render(RingEditor, { ring: composition.rings[0], index: 0 });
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
});

describe('RingEditor points editor, dragging again after the curve changed elsewhere', () => {
	// All 200 × 100, so the editor draws them at the same scale: the first point sits at
	// (16, 232) in each, the top of the triangle at (160, 88).
	const TRIANGLE: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 100, 0, 200, 100] };
	const LEANING: Path = { cmds: ['M', 'L', 'L'], crds: [0, 100, 60, 0, 200, 100] };
	const TRAPEZE: Path = { cmds: ['M', 'L', 'L', 'L'], crds: [0, 100, 60, 0, 140, 0, 200, 100] };
	const still = (id: string): Ring => ({
		...morphRing(),
		id,
		curveId: 'a',
		arrivalCurveId: null,
		morphT: 0
	});

	beforeEach(() => {
		switchLocale('en');
		setRingExpanded(0, true);
		setRingExpanded(1, true);
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'a', name: 'A', createdAt: 1, path: TRIANGLE },
			{ id: 'b', name: 'B', createdAt: 1, path: TRAPEZE }
		]);
		composition.rings = [still('one'), still('two')];
	});

	/** The points as the editor draws them, which is how it reports them. */
	const drawn = (crds: number[]) =>
		crds.map((c, i) => expect.closeTo((i % 2 ? 88 : 16) + c * 1.44, 3));

	type Point = { x: number; y: number };
	async function drag(container: HTMLElement, from: Point, to: Point) {
		const canvas = page.elementLocator(container.querySelector('canvas')!);
		await userEvent.dragAndDrop(canvas, canvas, { sourcePosition: from, targetPosition: to });
	}
	const dragTop = (c: HTMLElement) => drag(c, { x: 160, y: 88 }, { x: 200, y: 120 });
	const dragFirstPoint = (c: HTMLElement) => drag(c, { x: 16, y: 232 }, { x: 60, y: 200 });

	it('edits the curve the ring was linked to meanwhile, keeping its other points', async () => {
		const { container, rerender } = render(RingEditor, { ring: composition.rings[0], index: 0 });
		await dragTop(container);
		const dragged = $state.snapshot(findCurve('a')!.path);
		expect(dragged).not.toEqual(TRIANGLE);

		setRingCurve(0, 'shape', 'b');
		await rerender({ ring: composition.rings[0], index: 0 });
		await dragFirstPoint(container);
		const { cmds, crds } = $state.snapshot(findCurve('b')!.path);
		expect(cmds).toEqual(TRAPEZE.cmds);
		expect(crds.slice(2)).toEqual(drawn(TRAPEZE.crds).slice(2));
		expect(crds.slice(0, 2)).not.toEqual(drawn(TRAPEZE.crds).slice(0, 2));
		expect(findCurve('a')!.path).toEqual(dragged);
	});

	it('keeps the edit another ring made to the curve they share', async () => {
		const { container } = render(RingEditor, { ring: composition.rings[0], index: 0 });
		await dragTop(container);
		expect(findCurve('a')!.path).not.toEqual(TRIANGLE);

		editRingCurve(1, 'shape', LEANING);
		await dragFirstPoint(container);
		const { crds } = $state.snapshot(findCurve('a')!.path);
		expect(crds.slice(2)).toEqual(drawn(LEANING.crds).slice(2));
		expect(crds.slice(0, 2)).not.toEqual(drawn(LEANING.crds).slice(0, 2));
	});
});
