import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import TimelinePanel from './TimelinePanel.svelte';
import { keyframes } from '$lib/state/keyframes.svelte';
import { setLayoutMode } from '$lib/state/layout.svelte';
import { setFollowAudio } from '$lib/state/kaleidoscope.svelte';
import {
	animationState,
	setAnimationDurationSec,
	setLayerEnabled,
	stopAnimation
} from '$lib/state/animation';
import { closeStep, project } from '$lib/state/fixtures/curve-project';
import { history } from '$lib/state/history.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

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

	it('chevron collapses the open panel and re-expands it', async () => {
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
		await userEvent.click(page.getByRole('button', { name: 'Show/hide timeline' }));
		expect(page.getByTestId('timeline-body').query()).toBeNull();
		await userEvent.click(page.getByRole('button', { name: 'Show/hide timeline' }));
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
	});

	it('shows the empty-state hint when no param is armed', async () => {
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-empty')).toBeInTheDocument();
	});

	it('renders a track row for an armed param', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await expect.element(page.getByTestId('track-kaleidoscope.scale')).toBeInTheDocument();
	});

	it('renders a single panel-level playhead overlay, not one inside the ruler', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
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
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		expect(page.getByLabelText('Keyframe interpolation').query()).toBeNull();
	});

	it('selecting a keyframe reveals the contextual bar and edits interp', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		const id = keyframes.addKeyframe('kaleidoscope.scale', { time: 0.5, value: 1 });
		render(TimelinePanel);
		await userEvent.click(page.getByTestId(`kf-${id}`));
		await userEvent.selectOptions(page.getByLabelText('Keyframe interpolation'), 'hold');
		expect(keyframes.tracks['kaleidoscope.scale'].keyframes[0].interp).toBe('hold');
	});

	it('deletes the selected keyframe from the contextual bar', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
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
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		keyframes.ensureTrack('kaleidoscope.sectors');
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
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await userEvent.click(page.getByRole('button', { name: 'Graph', exact: true }));
		await expect.element(page.getByTestId('timeline-graph')).toBeInTheDocument();
		// The bug: pressing Timeline used to close the panel. It must return to tracks instead.
		await userEvent.click(page.getByRole('button', { name: 'Tracks', exact: true }));
		await expect.element(page.getByTestId('timeline-tracks')).toBeInTheDocument();
		await expect.element(page.getByTestId('timeline-body')).toBeInTheDocument();
	});

	it('renders the transport play button and fps selector', async () => {
		render(TimelinePanel);
		await expect.element(page.getByRole('button', { name: /Play|Pause/ })).toBeInTheDocument();
		await expect.element(page.getByLabelText('Frame rate')).toBeInTheDocument();
	});

	it('shows the zoom readout at 100% in the tracks view', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await expect.element(page.getByTestId('timeline-zoom')).toHaveTextContent('100%');
	});

	it('zooms the tracks stage wider when zoom-in is pressed', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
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

	it('toggles play on spacebar unconditionally', async () => {
		animationState.isPlaying = false;
		render(TimelinePanel);
		window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		expect(animationState.isPlaying).toBe(true);
		stopAnimation(true);
	});

	it('aligns the track lane with the ruler lane (the "+" button no longer offsets it)', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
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
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		render(TimelinePanel);
		await expect.element(page.getByTestId('track-kaleidoscope.scale')).toBeInTheDocument();
		const addBtn = page.getByRole('button', { name: 'Add keyframe' }).element() as HTMLElement;
		const lane = page.getByTestId('track-kaleidoscope.scale').element() as HTMLElement;
		expect(addBtn.parentElement).toBe(lane.previousElementSibling);
		expect(addBtn.parentElement).not.toBe(lane.parentElement);
	});

	it('scrubs progress by dragging the playhead handle', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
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
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.durationSec = 10;
		animationState.progress = 0;
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await userEvent.fill(input, '0:05:00');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(0.5, 2);
	});

	it('ignores an invalid timecode entry (playhead unchanged)', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.durationSec = 10;
		animationState.progress = 0.3;
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await userEvent.fill(input, 'abc');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(0.3, 2);
	});

	it('clamps a committed timecode beyond the duration to the end', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
		keyframes.setTrackEnabled('kaleidoscope.scale', true);
		animationState.durationSec = 10;
		animationState.progress = 0;
		render(TimelinePanel);
		const input = page.getByLabelText('Current time (type to jump)');
		await userEvent.fill(input, '0:20:00');
		await userEvent.keyboard('{Enter}');
		expect(animationState.progress).toBeCloseTo(1, 2);
	});

	it('shows the total duration as a frame timecode', async () => {
		keyframes.ensureTrack('kaleidoscope.scale');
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
	});
});
