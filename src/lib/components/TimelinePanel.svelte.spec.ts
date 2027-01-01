import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import AudioBarsCard from './AudioBarsCard.svelte';
import AudioZonesCard from './AudioZonesCard.svelte';
import MorphCard from './MorphCard.svelte';
import TimelinePanel from './TimelinePanel.svelte';
import { keyframes } from '$lib/state/keyframes.svelte';
import { setLayoutMode } from '$lib/state/layout.svelte';
import { kaleidoscope, setFollowAudio, setSectors } from '$lib/state/kaleidoscope.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import {
	animationState,
	removeRing,
	setAnimationAlternate,
	setAnimationDurationSec,
	setLayerEnabled,
	stopAnimation
} from '$lib/state/animation';
import { closeStep, project, ring } from '$lib/state/fixtures/curve-project';
import { history, withoutHistory } from '$lib/state/history.svelte';
import { showArrivalOf } from '$lib/state/selection.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { exportStatus } from '$lib/state/export-status.svelte';

describe('TimelinePanel', () => {
	beforeEach(() => {
		switchLocale('en');
		for (const id of Object.keys(keyframes.tracks)) delete keyframes.tracks[id];
		animationState.progress = 0;
	});

	afterEach(() => {
		for (const id of Object.keys(keyframes.tracks)) keyframes.setTrackEnabled(id, false);
	});

	it('renders the panel even when kaleidoscope mode is off (Animate owns the timeline now)', async () => {
		setLayoutMode('single');
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-panel')).toBeInTheDocument();
	});

	it('is expanded by default (timeline body visible without clicking the chevron)', async () => {
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
	});

	it('its title says whether it is open', async () => {
		render(TimelinePanel);
		const title = page.getByRole('button', { name: 'Timeline', exact: true });
		await expect.element(title).toHaveAttribute('aria-expanded', 'true');
		await userEvent.click(title);
		await expect.element(title).toHaveAttribute('aria-expanded', 'false');
		expect(page.getByTestId('timeline-body').query()).toBeNull();
	});

	it('is locked while a video is recorded: also Space is for whoever has the focus', async () => {
		setLayerEnabled('audioBars', true);
		render(TimelinePanel);
		const button = document.createElement('button');
		const pressed = vi.fn();
		button.onclick = pressed;
		document.body.append(button);
		try {
			exportStatus.rendering = true;
			await expect.element(page.getByTestId('timeline-panel')).toHaveAttribute('inert');
			button.focus();
			await userEvent.keyboard(' ');
			expect(pressed).toHaveBeenCalledOnce();
			expect(animationState.isPlaying).toBe(false);
			exportStatus.rendering = false;
			await expect.element(page.getByTestId('timeline-panel')).not.toHaveAttribute('inert');
		} finally {
			exportStatus.rendering = false;
			setLayerEnabled('audioBars', false);
			button.remove();
		}
	});

	it('chevron collapses the open panel and re-expands it', async () => {
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
		await userEvent.click(page.getByRole('button', { name: 'Timeline', exact: true }));
		expect(page.getByTestId('timeline-body').query()).toBeNull();
		await userEvent.click(page.getByRole('button', { name: 'Timeline', exact: true }));
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
	});

	it('says what to do while nothing moves, and only that no parameter is animated while the audio does', async () => {
		render(TimelinePanel);
		const empty = page.getByTestId('timeline-empty');
		await expect.element(empty).toHaveTextContent('Nothing to animate');
		setLayerEnabled('audioBars', true);
		await expect.element(empty).toHaveTextContent('No animated parameter.');
		setLayerEnabled('audioBars', false);
	});

	it('renders a track row for an armed param', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await expect.element(page.getByTestId('track-kaleidoscope.scale')).toBeInTheDocument();
	});

	it('renders a single panel-level playhead overlay, not one inside the ruler', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.progress = 0.5;
		render(TimelinePanel);
		const heads = page.getByTestId('playhead');
		await expect.element(heads).toBeInTheDocument();
		expect(heads.all()).toHaveLength(1); // exactly one playhead, not one-per-row
		const el = heads.element() as HTMLElement;
		expect(parseFloat(el.style.left)).toBeGreaterThan(0);
		// The playhead is a continuous overlay on the tracks stage, NOT a child of
		// the ruler (Tailwind isn't loaded in the test DOM, so assert structure,
		// not pixel height).
		const stage = page.getByTestId('timeline-tracks').element() as HTMLElement;
		const ruler = page.getByTestId('timeline-ruler').element() as HTMLElement;
		expect(stage.contains(el)).toBe(true);
		expect(ruler.contains(el)).toBe(false);
		expect(ruler.querySelector('[data-testid="playhead"]')).toBeNull();
	});

	it('shows no contextual bar until a keyframe is selected', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		expect(page.getByLabelText('Keyframe interpolation').query()).toBeNull();
	});

	it('selecting a keyframe reveals the contextual bar and edits interp', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		const id = keyframes.addKeyframe('kaleidoscope.scale', { time: 0.5, value: 1 });
		render(TimelinePanel);
		await userEvent.click(page.getByTestId(`kf-${id}`));
		await userEvent.selectOptions(page.getByLabelText('Keyframe interpolation'), 'hold');
		expect(keyframes.tracks['kaleidoscope.scale'].keyframes[0].interp).toBe('hold');
	});

	it('deletes the selected keyframe from the contextual bar', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		const id = keyframes.addKeyframe('kaleidoscope.scale', { time: 0.5, value: 1 });
		render(TimelinePanel);
		await userEvent.click(page.getByTestId(`kf-${id}`));
		await userEvent.click(page.getByRole('button', { name: 'Delete keyframe' }));
		expect(keyframes.tracks['kaleidoscope.scale'].keyframes).toHaveLength(0);
		expect(page.getByLabelText('Keyframe interpolation').query()).toBeNull();
	});

	it('graph view defaults to an armed param that already has keyframes', async () => {
		// scale is armed but empty; sectors is armed AND has a keyframe.
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		keyframes.setTrackEnabled('kaleidoscope.sectors', true);
		keyframes.addKeyframe('kaleidoscope.sectors', { time: 0.5, value: 10 });
		render(TimelinePanel);
		await userEvent.click(page.getByRole('button', { name: 'Graph', exact: true }));
		// scale comes first in the registry, but the graph should skip it for the
		// param that actually has a curve.
		await expect
			.element(page.getByLabelText('Graph parameter'))
			.toHaveValue('kaleidoscope.sectors');
	});

	it('switches to graph view then back to tracks WITHOUT closing the panel', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await userEvent.click(page.getByRole('button', { name: 'Graph', exact: true }));
		await expect.element(page.getByTestId('timeline-graph')).toBeInTheDocument();
		// The bug: pressing Timeline used to close the panel. It must return to tracks instead.
		await userEvent.click(page.getByRole('button', { name: 'Tracks', exact: true }));
		await expect.element(page.getByTestId('timeline-tracks')).toBeInTheDocument();
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
	});

	it('the graph has the ruler, the playhead and the zoom of the tracks', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		keyframes.addKeyframe('kaleidoscope.scale', { time: 0, value: 1 });
		render(TimelinePanel);
		await userEvent.click(page.getByRole('button', { name: 'Graph', exact: true }));
		const graph = page.getByTestId('timeline-graph');
		await expect.element(graph.getByTestId('graph-curve')).toBeInTheDocument();
		expect(graph.getByTestId('timeline-ruler').all()).toHaveLength(1);
		expect(graph.getByTestId('playhead').all()).toHaveLength(1);

		const ruler = graph.getByTestId('timeline-ruler').element();
		const { left, width } = ruler.getBoundingClientRect();
		const press = { bubbles: true, pointerId: 1, clientX: left + width / 2 };
		ruler.dispatchEvent(new PointerEvent('pointerdown', press));
		ruler.dispatchEvent(new PointerEvent('pointerup', press));
		expect(animationState.progress).toBeCloseTo(0.5, 1);

		await userEvent.click(page.getByRole('button', { name: 'Zoom in' }));
		await expect.element(page.getByTestId('timeline-zoom')).toHaveTextContent('150%');
		expect((graph.element() as HTMLElement).style.width).toBe('150%');
	});

	it('renders the transport play button and fps selector', async () => {
		render(TimelinePanel);
		await expect.element(page.getByRole('button', { name: /Play|Pause/ })).toBeInTheDocument();
		await expect.element(page.getByLabelText('Frame rate')).toBeInTheDocument();
	});

	it('shows the zoom readout at 100% in the tracks view', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-zoom')).toHaveTextContent('100%');
	});

	it('zooms the tracks stage wider when zoom-in is pressed', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		const before = (page.getByTestId('timeline-tracks').element() as HTMLElement).style.width;
		expect(before).toBe('100%');
		await userEvent.click(page.getByRole('button', { name: 'Zoom in' }));
		const after = (page.getByTestId('timeline-tracks').element() as HTMLElement).style.width;
		expect(after).not.toBe('100%');
	});

	it('Play button is always enabled (no blockPlayback gate)', async () => {
		render(TimelinePanel);
		const play = page.getByRole('button', { name: /Play|Pause/ });
		await expect.element(play).not.toBeDisabled();
	});

	it('aligns the track lane with the ruler lane (the "+" button no longer offsets it)', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		const ruler = (await page.getByTestId('timeline-ruler').element()) as HTMLElement;
		const lane = (await page.getByTestId('track-kaleidoscope.scale').element()) as HTMLElement;
		const r = ruler.getBoundingClientRect();
		const l = lane.getBoundingClientRect();
		expect(l.left).toBeCloseTo(r.left, 0);
		expect(l.width).toBeCloseTo(r.width, 0);
	});

	it('"+" keyframe button lives inside the gutter that directly precedes the lane (CSS-independent)', async () => {
		// Tailwind isn't loaded in this test DOM, so flex/width classes can't make
		// the geometry-based alignment test above fail on broken markup. Assert the
		// DOM structure directly instead: the fix moved the "+" button into a gutter
		// div that is the lane's previousElementSibling, rather than leaving it as a
		// standalone sibling between the label and the lane (which used to offset
		// the lane from the ruler).
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await expect.element(page.getByTestId('track-kaleidoscope.scale')).toBeInTheDocument();
		const addBtn = page.getByRole('button', { name: 'Add keyframe' }).element() as HTMLElement;
		const lane = page.getByTestId('track-kaleidoscope.scale').element() as HTMLElement;
		expect(addBtn.parentElement).toBe(lane.previousElementSibling);
		expect(addBtn.parentElement).not.toBe(lane.parentElement);
	});

	it('scrubs progress by dragging the playhead handle', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.isPlaying = false;
		animationState.progress = 0;
		render(TimelinePanel);
		await expect.element(page.getByTestId('playhead-handle')).toBeInTheDocument();
		const handle = page.getByTestId('playhead-handle').element() as HTMLElement;
		const ruler = page.getByTestId('timeline-ruler').element() as HTMLElement;
		const rect = ruler.getBoundingClientRect();
		const targetX = rect.left + rect.width * 0.5;
		// Grab the handle, drag to mid-ruler, release. The handle scrubs against the same
		// lane column the ruler measures, so mid-ruler == progress 0.5.
		handle.dispatchEvent(
			new PointerEvent('pointerdown', { bubbles: true, clientX: rect.left, pointerId: 1 })
		);
		handle.dispatchEvent(
			new PointerEvent('pointermove', { bubbles: true, clientX: targetX, pointerId: 1 })
		);
		handle.dispatchEvent(
			new PointerEvent('pointerup', { bubbles: true, clientX: targetX, pointerId: 1 })
		);
		expect(animationState.progress).toBeCloseTo(0.5, 1);
	});

	it('jumps the playhead when a timecode is typed and committed', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.durationSec = 10;
		animationState.progress = 0;
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await userEvent.fill(input, '0:05:00');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(0.5, 2);
	});

	const notices = () => toasts.items.map((t) => t.message);
	const clearNotices = () => toasts.items.forEach(({ id }) => dismissToast(id));

	it('what cannot be read as a time gets a notice, and the playhead stays', async () => {
		clearNotices();
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.durationSec = 10;
		animationState.progress = 0.3;
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await userEvent.fill(input, 'abc');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(0.3, 2);
		expect(notices()).toEqual([
			'“abc” is not a time. Write minutes:seconds:frames, or seconds: 1.5'
		]);
		clearNotices();
		await userEvent.clear(input);
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(0.3, 2);
		expect(notices()).toEqual([]);
	});

	it('a time past the end goes to the end, and says so', async () => {
		clearNotices();
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.durationSec = 10;
		animationState.progress = 0;
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await userEvent.fill(input, '0:10:00');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(1, 2);
		expect(notices()).toEqual([]);
		await userEvent.fill(input, '0:20:00');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(1, 2);
		expect(notices()).toEqual(['The timeline ends at 0:10:00.']);
	});

	it('while the time is typed, its format is told', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await expect.element(input).toHaveAccessibleDescription('min:s:f');
		await userEvent.click(input);
		await expect.element(page.getByText('min:s:f')).toBeInTheDocument();
	});

	it('shows the total duration as a frame timecode', async () => {
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.fps = 25;
		animationState.durationSec = 65.52;
		render(TimelinePanel);
		await expect.element(page.getByText('1:05:13')).toBeInTheDocument();
	});

	it('has the duration and the current time always, and the elapsed time while the audio shows', async () => {
		setLayerEnabled('audioBars', true);
		setLayoutMode('kaleidoscope');
		try {
			render(TimelinePanel);
			const currentTime = page.getByLabelText('Current time (type to jump)');
			await expect.element(page.getByTestId('timeline-elapsed')).toBeInTheDocument();
			await expect.element(page.getByTestId('timeline-duration')).toBeInTheDocument();
			await expect.element(currentTime).toBeInTheDocument();
			setFollowAudio(false);
			await expect.element(page.getByTestId('timeline-elapsed')).not.toBeInTheDocument();
			await expect.element(page.getByTestId('timeline-duration')).toBeInTheDocument();
			await expect.element(currentTime).toBeInTheDocument();
		} finally {
			setFollowAudio(true);
			setLayoutMode('single');
			setLayerEnabled('audioBars', false);
		}
	});

	it.each([
		['Loop', 'timeline-loop', 'loop', true],
		['Back and forth', 'timeline-alternate', 'alternate', false]
	] as const)(
		'%s is a checkbox, and its change one undo step',
		async (name, testid, key, start) => {
			project([]);
			render(TimelinePanel);
			const box = page.getByTestId(testid);
			await expect.element(page.getByRole('checkbox', { name, exact: true })).toBeInTheDocument();
			expect((box.element() as HTMLInputElement).checked).toBe(start);
			await userEvent.click(box);
			expect(animationState[key]).toBe(!start);
			closeStep();
			expect(history.undo()).toBe(true);
			flushSync();
			expect(animationState[key]).toBe(start);
			expect((box.element() as HTMLInputElement).checked).toBe(start);
			expect(history.canUndo).toBe(false);
		}
	);

	describe('a parameter', () => {
		const SECTORS = 'kaleidoscope.sectors';
		const value = () => page.getByTestId('timeline-value-input');
		const reset = () => {
			project([]);
			withoutHistory(() => {
				setSectors(8);
				setLayoutMode('kaleidoscope');
			});
		};
		beforeEach(reset);
		afterEach(() => setLayoutMode('single'));

		async function add(id: string) {
			await userEvent.click(page.getByTestId('timeline-animate'));
			await userEvent.click(page.getByTestId('timeline-group-kaleidoscope'));
			await userEvent.click(page.getByTestId(`timeline-param-${id}`));
		}

		it('added at the playhead has its keyframe selected, with its value', async () => {
			animationState.progress = 0.4;
			render(TimelinePanel);
			await add(SECTORS);
			const [kf] = keyframes.tracks[SECTORS].keyframes;
			expect([kf.time, kf.value]).toEqual([0.4, 8]);
			await expect.element(page.getByTestId(`kf-${kf.id}`)).toHaveClass(/ring-signal-selection/);
			await expect.element(value()).toHaveValue(8);
		});

		it('added in the graph view is the one the graph shows', async () => {
			keyframes.addKeyframe('kaleidoscope.scale', { time: 0, value: 1 });
			keyframes.setTrackEnabled('kaleidoscope.scale', true);
			render(TimelinePanel);
			await userEvent.click(page.getByRole('button', { name: 'Graph', exact: true }));
			await add(SECTORS);
			await expect.element(page.getByLabelText('Graph parameter')).toHaveValue(SECTORS);
		});

		it('takes the value typed for its keyframe, within its limits, in one undo step', async () => {
			const id = keyframes.addKeyframe(SECTORS, { time: 0, value: 8 });
			keyframes.setTrackEnabled(SECTORS, true);
			closeStep();
			render(TimelinePanel);
			await userEvent.click(page.getByTestId(`kf-${id}`));
			await userEvent.fill(value(), '40');
			await userEvent.keyboard('{Enter}');
			expect(keyframes.tracks[SECTORS].keyframes[0].value).toBe(24);
			expect(kaleidoscope.sectors).toBe(24);
			await expect.element(value()).toHaveValue(24);
			closeStep();
			history.undo();
			flushSync();
			expect(keyframes.tracks[SECTORS].keyframes[0].value).toBe(8);
			await userEvent.fill(value(), '11.4');
			await userEvent.keyboard('{Enter}');
			expect(keyframes.tracks[SECTORS].keyframes[0].value).toBe(10);
		});

		it('leaves the timeline with "×", and comes back with Undo', async () => {
			for (const { id } of toasts.items) dismissToast(id);
			const id = keyframes.addKeyframe(SECTORS, { time: 0, value: 8 });
			keyframes.addKeyframe(SECTORS, { time: 1, value: 20 });
			keyframes.setTrackEnabled(SECTORS, true);
			closeStep();
			render(TimelinePanel);
			await userEvent.click(page.getByTestId(`kf-${id}`));
			await userEvent.click(page.getByTestId(`track-remove-${SECTORS}`));
			expect(keyframes.tracks[SECTORS]).toBeUndefined();
			expect(page.getByTestId('timeline-inspector').query()).toBeNull();
			expect(document.activeElement).toBe(page.getByTestId('timeline-animate').element());
			const notice = toasts.items.at(-1)!;
			expect(notice.message).toBe('Removed from the timeline: Sectors');
			notice.action!.run();
			flushSync();
			expect(keyframes.tracks[SECTORS]).toMatchObject({ enabled: true });
			expect(keyframes.tracks[SECTORS].keyframes).toHaveLength(2);
			await expect.element(page.getByTestId(`track-${SECTORS}`)).toBeInTheDocument();
			dismissToast(notice.id);
		});

		// The cards have a slider for them, which must not touch the track that goes away.
		it.each(['ring.a.morphT', 'audioBars.waveAmplitudeGain', 'audioZones.bass'])(
			'with a stopwatch in the sidebar comes back with Undo too (%s)',
			async (id) => {
				project([ring('a', 'builtin-0', 'builtin-1')]);
				render(MorphCard);
				render(AudioBarsCard);
				render(AudioZonesCard);
				render(TimelinePanel);
				keyframes.addKeyframe(id, { time: 0, value: 0.2 });
				keyframes.addKeyframe(id, { time: 1, value: 0.8 });
				keyframes.setTrackEnabled(id, true);
				closeStep();
				await userEvent.click(page.getByTestId(`track-remove-${id}`));
				expect(keyframes.tracks[id]?.keyframes ?? []).toEqual([]);
				const notice = toasts.items.at(-1)!;
				notice.action!.run();
				flushSync();
				expect(keyframes.tracks[id]).toMatchObject({ enabled: true });
				expect(keyframes.tracks[id].keyframes.map((k) => k.value)).toEqual([0.2, 0.8]);
				dismissToast(notice.id);
			}
		);

		it('keeps the value typed for a keyframe when another one is clicked', async () => {
			const ROTATION = 'kaleidoscope.globalRotation';
			const a = keyframes.addKeyframe(ROTATION, { time: 0, value: 10 });
			const b = keyframes.addKeyframe(ROTATION, { time: 1, value: 200 });
			keyframes.setTrackEnabled(ROTATION, true);
			render(TimelinePanel);
			await userEvent.click(page.getByTestId(`kf-${a}`));
			await userEvent.fill(value(), '45');
			await userEvent.click(page.getByTestId(`kf-${b}`));
			await expect.element(value()).toHaveValue(200);
			expect(keyframes.tracks[ROTATION].keyframes.map((k) => k.value)).toEqual([45, 200]);
		});

		it('loses a keyframe without losing the focus', async () => {
			const id = keyframes.addKeyframe(SECTORS, { time: 0, value: 8 });
			keyframes.setTrackEnabled(SECTORS, true);
			render(TimelinePanel);
			await userEvent.click(page.getByTestId(`kf-${id}`));
			(page.getByRole('button', { name: 'Delete keyframe' }).element() as HTMLElement).focus();
			await userEvent.keyboard('{Enter}');
			expect(keyframes.tracks[SECTORS].keyframes).toEqual([]);
			expect(document.activeElement).toBe(page.getByTestId('timeline-animate').element());
		});

		describe('has a keyframe chosen', () => {
			const TILE = 'kaleidoscope.tileRotation';
			const graph = () => page.getByRole('button', { name: 'Graph', exact: true });
			const inspector = () => page.getByTestId('timeline-inspector');
			const left = () => keyframes.tracks[SECTORS].keyframes.map((k) => k.value);
			let id: string;

			beforeEach(async () => {
				for (const toast of toasts.items) dismissToast(toast.id);
				id = keyframes.addKeyframe(SECTORS, { time: 0.2, value: 8 });
				keyframes.addKeyframe(SECTORS, { time: 1, value: 20 });
				keyframes.setTrackEnabled(SECTORS, true);
				keyframes.addKeyframe(TILE, { time: 0, value: 0 });
				keyframes.setTrackEnabled(TILE, true);
				closeStep();
				render(TimelinePanel);
				await userEvent.click(page.getByTestId(`kf-${id}`));
				await expect.element(inspector()).toBeInTheDocument();
			});
			afterEach(() => stopAnimation(true));

			it('in the graph too, which opens on its parameter', async () => {
				await userEvent.click(graph());
				await expect.element(page.getByLabelText('Graph parameter')).toHaveValue(SECTORS);
				await expect.element(page.getByTestId('graph-selected')).toBeInTheDocument();
				await expect.element(inspector()).toBeInTheDocument();
				await expect.element(value()).toHaveValue(8);
			});

			it('until the graph passes to another parameter: what is not in sight is not deleted', async () => {
				await userEvent.click(graph());
				await userEvent.selectOptions(page.getByLabelText('Graph parameter'), TILE);
				await expect.element(inspector()).not.toBeInTheDocument();
				(document.activeElement as HTMLElement).blur();
				await userEvent.keyboard('{Delete}');
				expect(left()).toEqual([8, 20]);
				expect(keyframes.tracks[TILE].keyframes).toHaveLength(1);
			});

			it.each([
				['Tracks', 'Delete'],
				['Tracks', 'Backspace'],
				['Graph', 'Delete']
			])('which the keyboard deletes, with a way back (%s, %s)', async (view, key) => {
				await userEvent.click(page.getByRole('button', { name: view, exact: true }));
				await userEvent.keyboard(`{${key}}`);
				expect(left()).toEqual([20]);
				expect(inspector().query()).toBeNull();
				const notice = toasts.items.at(-1)!;
				expect(notice.message).toBe('Keyframe deleted: Sectors');
				notice.action!.run();
				flushSync();
				expect(left()).toEqual([8, 20]);
			});

			it.each(['Delete keyframe', '{Delete}'])(
				'which comes back also when it is deleted while it plays (%s)',
				async (how) => {
					await userEvent.click(page.getByTestId('timeline-play'));
					expect(animationState.isPlaying).toBe(true);
					if (how === '{Delete}') await userEvent.keyboard(how);
					else await userEvent.click(page.getByRole('button', { name: how }));
					expect(left()).toEqual([20]);
					expect(animationState.isPlaying).toBe(false);
					const { action } = toasts.items.at(-1)!;
					expect(action!.available!()).toBe(true);
					action!.run();
					flushSync();
					expect(left()).toEqual([8, 20]);
				}
			);

			it('which Delete leaves alone in a field, in a menu, and elsewhere in the page', async () => {
				const outside = document.body.appendChild(document.createElement('button'));
				const field = document.body.appendChild(document.createElement('input'));
				try {
					const places = [
						value(),
						page.getByLabelText('Current time (type to jump)'),
						page.getByLabelText('Keyframe interpolation'),
						page.getByTestId('timeline-fps')
					].map((locator) => locator.element() as HTMLElement);
					for (const place of [...places, outside, field]) {
						place.focus();
						expect(document.activeElement).toBe(place);
						await userEvent.keyboard('{Delete}{Backspace}');
						expect(left(), place.outerHTML).toEqual([8, 20]);
					}
				} finally {
					outside.remove();
					field.remove();
				}
				await userEvent.click(page.getByTestId('timeline-animate'));
				await expect.element(page.getByTestId('timeline-group-kaleidoscope')).toBeInTheDocument();
				await userEvent.keyboard('{Delete}');
				expect(left()).toEqual([8, 20]);
				await userEvent.keyboard('{Escape}');
			});

			it('which Delete leaves alone with another key, or while the timeline is closed or locked', async () => {
				(document.activeElement as HTMLElement).blur();
				for (const held of ['Meta', 'Control', 'Alt']) {
					await userEvent.keyboard(`{${held}>}{Backspace}{/${held}}`);
				}
				expect(left()).toEqual([8, 20]);
				exportStatus.rendering = true;
				try {
					await userEvent.keyboard('{Delete}');
				} finally {
					exportStatus.rendering = false;
				}
				expect(left()).toEqual([8, 20]);
				await userEvent.click(page.getByRole('button', { name: 'Timeline', exact: true }));
				await userEvent.keyboard('{Delete}');
				expect(left()).toEqual([8, 20]);
			});

			// Its canvas does not take the focus: the key arrives from the page, as here.
			it('which Delete leaves alone while the points of an arrival shape are edited', async () => {
				(document.activeElement as HTMLElement).blur();
				showArrivalOf('a');
				try {
					await userEvent.keyboard('{Delete}');
					expect(left()).toEqual([8, 20]);
				} finally {
					showArrivalOf(null);
				}
				await userEvent.keyboard('{Delete}');
				expect(left()).toEqual([20]);
			});
		});

		it('of a ring that is deleted goes with it, also while selected, and comes back with Undo', async () => {
			project([ring('a', 'builtin-0', 'builtin-1')], [], ['a']);
			render(TimelinePanel);
			const row = page.getByTestId('track-ring.a.morphT');
			await userEvent.click(row.getByRole('button', { name: /^Keyframe at / }));
			await expect.element(value()).toBeInTheDocument();
			removeRing(0);
			await expect.element(page.getByTestId('timeline-empty')).toBeInTheDocument();
			expect(page.getByTestId('timeline-inspector').query()).toBeNull();
			closeStep();
			history.undo();
			await expect.element(row).toBeInTheDocument();
		});

		it('that would not show says why on its track', async () => {
			keyframes.addKeyframe(SECTORS, { time: 0, value: 8 });
			keyframes.setTrackEnabled(SECTORS, true);
			render(TimelinePanel);
			const reason = page.getByTestId(`track-${SECTORS}`).getByText(/Kaleidoscope layout/);
			await expect.element(page.getByTestId(`track-${SECTORS}`)).toBeInTheDocument();
			expect(reason.query()).toBeNull();
			setLayoutMode('single');
			await expect.element(reason).toBeInTheDocument();
		});
	});

	describe('Play', () => {
		const SCALE = 'kaleidoscope.scale';
		const notice = () => page.getByRole('status');
		const play = () => page.getByTestId('timeline-play');
		beforeEach(() => {
			project([]);
			setLayoutMode('kaleidoscope');
		});
		afterEach(() => {
			stopAnimation(true);
			setLayoutMode('single');
			setLayerEnabled('audioBars', false);
		});

		function moving() {
			keyframes.addKeyframe(SCALE, { time: 0, value: 1 });
			keyframes.addKeyframe(SCALE, { time: 1, value: 2 });
			keyframes.setTrackEnabled(SCALE, true);
		}

		it('with nothing that moves does not start, and says what to do until something does', async () => {
			render(TimelinePanel);
			await expect.element(notice()).toBeInTheDocument();
			expect(notice().element().textContent!.trim()).toBe('');
			await userEvent.click(play());
			expect(animationState.isPlaying).toBe(false);
			await expect.element(notice()).toHaveTextContent(/^Nothing to animate\./);

			keyframes.addKeyframe(SCALE, { time: 0, value: 1 });
			keyframes.setTrackEnabled(SCALE, true);
			await expect.element(notice()).toHaveTextContent(/^A single keyframe does not move/);
			keyframes.addKeyframe(SCALE, { time: 1, value: 2 });
			await expect.element(notice()).toHaveTextContent(/^$/);
			// Gone for good: it answers a Play, it does not comment on the project.
			keyframes.setTrackEnabled(SCALE, false);
			flushSync();
			expect(notice().element().textContent!.trim()).toBe('');
		});

		it('from the keyboard does the same, also with the timeline closed', async () => {
			render(TimelinePanel);
			await userEvent.click(page.getByRole('button', { name: 'Timeline', exact: true }));
			await userEvent.keyboard(' ');
			expect(animationState.isPlaying).toBe(false);
			await expect.element(notice()).toHaveTextContent(/^Nothing to animate\./);
		});

		it('can always be paused', async () => {
			moving();
			render(TimelinePanel);
			await userEvent.click(play());
			expect(animationState.isPlaying).toBe(true);
			keyframes.setTrackEnabled(SCALE, false);
			await userEvent.click(play());
			expect(animationState.isPlaying).toBe(false);
			expect(notice().element().textContent!.trim()).toBe('');
		});

		it('is what Space does after a click, on a button or on a checkbox', async () => {
			moving();
			render(TimelinePanel);
			await userEvent.click(page.getByRole('button', { name: 'Graph', exact: true }));
			await userEvent.keyboard(' ');
			expect(animationState.isPlaying).toBe(true);
			await userEvent.keyboard(' ');
			expect(animationState.isPlaying).toBe(false);
			await userEvent.click(page.getByTestId('timeline-loop'));
			const { loop } = animationState;
			await userEvent.keyboard(' ');
			expect(animationState.isPlaying).toBe(true);
			expect(animationState.loop).toBe(loop);
		});

		it('is not what Space does on a button reached from the keyboard, or in a field', async () => {
			moving();
			render(TimelinePanel);
			await userEvent.click(page.getByTestId('timeline-loop'));
			await userEvent.keyboard('{Tab}');
			const { alternate } = animationState;
			await userEvent.keyboard(' ');
			expect(animationState.alternate).toBe(!alternate);
			await userEvent.keyboard('{Tab}{Tab} ');
			await expect.element(page.getByTestId('timeline-graph')).toBeInTheDocument();
			await userEvent.click(page.getByLabelText('Current time (type to jump)'));
			await userEvent.keyboard(' ');
			expect(animationState.isPlaying).toBe(false);
			setAnimationAlternate(false);
		});

		it('is not what Space does in the menu of the parameters', async () => {
			render(TimelinePanel);
			await userEvent.click(page.getByTestId('timeline-animate'));
			await userEvent.click(page.getByTestId('timeline-group-kaleidoscope'));
			await expect.element(page.getByTestId(`timeline-param-${SCALE}`)).toBeInTheDocument();
			(page.getByTestId(`timeline-param-${SCALE}`).element() as HTMLElement).focus();
			await userEvent.keyboard(' ');
			expect(keyframes.tracks[SCALE]?.enabled).toBe(true);
			expect(animationState.isPlaying).toBe(false);
			expect(notice().element().textContent!.trim()).toBe('');
		});
	});

	describe('the duration', () => {
		const field = () => page.getByTestId('timeline-duration');
		beforeEach(() => setAnimationDurationSec(8));

		it('changes when confirmed, not at every key', async () => {
			render(TimelinePanel);
			await userEvent.fill(field(), '');
			expect(animationState.durationSec).toBe(8);
			await userEvent.type(field(), '12');
			expect(animationState.durationSec).toBe(8);
			await userEvent.keyboard('{Enter}');
			expect(animationState.durationSec).toBe(12);
		});

		it('comes back when the field is left empty', async () => {
			render(TimelinePanel);
			await userEvent.fill(field(), '');
			await userEvent.tab();
			expect(animationState.durationSec).toBe(8);
			await expect.element(field()).toHaveValue(8);
		});

		it('stays above zero, and the field says so', async () => {
			render(TimelinePanel);
			for (const typed of ['-5', '-3']) {
				await userEvent.fill(field(), typed);
				await userEvent.keyboard('{Enter}');
				expect(animationState.durationSec).toBe(0.1);
				await expect.element(field()).toHaveValue(0.1);
			}
		});

		it('is ten minutes at most, and a longer one says so', async () => {
			for (const toast of toasts.items) dismissToast(toast.id);
			render(TimelinePanel);
			await expect.element(field()).toHaveAttribute('max', '600');
			const typed = async (value: string) => {
				await userEvent.fill(field(), value);
				await userEvent.keyboard('{Enter}');
				await expect.element(field()).toHaveValue(600);
				expect(animationState.durationSec).toBe(600);
			};
			await typed('600');
			expect(toasts.items).toHaveLength(0);
			await typed('100000');
			expect(toasts.items.map((toast) => toast.message)).toEqual([
				'The longest duration is 10 minutes.'
			]);
		});
	});
});
