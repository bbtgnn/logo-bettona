import { flushSync } from 'svelte';
import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import KeyframeGraphEditor from './KeyframeGraphEditor.svelte';
import { keyframes, KALEIDO_GLOBAL_ROTATION as ROT } from '$lib/state/keyframes.svelte';
import { KALEIDO_PARAM_BY_ID } from '$lib/state/kaleidoscope-params';
import { animationState } from '$lib/state/animation';
import { switchLocale } from '$lib/state/locale.svelte';
import type { Interp } from '$lib/animation/keyframes';

const SECTORS = 'kaleidoscope.sectors';
const rotation = KALEIDO_PARAM_BY_ID[ROT];
const sectors = KALEIDO_PARAM_BY_ID[SECTORS];

/** Adds a keyframe and returns its id. */
const add = (time: number, value: number, interp: Interp = 'linear', paramId = ROT) =>
	keyframes.addKeyframe(paramId, { time, value, interp });
const stored = (id: string, paramId = ROT) =>
	keyframes.tracks[paramId].keyframes.find((k) => k.id === id)!;

type Place = [x: number, y: number];
const element = (testid: string) => page.getByTestId(testid).element();
function centre(testid: string): Place {
	const { left, right, top, bottom } = element(testid).getBoundingClientRect();
	return [(left + right) / 2, (top + bottom) / 2];
}
/** Drags something of the graph by its centre, and returns where it is let go. */
function drag(testid: string, dx: number, dy: number): Place {
	const [x, y] = centre(testid);
	const send = (type: string, clientX: number, clientY: number) =>
		element(testid).dispatchEvent(
			new PointerEvent(type, { bubbles: true, pointerId: 1, clientX, clientY })
		);
	send('pointerdown', x, y);
	send('pointermove', x + dx, y + dy);
	send('pointerup', x + dx, y + dy);
	flushSync(); // as between two presses in the app: the next one is where the point is drawn
	return [x + dx, y + dy];
}
async function expectAt(testid: string, [x, y]: Place) {
	await expect.poll(() => Math.abs(centre(testid)[0] - x)).toBeLessThanOrEqual(1);
	await expect.poll(() => Math.abs(centre(testid)[1] - y)).toBeLessThanOrEqual(1);
}

describe('KeyframeGraphEditor', () => {
	// As wide as in the app on a large screen: not the proportions of the drawing.
	beforeEach(() => {
		document.body.style.width = '968px';
		for (const id of Object.keys(keyframes.tracks)) delete keyframes.tracks[id];
	});
	afterEach(() => {
		document.body.style.width = '';
	});

	it('shows an empty-state hint (and no curve) when the track has no keyframes', async () => {
		render(KeyframeGraphEditor, { param: rotation });
		await expect.element(page.getByTestId('graph-empty')).toBeInTheDocument();
		expect(page.getByTestId('graph-curve').query()).toBeNull();
	});

	it('always shows a help caption explaining what the graph does', async () => {
		render(KeyframeGraphEditor, { param: rotation });
		await expect.element(page.getByTestId('graph-help')).toBeInTheDocument();
	});

	it('speaks the chosen language, and calls the other view by its name', async () => {
		const empty = page.getByTestId('graph-empty');
		const help = page.getByTestId('graph-help');
		try {
			switchLocale('en');
			const { unmount } = await render(KeyframeGraphEditor, { param: rotation });
			await expect.element(empty).toHaveTextContent('Add one in Tracks');
			await expect.element(help).toHaveTextContent('Drag the points');
			await unmount();
			switchLocale('it');
			render(KeyframeGraphEditor, { param: rotation });
			await expect.element(empty).toHaveTextContent('Aggiungine uno da Tracce');
			await expect.element(help).toHaveTextContent('Trascina i punti');
		} finally {
			switchLocale('en');
		}
	});

	it('draws the curve and a point per keyframe', async () => {
		const id = add(0, 0);
		add(1, 360);
		render(KeyframeGraphEditor, { param: rotation });
		await expect.element(page.getByTestId('graph-curve')).toBeInTheDocument();
		await expect.element(page.getByTestId(`graph-pt-${id}`)).toBeInTheDocument();
	});

	it('says the highest and the lowest value', async () => {
		add(0, 0);
		const { rerender } = await render(KeyframeGraphEditor, { param: rotation });
		const labels = () => ['graph-max', 'graph-min'].map((id) => element(id).textContent!.trim());
		expect(labels()).toEqual(['360', '0']);
		await rerender({ param: { ...rotation, max: 0.95 } });
		expect(labels()).toEqual(['0.95', '0']);
	});

	it('a point lands where it is released', async () => {
		add(0, 0);
		const id = add(1, 360);
		render(KeyframeGraphEditor, { param: rotation });
		await expectAt(`graph-pt-${id}`, drag(`graph-pt-${id}`, -200, 40));
		expect(stored(id).time).toBeCloseTo((968 - 200) / 968, 1);
	});

	it('a press that slips a little, off the centre, chooses and moves nothing', () => {
		const id = add(0.5, 180, 'bezier');
		add(1, 360);
		const onselect = vi.fn();
		render(KeyframeGraphEditor, { param: rotation, onselect });
		const before = $state.snapshot(stored(id));
		for (const testid of [`graph-pt-${id}`, `graph-handle-${id}`]) {
			const [x, y] = centre(testid);
			const send = (type: string, clientX: number, clientY: number) =>
				element(testid).dispatchEvent(
					new PointerEvent(type, { bubbles: true, pointerId: 1, clientX, clientY })
				);
			send('pointerdown', x + 3, y + 3);
			send('pointermove', x + 4, y + 4);
			send('pointerup', x + 4, y + 4);
		}
		expect(onselect).toHaveBeenCalledTimes(2);
		expect(stored(id)).toEqual(before);
	});

	it('a point taken off its centre moves as much as the pointer', async () => {
		const id = add(0.5, 180);
		render(KeyframeGraphEditor, { param: rotation });
		const testid = `graph-pt-${id}`;
		const [x, y] = centre(testid);
		const send = (type: string, clientX: number, clientY: number) =>
			element(testid).dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 1, clientX, clientY })
			);
		send('pointerdown', x + 3, y - 3);
		send('pointermove', x + 103, y - 33);
		send('pointerup', x + 103, y - 33);
		await expectAt(testid, [x + 100, y - 30]);
	});

	describe('a press near a point', () => {
		/** Presses the drawing at a place of the page, and moves from there. */
		function press([x, y]: Place, pointerType: string, dx = 0, dy = 0) {
			const send = (type: string, clientX: number, clientY: number) =>
				element(`graph-${ROT}`).dispatchEvent(
					new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType, clientX, clientY })
				);
			send('pointerdown', x, y);
			if (dx || dy) send('pointermove', x + dx, y + dy);
			send('pointerup', x + dx, y + dy);
		}

		it('takes the nearest one, from further away with a finger', () => {
			const a = add(0.5, 180);
			const b = add(0.5 + 20 / 968, 180);
			const onselect = vi.fn();
			render(KeyframeGraphEditor, { param: rotation, onselect });
			const [ax, y] = centre(`graph-pt-${a}`);
			const [bx] = centre(`graph-pt-${b}`);
			const chosenAt = (x: number, pointerType: string) => {
				onselect.mockClear();
				press([x, y], pointerType);
				return onselect.mock.lastCall?.[0];
			};
			expect(chosenAt(ax - 20, 'touch')).toBe(a);
			expect(chosenAt(ax + 8, 'touch')).toBe(a);
			expect(chosenAt(bx - 8, 'touch')).toBe(b);
			expect(chosenAt(bx + 20, 'touch')).toBe(b);
			expect(chosenAt(ax - 11, 'mouse')).toBe(a);
			expect(chosenAt(ax - 14, 'mouse')).toBeUndefined();
			expect(chosenAt(bx + 24, 'touch')).toBeUndefined();
		});

		it('moves it as much as the pointer, and on empty ground moves nothing', async () => {
			const id = add(0.5, 180);
			render(KeyframeGraphEditor, { param: rotation });
			const [x, y] = centre(`graph-pt-${id}`);
			press([x + 60, y], 'touch', 50, 20);
			expect(stored(id)).toMatchObject({ time: 0.5, value: 180 });
			press([x + 18, y], 'touch', 100, -30);
			await expectAt(`graph-pt-${id}`, [x + 100, y - 30]);
		});
	});

	it('a point dragged to an edge takes the limit of the param', () => {
		const id = add(0.2, 90);
		render(KeyframeGraphEditor, { param: rotation });
		drag(`graph-pt-${id}`, 50, -400);
		expect(stored(id).value).toBe(360);
		drag(`graph-pt-${id}`, 0, 400);
		expect(stored(id).value).toBe(0);
	});

	it('a Bézier handle lands where it is released, also after being left on its own point', async () => {
		const id = add(0, 0, 'bezier');
		add(1, 360);
		render(KeyframeGraphEditor, { param: rotation });
		const handle = `graph-handle-${id}`;
		await expectAt(handle, drag(handle, 150, -30));

		const [px, py] = centre(`graph-pt-${id}`);
		const [hx, hy] = centre(handle);
		await expectAt(handle, drag(handle, px - hx, py - hy));
		expect(stored(id).handleOut.dx).toBeCloseTo(0, 6);
		expect(stored(id).handleOut.dy).toBeCloseTo(0, 6);
		expect(document.elementFromPoint(...centre(handle))).toBe(element(handle));
		await expectAt(handle, drag(handle, 100, -50));
	});

	it('a Bézier handle between two equal values moves only sideways', async () => {
		const id = add(0, 90, 'bezier');
		add(1, 90);
		render(KeyframeGraphEditor, { param: rotation });
		const handle = `graph-handle-${id}`;
		const [x, y] = centre(handle);
		drag(handle, 100, -50);
		await expectAt(handle, [x + 100, y]);
		expect(stored(id).handleOut.dy).toBe(0);
	});

	it('the last keyframe has no handle: it has nothing to accelerate towards', async () => {
		const first = add(0, 0, 'bezier');
		const last = add(1, 360, 'bezier');
		render(KeyframeGraphEditor, { param: rotation });
		await expect.element(page.getByTestId(`graph-handle-${first}`)).toBeInTheDocument();
		expect(page.getByTestId(`graph-handle-${last}`).query()).toBeNull();
	});

	it('the line passes through every point, and a Hold jumps upright', async () => {
		const ids = [add(0, 0), add(0.0917, 360), add(0.2, 0, 'hold'), add(0.509, 360), add(1, 180)];
		render(KeyframeGraphEditor, { param: rotation });
		await expect.element(page.getByTestId('graph-curve')).toBeInTheDocument();
		const line = element('graph-curve').getAttribute('points')!.split(' ');
		const points = line.map((point) => point.split(',').map(Number));
		const { left, top } = element(`graph-${ROT}`).getBoundingClientRect();
		const isDrawn = (x: number, y: number) =>
			points.some(([px, py]) => Math.abs(px + left - x) < 0.01 && Math.abs(py + top - y) < 0.01);
		for (const id of ids) expect(isDrawn(...centre(`graph-pt-${id}`)), id).toBe(true);
		// The jump: at the instant of the next keyframe, also at the height held until then.
		expect(isDrawn(centre(`graph-pt-${ids[3]}`)[0], centre(`graph-pt-${ids[2]}`)[1])).toBe(true);
	});

	it('a point is chosen by pressing it or its handle, and says its time and value', async () => {
		animationState.durationSec = 3;
		const first = add(0, 0, 'bezier');
		const second = add(0.5, 180);
		const onselect = vi.fn();
		const { rerender } = await render(KeyframeGraphEditor, { param: rotation, onselect });
		drag(`graph-pt-${second}`, 0, 0);
		expect(onselect).toHaveBeenLastCalledWith(second);
		drag(`graph-handle-${first}`, 0, 0);
		expect(onselect).toHaveBeenLastCalledWith(first);
		expect(page.getByTestId('graph-selected').query()).toBeNull();
		await rerender({ param: rotation, onselect, selectedId: second });
		await expect.element(page.getByTestId('graph-selected')).toHaveTextContent('1.5s · 180');
	});

	it('Settori takes only even numbers when dragged; a fraction saved before stays until then', () => {
		add(0, 4, 'linear', SECTORS);
		const id = add(0.5, 7.3, 'linear', SECTORS);
		render(KeyframeGraphEditor, { param: sectors });
		expect(stored(id, SECTORS).value).toBe(7.3);
		const values = [-31, -17, 23, -40].map((dy) => {
			drag(`graph-pt-${id}`, 0, dy);
			return stored(id, SECTORS).value;
		});
		expect(values.every((value) => value % 2 === 0)).toBe(true);
		expect(new Set(values).size).toBeGreaterThan(2);
	});

	it('the other params take short numbers, not one for each fraction of a pixel', () => {
		const id = add(0.5, 100);
		render(KeyframeGraphEditor, { param: rotation });
		drag(`graph-pt-${id}`, 0, -13);
		const { value } = stored(id);
		expect(value).not.toBe(100);
		expect(value).toBeCloseTo(Math.round(value * 10) / 10, 9);
	});

	describe('from the keyboard', () => {
		const inUse = () => document.activeElement?.getAttribute('aria-label') ?? null;
		const focusOn = (name: string | RegExp) =>
			(page.getByRole('button', { name }).element() as SVGElement).focus();
		const frame = (id: string) => Math.round(stored(id).time * 90 * 1000) / 1000;
		beforeEach(() => {
			animationState.durationSec = 3;
			animationState.fps = 30;
		});

		it('Tab goes through the points in order of time, each with its handle after it', async () => {
			add(0.5, 180, 'bezier');
			add(0, 0, 'bezier');
			add(1, 360);
			render(KeyframeGraphEditor, { param: rotation });
			const met: (string | null)[] = [];
			(document.activeElement as HTMLElement | null)?.blur();
			for (let i = 0; i < 5; i++) {
				await userEvent.keyboard('{Tab}');
				met.push(inUse());
			}
			expect(met).toEqual([
				'Keyframe at 0s, value 0',
				'Handle of the keyframe at 0s',
				'Keyframe at 1.5s, value 180',
				'Handle of the keyframe at 1.5s',
				'Keyframe at 3s, value 360'
			]);
		});

		it('the arrows move a point by a frame and by a step of its value, ten with Shift', async () => {
			const id = add(0.5, 180);
			const onselect = vi.fn();
			render(KeyframeGraphEditor, { param: rotation, onselect });
			focusOn(/value 180/);
			await userEvent.keyboard('{Enter}');
			expect(onselect).toHaveBeenLastCalledWith(id);
			await userEvent.keyboard(' ');
			expect(onselect).toHaveBeenCalledTimes(2);
			await userEvent.keyboard('{ArrowRight}');
			expect([frame(id), stored(id).value]).toEqual([46, 180]);
			await userEvent.keyboard('{ArrowUp}');
			expect([frame(id), stored(id).value]).toEqual([46, 180 + rotation.step]);
			await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowDown}{/Shift}');
			expect([frame(id), stored(id).value]).toEqual([36, 180 - 9 * rotation.step]);
		});

		it('a value stays within its limits, and one that the param keeps', async () => {
			const top = add(0, 359.5);
			const id = add(0.5, 7.3, 'linear', SECTORS);
			const { rerender } = await render(KeyframeGraphEditor, { param: rotation });
			focusOn(/^Keyframe/);
			await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
			expect(stored(top).value).toBe(360);
			await rerender({ param: sectors });
			focusOn(/^Keyframe/);
			await userEvent.keyboard('{ArrowUp}');
			expect(stored(id, SECTORS).value % 2).toBe(0);
			expect(stored(id, SECTORS).value).toBeGreaterThan(7.3);
		});

		it('a point moved past another keeps the focus', async () => {
			const a = add(40 / 90, 10, 'bezier');
			add(41 / 90, 20, 'bezier');
			render(KeyframeGraphEditor, { param: rotation });
			focusOn(/value 10$/);
			for (let i = 0; i < 3; i++) {
				await userEvent.keyboard('{ArrowRight}');
				await expect.poll(inUse).toMatch(/value 10$/);
			}
			expect(frame(a)).toBe(43);
		});

		it('a handle moves by the same steps, within the limits of the param', async () => {
			const id = add(0, 0, 'bezier');
			add(1, 360);
			render(KeyframeGraphEditor, { param: rotation });
			const at = () => {
				const { dx, dy } = stored(id).handleOut;
				return [Math.round(dx * 90 * 1000) / 1000, Math.round(dy * 360 * 1000) / 1000];
			};
			keyframes.setKeyframeHandle(ROT, id, 'out', { dx: 0.5, dy: 0.5 });
			focusOn(/^Handle/);
			await userEvent.keyboard('{ArrowRight}{ArrowUp}');
			expect(at()).toEqual([46, 180 + rotation.step]);
			await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowDown}{/Shift}');
			expect(at()).toEqual([36, 180 - 9 * rotation.step]);
			keyframes.setKeyframeHandle(ROT, id, 'out', { dx: 0.5, dy: 1 });
			await userEvent.keyboard('{ArrowUp}');
			expect(at()).toEqual([45, 360]);
			expect(inUse()).toMatch(/^Handle/);
		});

		it('Delete deletes the one in use, and the focus goes to the next one, or the one before', async () => {
			const ids = [add(0, 1), add(0.5, 2), add(1, 3)];
			const ondelete = vi.fn((id: string) => keyframes.deleteKeyframe(ROT, id));
			render(KeyframeGraphEditor, { param: rotation, selectedId: ids[0], ondelete });
			focusOn(/value 2$/);
			await userEvent.keyboard('{Delete}');
			expect(ondelete).toHaveBeenLastCalledWith(ids[1]);
			await expect.poll(inUse).toMatch(/value 3$/);
			await userEvent.keyboard('{Backspace}');
			expect(ondelete).toHaveBeenLastCalledWith(ids[2]);
			await expect.poll(inUse).toMatch(/value 1$/);
		});
	});
});
