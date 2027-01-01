import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TimelineTrack from './TimelineTrack.svelte';
import { keyframes, KALEIDO_GLOBAL_ROTATION as ROT } from '$lib/state/keyframes.svelte';
import { animationState } from '$lib/state/animation';
import { KALEIDO_PARAM_BY_ID } from '$lib/state/kaleidoscope-params';
import { kaleidoscope, setGlobalRotation } from '$lib/state/kaleidoscope.svelte';

const rotation = KALEIDO_PARAM_BY_ID[ROT];

function reset() {
	keyframes.setTrackEnabled(ROT, false);
	for (const k of [...keyframes.tracks[ROT].keyframes]) keyframes.deleteKeyframe(ROT, k.id);
	keyframes.setTrackEnabled(ROT, false);
	animationState.isPlaying = false;
	animationState.progress = 0;
	animationState.durationSec = 3;
}

describe('TimelineTrack', () => {
	beforeEach(reset);

	it('shows the owner and the parameter on separate lines, so a long name never hides the parameter', async () => {
		const ownerName = 'Petali esterni della corona';
		render(TimelineTrack, {
			param: { ...rotation, label: `${ownerName} · Morph`, ownerName, paramName: 'Morph' }
		});
		await expect.element(page.getByText('Morph', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText(ownerName, { exact: true })).toBeInTheDocument();
		await expect.element(page.getByTitle(`${ownerName} · Morph`)).toBeInTheDocument();
	});

	it('renders a diamond per keyframe', async () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
		render(TimelineTrack, { param: rotation });
		await expect.element(page.getByTestId(`kf-${id}`)).toBeInTheDocument();
	});

	it('adds a keyframe at the playhead via the "Add keyframe" button', async () => {
		animationState.progress = 0.4;
		render(TimelineTrack, { param: rotation });
		await userEvent.click(page.getByRole('button', { name: 'Add keyframe' }));
		expect(keyframes.tracks[ROT].keyframes).toHaveLength(1);
		expect(keyframes.tracks[ROT].keyframes[0].time).toBeCloseTo(0.4, 6);
	});

	it('marks the selected diamond with a blue ring', async () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
		render(TimelineTrack, { param: rotation, selectedId: id });
		const diamond = page.getByTestId(`kf-${id}`).element() as HTMLElement;
		expect(diamond.className).toContain('ring-signal-selection');
	});

	it('shows the selected keyframe time in seconds', async () => {
		animationState.durationSec = 4;
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 }); // 0.5 * 4 = 2s
		render(TimelineTrack, { param: rotation, selectedId: id });
		await expect.element(page.getByTestId('kf-time')).toHaveTextContent('2s');
	});

	it('calls onselect with the keyframe id when a diamond is clicked', async () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
		let picked: string | null = null;
		render(TimelineTrack, {
			param: rotation,
			onselect: (kid: string | null) => (picked = kid)
		});
		await userEvent.click(page.getByTestId(`kf-${id}`));
		expect(picked).toBe(id);
	});

	it('adds a keyframe on double-click of the empty row', async () => {
		render(TimelineTrack, { param: rotation });
		const row = page.getByTestId(`track-${ROT}`).element() as HTMLElement;
		const rect = row.getBoundingClientRect();
		row.dispatchEvent(
			new MouseEvent('dblclick', { bubbles: true, clientX: rect.left + rect.width / 2 })
		);
		expect(keyframes.tracks[ROT].keyframes).toHaveLength(1);
		expect(keyframes.tracks[ROT].keyframes[0].time).toBeCloseTo(0.5, 1);
	});

	it('refreshes the paused preview when adding a keyframe on an enabled track', async () => {
		keyframes.setTrackEnabled(ROT, true);
		keyframes.addKeyframe(ROT, { time: 0, value: 20 });
		setGlobalRotation(99);
		render(TimelineTrack, { param: rotation });
		const row = page.getByTestId(`track-${ROT}`).element() as HTMLElement;
		const rect = row.getBoundingClientRect();
		row.dispatchEvent(
			new MouseEvent('dblclick', { bubbles: true, clientX: rect.left + rect.width / 2 })
		);
		// The track drives the param again → the preview leaves 99.
		expect(kaleidoscope.globalRotation).toBe(20);
	});

	it('"+" and double click take the value of the curve there, and never double a keyframe', async () => {
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 200 });
		const onselect = vi.fn();
		render(TimelineTrack, { param: rotation, onselect });
		await userEvent.click(page.getByRole('button', { name: 'Add keyframe' }));
		expect(keyframes.tracks[ROT].keyframes).toHaveLength(2);
		expect(onselect).toHaveBeenLastCalledWith(keyframes.tracks[ROT].keyframes[0].id);

		const row = page.getByTestId(`track-${ROT}`).element() as HTMLElement;
		const rect = row.getBoundingClientRect();
		row.dispatchEvent(
			new MouseEvent('dblclick', { bubbles: true, clientX: rect.left + rect.width / 2 })
		);
		const [, middle] = keyframes.tracks[ROT].keyframes;
		expect(middle.value).toBeCloseTo(200 * middle.time, 6);
		expect(onselect).toHaveBeenLastCalledWith(middle.id);
	});

	it('a double click on a keyframe, or on a trim handle, adds nothing', async () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.2, value: 10 });
		render(TimelineTrack, { param: rotation });
		for (const testid of [`kf-${id}`, `trim-in-${ROT}`]) {
			const { left, right } = page.getByTestId(testid).element().getBoundingClientRect();
			const clientX = (left + right) / 2 + 4;
			const event = new MouseEvent('dblclick', { bubbles: true, clientX });
			page.getByTestId(testid).element().dispatchEvent(event);
		}
		expect(keyframes.tracks[ROT].keyframes.map((k) => k.id)).toEqual([id]);
	});

	it('is removed with its button, which says of what', async () => {
		const onremove = vi.fn();
		render(TimelineTrack, { param: rotation, onremove });
		const remove = page.getByTestId(`track-remove-${ROT}`);
		await expect.element(remove).toHaveAccessibleName(/^Remove from the timeline.*Global rotation/);
		await userEvent.click(remove);
		expect(onremove).toHaveBeenCalledOnce();
	});

	it('says why what it animates does not show', async () => {
		const { rerender } = await render(TimelineTrack, { param: rotation, hidden: 'layout' });
		const reason = page.getByText('only with the Kaleidoscope layout');
		await expect.element(reason).toBeInTheDocument();
		await rerender({ param: rotation, hidden: null });
		await expect.element(reason).not.toBeInTheDocument();
	});

	it('renders In and Out trim handles for the track', async () => {
		keyframes.setTrackEnabled('trim.param', true);
		render(TimelineTrack, { param: { ...rotation, id: 'trim.param' } });
		await expect.element(page.getByTestId('trim-in-trim.param')).toBeInTheDocument();
		await expect.element(page.getByTestId('trim-out-trim.param')).toBeInTheDocument();
	});

	it('each trim has a tooltip with what it does', async () => {
		keyframes.setTrackEnabled('trim.param', true);
		render(TimelineTrack, { param: { ...rotation, id: 'trim.param' } });
		await expect
			.element(page.getByTestId('trim-in-trim.param'))
			.toHaveAttribute('title', 'Trim start: before this the track moves nothing');
		await expect
			.element(page.getByTestId('trim-out-trim.param'))
			.toHaveAttribute('title', 'Trim end: after this the track moves nothing');
	});

	// Pixels would stay behind when the zoom or the window changes the width of the row.
	it('places everything as a share of the row', async () => {
		const TRIMMED = 'trim.share';
		keyframes.setTrackEnabled(TRIMMED, true);
		const id = keyframes.addKeyframe(TRIMMED, { time: 0.5, value: 10 });
		keyframes.setTrackInPoint(TRIMMED, 0.25);
		keyframes.setTrackOutPoint(TRIMMED, 0.75);
		render(TimelineTrack, { param: { ...rotation, id: TRIMMED }, selectedId: id });
		const style = (testid: string) => (page.getByTestId(testid).element() as HTMLElement).style;
		expect(style(`kf-${id}`).left).toBe('50%');
		expect(style('kf-time').left).toBe('50%');
		expect(style(`trim-in-${TRIMMED}`).left).toBe('25%');
		expect(style(`trim-out-${TRIMMED}`).left).toBe('75%');
		expect(style('trimmed-before').width).toBe('25%');
		expect(style('trimmed-after').width).toBe('25%');
	});

	it('dragging the In handle calls setTrackInPoint', async () => {
		const spy = vi.spyOn(keyframes, 'setTrackInPoint');
		keyframes.setTrackEnabled('trim.drag', true);
		render(TimelineTrack, { param: { ...rotation, id: 'trim.drag' } });
		const handle = page.getByTestId('trim-in-trim.drag').element() as HTMLElement;
		handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 10 }));
		handle.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 40 }));
		handle.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
		expect(spy).toHaveBeenCalled();
	});

	it('a press that slips less than 3 px moves nothing; further, as much as the pointer', async () => {
		const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
		keyframes.setTrackInPoint(ROT, 0);
		render(TimelineTrack, { param: rotation });
		const { width } = page.getByTestId(`track-${ROT}`).element().getBoundingClientRect();
		// The row has measured itself.
		await expect
			.poll(() =>
				getComputedStyle(page.getByTestId(`kf-${id}`).element()).getPropertyValue('--wide')
			)
			.toBe('24px');
		const time = () => keyframes.tracks[ROT].keyframes[0].time;
		const start = () => keyframes.tracks[ROT].inPoint ?? 0;
		function drag(testid: string, by: number) {
			const send = (type: string, clientX: number) =>
				page
					.getByTestId(testid)
					.element()
					.dispatchEvent(
						new PointerEvent(type, {
							bubbles: true,
							pointerId: 1,
							pointerType: 'mouse',
							buttons: 1,
							clientX
						})
					);
			send('pointerdown', 100);
			send('pointermove', 100 + by);
			send('pointerup', 100 + by);
		}
		drag(`kf-${id}`, 2);
		drag(`trim-in-${ROT}`, 2);
		expect([time(), start()]).toEqual([0.5, 0]);
		drag(`kf-${id}`, 5);
		drag(`trim-in-${ROT}`, 5);
		expect(time()).toBeCloseTo(0.5 + 5 / width, 6);
		expect(start()).toBeCloseTo(5 / width, 6);
		keyframes.setTrackInPoint(ROT, 0);
	});

	describe('from the keyboard', () => {
		const at = (id: string) => page.getByTestId(`kf-${id}`).element() as HTMLElement;
		const frames = () =>
			keyframes.tracks[ROT].keyframes.map((k) => [k.id, Math.round(k.time * 90 * 1000) / 1000]);
		beforeEach(() => {
			animationState.fps = 30;
			keyframes.setTrackInPoint(ROT, 0);
			keyframes.setTrackOutPoint(ROT, 1);
		});

		it('Enter and Space choose a keyframe; the arrows move it by a frame, by ten with Shift', async () => {
			const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
			const onselect = vi.fn();
			render(TimelineTrack, { param: rotation, onselect });
			for (const key of ['{Enter}', ' ']) {
				at(id).focus();
				await userEvent.keyboard(key);
				expect(onselect, key).toHaveBeenLastCalledWith(id);
				onselect.mockClear();
			}
			await userEvent.keyboard('{ArrowRight}');
			expect(onselect).toHaveBeenLastCalledWith(id);
			expect(frames()).toEqual([[id, 46]]);
			await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
			expect(frames()).toEqual([[id, 36]]);
		});

		it('one arrow changes the time that is read, of a keyframe and of a trim', async () => {
			const id = keyframes.addKeyframe(ROT, { time: 0.5, value: 10 });
			render(TimelineTrack, { param: rotation, selectedId: id });
			const keyframe = page.getByTestId(`kf-${id}`);
			await expect.element(keyframe).toHaveAccessibleName(/^Keyframe at 1\.5s/);
			at(id).focus();
			await userEvent.keyboard('{ArrowRight}');
			await expect.element(keyframe).toHaveAccessibleName(/^Keyframe at 1\.53s/);
			await expect.element(page.getByTestId('kf-time')).toHaveTextContent('1.53s');
			const end = page.getByTestId(`trim-out-${ROT}`);
			(end.element() as HTMLElement).focus();
			await userEvent.keyboard('{ArrowLeft}');
			await expect.element(end).toHaveAttribute('aria-valuetext', '2.97s');
		});

		it('a keyframe moved past another keeps the focus', async () => {
			const a = keyframes.addKeyframe(ROT, { time: 40 / 90, value: 10 });
			const b = keyframes.addKeyframe(ROT, { time: 41 / 90, value: 20 });
			render(TimelineTrack, { param: rotation });
			for (const [id, key, places] of [
				[a, 'ArrowRight', [40, 43]],
				[b, 'ArrowLeft', [38, 43]]
			] as const) {
				at(id).focus();
				for (let i = 0; i < 3; i++) {
					await userEvent.keyboard(`{${key}}`);
					await expect.poll(() => document.activeElement).toBe(at(id));
				}
				if (id === a)
					expect(frames()).toEqual([
						[b, 41],
						[a, 43]
					]);
				else expect(frames().map(([, frame]) => frame)).toEqual([places[0], places[1]]);
			}
		});

		it('the trims move by the same steps, and never pass each other', async () => {
			render(TimelineTrack, { param: rotation });
			const trim = (name: string) => page.getByRole('slider', { name: new RegExp(`^${name}`) });
			const start = trim('Trim start');
			const end = trim('Trim end');
			const inFrames = () => {
				const { inPoint, outPoint } = keyframes.tracks[ROT];
				return [inPoint!, outPoint!].map((point) => Math.round(point * 90));
			};
			expect((start.element() as HTMLElement).tabIndex).toBe(0);
			expect((end.element() as HTMLElement).tabIndex).toBe(0);
			(end.element() as HTMLElement).focus();
			await userEvent.keyboard('{ArrowLeft}');
			expect(inFrames()).toEqual([0, 89]);
			for (let i = 0; i < 4; i++) await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
			expect(inFrames()).toEqual([0, 49]);
			for (let i = 0; i < 4; i++) await userEvent.keyboard('{ArrowLeft}');
			await expect.element(end).toHaveAttribute('aria-valuetext', '1.5s');
			(start.element() as HTMLElement).focus();
			await userEvent.keyboard('{End}');
			expect(inFrames()).toEqual([45, 45]);
			await userEvent.keyboard('{Home}');
			expect(inFrames()).toEqual([0, 45]);
			await expect.element(start).toHaveAttribute('aria-valuetext', '0s');
		});

		it('Delete says which one, and gives the focus to the next one, or to its +', async () => {
			const a = keyframes.addKeyframe(ROT, { time: 0.2, value: 10 });
			const b = keyframes.addKeyframe(ROT, { time: 0.8, value: 20 });
			const ondelete = vi.fn((id: string) => keyframes.deleteKeyframe(ROT, id));
			render(TimelineTrack, { param: rotation, selectedId: b, ondelete });
			at(a).focus();
			await userEvent.keyboard('{Alt>}{Backspace}{/Alt}');
			expect(ondelete).not.toHaveBeenCalled();
			await userEvent.keyboard('{Delete}');
			expect(ondelete).toHaveBeenLastCalledWith(a);
			await expect.poll(() => document.activeElement).toBe(at(b));
			await userEvent.keyboard('{Backspace}');
			expect(ondelete).toHaveBeenLastCalledWith(b);
			await expect
				.poll(() => document.activeElement?.getAttribute('aria-label'))
				.toMatch(/^Add keyframe/);
		});
	});
});
