// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockComposition = {
	rings: [
		{ id: 'ring-a', curveId: 'builtin-0', arrivalCurveId: 'builtin-1', morphT: 0 },
		{ id: 'ring-b', curveId: 'builtin-2', arrivalCurveId: null, morphT: 0 }
	]
};

vi.mock('./composition', () => ({
	composition: mockComposition,
	setRingMorphT: vi.fn(),
	setRingWave: vi.fn(),
	setRingZoneDrive: vi.fn(),
	updateRing: vi.fn(),
	removeRingMorphTarget: vi.fn(),
	removeRingFromComposition: vi.fn((index: number) => {
		mockComposition.rings = mockComposition.rings.filter((_, i) => i !== index);
	})
}));

const rafCallbacks: FrameRequestCallback[] = [];
let requestAnimationFrameMock: ReturnType<typeof vi.fn> | null = null;

function installRafMock() {
	requestAnimationFrameMock = vi.fn((callback: FrameRequestCallback) => {
		rafCallbacks.push(callback);
		return rafCallbacks.length;
	});
	const cancelAnimationFrameMock = vi.fn((id: number) => {
		const index = id - 1;
		if (index >= 0 && index < rafCallbacks.length) {
			rafCallbacks[index] = () => undefined;
		}
	});
	vi.stubGlobal('requestAnimationFrame', requestAnimationFrameMock);
	vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrameMock);
	return { requestAnimationFrameMock, cancelAnimationFrameMock };
}

function flushNextAnimationFrame(nowMs: number) {
	const callback = rafCallbacks.shift();
	if (!callback) throw new Error('Expected queued requestAnimationFrame callback');
	callback(nowMs);
}

describe('animation controller', () => {
	beforeEach(() => {
		vi.resetModules();
		rafCallbacks.length = 0;
		installRafMock();
		mockComposition.rings = [
			{ id: 'ring-a', curveId: 'builtin-0', arrivalCurveId: 'builtin-1', morphT: 0 },
			{ id: 'ring-b', curveId: 'builtin-2', arrivalCurveId: null, morphT: 0 }
		];
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('notifies Svelte consumers when exported state changes', async () => {
		const animation = await import('./animation');
		let isPlaying = $derived(animation.animationState.isPlaying);
		const readIsPlaying = () => isPlaying;

		expect(readIsPlaying()).toBe(false);
		animation.togglePlay();
		expect(readIsPlaying()).toBe(true);
	});

	it('starts from idle and flips to playing on toggle', async () => {
		const animation = await import('./animation');
		expect(animation.animationState.isPlaying).toBe(false);
		animation.togglePlay();
		expect(animation.animationState.isPlaying).toBe(true);
		expect(requestAnimationFrameMock).toHaveBeenCalled();
	});

	it('defaults to the morph on and the audio effects off', async () => {
		const animation = await import('./animation');
		expect(animation.animationState.layers.morph).toBe(true);
		expect(animation.animationState.layers.audioBars).toBe(false);
		expect(animation.animationState.layers.audioZones).toBe(false);
		expect(animation.animationState.layers.dataSeries).toBe(false);
	});

	it('setLayerEnabled toggles a layer independently of the others', async () => {
		const animation = await import('./animation');
		animation.setLayerEnabled('audioBars', true);
		expect(animation.animationState.layers.audioBars).toBe(true);
		expect(animation.animationState.layers.morph).toBe(true);
		animation.setLayerEnabled('audioBars', false);
		expect(animation.animationState.layers.audioBars).toBe(false);
		expect(animation.animationState.layers.morph).toBe(true);
	});

	it('pauses when togglePlay is invoked while playing', async () => {
		const animation = await import('./animation');
		animation.togglePlay();
		animation.togglePlay();
		expect(animation.animationState.isPlaying).toBe(false);
		expect(animation.animationState.isPaused).toBe(true);
	});

	it('resumes from paused state on next toggle', async () => {
		const animation = await import('./animation');
		animation.togglePlay();
		animation.togglePlay();
		animation.togglePlay();
		expect(animation.animationState.isPlaying).toBe(true);
		expect(animation.animationState.isPaused).toBe(false);
	});

	it('keeps audio-driver playback running when composition topology changes', async () => {
		const animation = await import('./animation');
		animation.setLayerEnabled('audioBars', true);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(300);
		expect(animation.animationState.isPlaying).toBe(true);

		mockComposition.rings.push({
			id: 'ring-c',
			curveId: 'builtin-2',
			arrivalCurveId: null,
			morphT: 0
		});
		expect(animation.animationState.isPlaying).toBe(true);

		flushNextAnimationFrame(600);
		expect(animation.animationState.isPlaying).toBe(true);
	});

	it('updates progress in loop mode from animated morph value', async () => {
		const animation = await import('./animation');
		animation.setAnimationLoop(true);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(420);

		expect(animation.animationState.progress).toBeCloseTo(0.14, 5);
	});

	it('keeps play/pause functional after changing checkboxes while playing', async () => {
		const animation = await import('./animation');
		animation.togglePlay();

		animation.setAnimationLoop(true);
		animation.setAnimationAlternate(true);

		expect(animation.animationState.isPlaying).toBe(true);
		animation.togglePlay();
		expect(animation.animationState.isPlaying).toBe(false);
		expect(animation.animationState.isPaused).toBe(true);
	});

	it('does not crash when resuming after pause in loop and alternate mode', async () => {
		const animation = await import('./animation');
		animation.setAnimationLoop(true);
		animation.setAnimationAlternate(true);
		animation.togglePlay();
		animation.togglePlay();

		expect(() => animation.togglePlay()).not.toThrow();
		expect(animation.animationState.isPlaying).toBe(true);
		expect(animation.animationState.isPaused).toBe(false);
	});

	it('accepts dataSeries config updates (parked placeholder, not runnable)', async () => {
		const animation = await import('./animation');

		animation.setDataSeriesConfig({
			seriesByRingIndex: {
				0: [0, 1, 0.5]
			}
		});

		expect(animation.animationState.layers.dataSeries).toBe(false);
		expect(animation.animationState.dataSeries.seriesByRingIndex[0]).toEqual([0, 1, 0.5]);
	});
});

describe('animation runtime integration', () => {
	beforeEach(() => {
		vi.resetModules();
		vi.clearAllMocks();
		rafCallbacks.length = 0;
		mockComposition.rings = [
			{ id: 'ring-a', curveId: 'builtin-0', arrivalCurveId: 'builtin-1', morphT: 0 },
			{ id: 'ring-b', curveId: 'builtin-2', arrivalCurveId: null, morphT: 0 }
		];
	});

	it('applies alternate progression to controller progress path', async () => {
		const { requestAnimationFrameMock, cancelAnimationFrameMock } = installRafMock();
		const animation = await import('./animation');

		animation.setAnimationDurationSec(1);
		animation.setAnimationLoop(true);
		animation.setAnimationAlternate(true);
		animation.togglePlay();

		flushNextAnimationFrame(0);
		flushNextAnimationFrame(500);
		expect(animation.animationState.progress).toBeCloseTo(0.5, 5);

		flushNextAnimationFrame(1000);
		expect(animation.animationState.progress).toBeCloseTo(1, 5);

		flushNextAnimationFrame(1500);
		expect(animation.animationState.progress).toBeCloseTo(0.5, 5);

		flushNextAnimationFrame(2000);
		expect(animation.animationState.progress).toBeCloseTo(0, 5);

		void requestAnimationFrameMock;
		void cancelAnimationFrameMock;
		vi.unstubAllGlobals();
	});

	it('audioBars layer does not stop after durationSec elapses', async () => {
		const { requestAnimationFrameMock, cancelAnimationFrameMock } = installRafMock();
		const animation = await import('./animation');
		animation.setLayerEnabled('audioBars', true);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(3000); // default durationSec = 3 s
		expect(animation.animationState.isPlaying).toBe(true);
		void requestAnimationFrameMock;
		void cancelAnimationFrameMock;
		vi.unstubAllGlobals();
	});

	it('elapsedMs increments each frame with an audio layer active', async () => {
		const { requestAnimationFrameMock, cancelAnimationFrameMock } = installRafMock();
		const animation = await import('./animation');
		animation.setLayerEnabled('audioBars', true);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(1200);
		expect(animation.animationState.elapsedMs).toBe(1200);
		void requestAnimationFrameMock;
		void cancelAnimationFrameMock;
		vi.unstubAllGlobals();
	});

	it('elapsedMs resets to 0 when stopAnimation is called', async () => {
		const { requestAnimationFrameMock, cancelAnimationFrameMock } = installRafMock();
		const animation = await import('./animation');
		animation.setLayerEnabled('audioBars', true);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(1500);
		expect(animation.animationState.elapsedMs).toBe(1500);
		animation.stopAnimation();
		expect(animation.animationState.elapsedMs).toBe(0);
		void requestAnimationFrameMock;
		void cancelAnimationFrameMock;
		vi.unstubAllGlobals();
	});

	it('elapsedMs resets to 0 when the bare-clock animation completes naturally', async () => {
		const { requestAnimationFrameMock, cancelAnimationFrameMock } = installRafMock();
		const animation = await import('./animation');
		// no driver layer enabled; default durationSec = 3
		animation.setAnimationLoop(false);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(1000);
		expect(animation.animationState.elapsedMs).toBe(1000);
		flushNextAnimationFrame(3000); // past durationSec — hasCompleted fires
		expect(animation.animationState.isPlaying).toBe(false);
		expect(animation.animationState.elapsedMs).toBe(0);
		void requestAnimationFrameMock;
		void cancelAnimationFrameMock;
		vi.unstubAllGlobals();
	});

	it('toggling a layer mid-play keeps the shared clock running (no elapsed reset)', async () => {
		const { requestAnimationFrameMock, cancelAnimationFrameMock } = installRafMock();
		const animation = await import('./animation');
		animation.setLayerEnabled('audioBars', true);
		animation.togglePlay();
		flushNextAnimationFrame(0);
		flushNextAnimationFrame(10000); // 10 s > durationSec (3 s); audio layer keeps it alive
		expect(animation.animationState.elapsedMs).toBe(10000);
		expect(animation.animationState.isPlaying).toBe(true);

		// Enable another layer mid-play — the shared clock is NOT reset and
		// playback continues (layers are independent; no exclusive-mode switch).
		animation.setLayerEnabled('audioZones', true);
		expect(animation.animationState.elapsedMs).toBe(10000);
		expect(animation.animationState.isPlaying).toBe(true);

		flushNextAnimationFrame(10100);
		expect(animation.animationState.isPlaying).toBe(true);
		void requestAnimationFrameMock;
		void cancelAnimationFrameMock;
		vi.unstubAllGlobals();
	});
});

describe('the clock', () => {
	beforeEach(() => {
		vi.resetModules();
		rafCallbacks.length = 0;
		installRafMock();
		mockComposition.rings = [];
	});
	afterEach(() => vi.unstubAllGlobals());

	/** One second long; every frame is given in seconds. */
	async function clock(set: { loop: boolean; alternate?: boolean; audio?: boolean }) {
		const animation = await import('./animation');
		animation.setAnimationDurationSec(1);
		animation.setAnimationLoop(set.loop);
		animation.setAnimationAlternate(set.alternate ?? false);
		animation.setLayerEnabled('audioBars', set.audio ?? false);
		const state = animation.animationState;
		const at = (sec: number) => {
			flushNextAnimationFrame(sec * 1000);
			return Number(state.progress.toFixed(3));
		};
		return { ...animation, state, at };
	}

	it('starts new projects with Loop on and the return trip off', async () => {
		const { animationState } = await import('./animation');
		expect(animationState).toMatchObject({ loop: true, alternate: false });
	});

	it('without Loop the return trip goes and comes back once, also while the audio goes on', async () => {
		const { togglePlay, at, state } = await clock({ loop: false, alternate: true, audio: true });
		togglePlay();
		at(0);
		expect([0.5, 1, 1.5, 2, 2.5].map(at)).toEqual([0.5, 1, 0.5, 0, 0]);
		expect(state.isPlaying).toBe(true);
	});

	it('the return trip ends exactly at the start', async () => {
		const { togglePlay, at, state } = await clock({ loop: false, alternate: true });
		togglePlay();
		at(0);
		at(1.9);
		at(2.04);
		expect(state).toMatchObject({ isPlaying: false, progress: 0 });
	});

	it('turning Loop off lets the current turn finish', async () => {
		const { togglePlay, setAnimationLoop, at, state } = await clock({ loop: true });
		togglePlay();
		at(0);
		expect(at(2.3)).toBe(0.3);
		setAnimationLoop(false);
		expect(state.progress).toBeCloseTo(0.3, 5);
		expect(at(2.8)).toBe(0.8);
		expect(state.isPlaying).toBe(true);
		expect(at(3.1)).toBe(1);
		expect(state.isPlaying).toBe(false);
	});

	it('turning Loop on past the end starts over', async () => {
		const { togglePlay, setAnimationLoop, at } = await clock({ loop: false, audio: true });
		togglePlay();
		at(0);
		expect(at(2.3)).toBe(1);
		setAnimationLoop(true);
		expect(at(2.4)).toBe(0.1);
	});

	it('the return trip goes on or off from where the playhead is', async () => {
		const { togglePlay, setAnimationAlternate, at } = await clock({ loop: true });
		togglePlay();
		at(0);
		expect(at(1.4)).toBe(0.4);
		setAnimationAlternate(true);
		expect(at(1.5)).toBe(0.5);
		expect(at(2.2)).toBe(0.8);
		setAnimationAlternate(false);
		expect(at(2.3)).toBe(0.9);
	});

	it('Play starts from the playhead, and from 0 when it is at the end', async () => {
		const { togglePlay, scrubTo, stopAnimation, at } = await clock({ loop: false });
		scrubTo(0.7);
		togglePlay();
		expect(at(0)).toBe(0.7);
		expect(at(0.2)).toBe(0.9);
		expect(at(0.5)).toBe(1);
		togglePlay();
		expect(at(1)).toBe(0);
		stopAnimation();
		rafCallbacks.length = 0;
		togglePlay();
		expect(at(2)).toBe(0);
	});

	it('goes on from where the playhead was moved, in pause and while playing', async () => {
		const { togglePlay, scrubTo, at } = await clock({ loop: false });
		togglePlay();
		at(0);
		at(0.1);
		togglePlay();
		scrubTo(0.6);
		rafCallbacks.length = 0;
		togglePlay();
		expect(at(5)).toBe(0.6);
		expect(at(5.1)).toBe(0.7);
		scrubTo(0.2);
		expect(at(5.2)).toBe(0.3);
	});

	it('from a pause with the playhead moved to the end, starts over', async () => {
		for (const loop of [false, true]) {
			const { togglePlay, scrubTo, stopAnimation, at, state } = await clock({ loop });
			togglePlay();
			at(0);
			at(0.3);
			togglePlay();
			scrubTo(1);
			rafCallbacks.length = 0;
			togglePlay();
			expect(at(5)).toBe(0);
			expect(at(5.4)).toBe(0.4);
			expect(state.isPlaying).toBe(true);
			stopAnimation();
			rafCallbacks.length = 0;
		}
	});

	// Undo puts the settings back by itself, without the functions that change them.
	it.each([
		['Loop', { loop: true }, 2.3, 0.3, { loop: false }],
		['the return trip', { loop: true, alternate: true }, 1.3, 0.7, { alternate: false }],
		['the duration', { loop: false }, 0.4, 0.4, { durationSec: 0.2 }]
	])(
		'from a pause goes on from the playhead after an undo of %s',
		async (_, set, sec, at0, undone) => {
			const { togglePlay, at, state } = await clock(set);
			togglePlay();
			at(0);
			expect(at(sec)).toBe(at0);
			togglePlay();
			Object.assign(state, undone);
			rafCallbacks.length = 0;
			togglePlay();
			expect(at(5)).toBe(at0);
			expect(state.isPlaying).toBe(true);
		}
	);

	it('from a pause on the way back goes on back', async () => {
		const { togglePlay, at } = await clock({ loop: false, alternate: true });
		togglePlay();
		at(0);
		expect(at(1.4)).toBe(0.6);
		togglePlay();
		rafCallbacks.length = 0;
		togglePlay();
		expect(at(5)).toBe(0.6);
		expect(at(5.1)).toBe(0.5);
	});

	it('Stop, and a new duration in pause, show the first instant', async () => {
		const { togglePlay, stopAnimation, setAnimationDurationSec, at, state } = await clock({
			loop: false
		});
		const { keyframes, KALEIDO_GLOBAL_ROTATION: ROT } = await import('./keyframes.svelte');
		const { kaleidoscope } = await import('./kaleidoscope.svelte');
		keyframes.addKeyframe(ROT, { time: 0, value: 10 });
		keyframes.addKeyframe(ROT, { time: 1, value: 110 });
		keyframes.setTrackEnabled(ROT, true);
		const half = () => {
			rafCallbacks.length = 0;
			togglePlay();
			at(0);
			at(0.5);
			expect(kaleidoscope.globalRotation).toBeCloseTo(60, 4);
		};
		half();
		stopAnimation();
		expect([state.progress, kaleidoscope.globalRotation]).toEqual([0, 10]);
		half();
		togglePlay();
		setAnimationDurationSec(2);
		expect(state).toMatchObject({ progress: 0, isPlaying: false, isPaused: true });
		expect(kaleidoscope.globalRotation).toBe(10);
	});

	describe('one whole turn, for a video', () => {
		async function turn(set: { loop: boolean; alternate?: boolean; audio?: boolean }) {
			const animation = await clock(set);
			const seen: [number, number][] = [];
			let answer: boolean | null = null;
			const start = (onFrame: () => void = () => {}) => {
				rafCallbacks.length = 0;
				const playing = animation.playTurn((ms) => {
					seen.push([ms, Number(animation.state.progress.toFixed(3))]);
					onFrame();
				});
				return playing.then((whole) => (answer = whole));
			};
			return { ...animation, start, seen, answer: () => answer };
		}

		it.each([
			{ loop: false },
			{ loop: true },
			{ loop: false, audio: true },
			{ loop: true, audio: true }
		])('goes from the first instant to the last, once: $loop, $audio', async (set) => {
			const { start, scrubTo, at, seen, state, turnSec } = await turn(set);
			expect(turnSec()).toBe(1);
			scrubTo(0.6);
			const over = start();
			[3, 3.5, 3.9, 4].forEach(at);
			expect(await over).toBe(true);
			expect(seen.map(([ms, progress]) => [Math.round(ms), progress])).toEqual([
				[0, 0],
				[500, 0.5],
				[900, 0.9]
			]);
			expect(state).toMatchObject({ isPlaying: false, isPaused: false, progress: 0.6 });
		});

		it('with the return trip lasts twice as long', async () => {
			const { start, at, seen, turnSec } = await turn({ loop: true, alternate: true });
			expect(turnSec()).toBe(2);
			const over = start();
			[0, 0.5, 1, 1.5, 2].forEach(at);
			expect(await over).toBe(true);
			expect(seen.map(([, progress]) => progress)).toEqual([0, 0.5, 1, 0.5]);
		});

		it('applies the keyframes before the frame, and those of the playhead after the end', async () => {
			const { start, scrubTo, at } = await turn({ loop: true });
			const { keyframes, KALEIDO_GLOBAL_ROTATION: ROT } = await import('./keyframes.svelte');
			const { kaleidoscope } = await import('./kaleidoscope.svelte');
			keyframes.addKeyframe(ROT, { time: 0, value: 10 });
			keyframes.addKeyframe(ROT, { time: 1, value: 110 });
			keyframes.setTrackEnabled(ROT, true);
			scrubTo(0.8);
			const drawn: number[] = [];
			const over = start(() => drawn.push(Math.round(kaleidoscope.globalRotation)));
			[0, 0.5, 1].forEach(at);
			await over;
			expect(drawn).toEqual([10, 60]);
			expect(kaleidoscope.globalRotation).toBeCloseTo(90, 4);
			keyframes.deleteTrack(ROT);
		});

		it('leaves out a pause', async () => {
			const { start, pauseAnimation, togglePlay, at, seen, answer } = await turn({ loop: true });
			const over = start();
			at(0);
			at(0.4);
			pauseAnimation();
			await Promise.resolve();
			expect(answer()).toBeNull();
			rafCallbacks.length = 0;
			togglePlay();
			[5, 5.5, 5.61].forEach(at);
			expect(await over).toBe(true);
			expect(seen.map(([, progress]) => progress)).toEqual([0, 0.4, 0.4, 0.9]);
		});

		it('shows the first instant, and waits there until the recorder is ready', async () => {
			const { playTurn, scrubTo, stopAnimation, at, state } = await turn({ loop: true });
			scrubTo(0.6);
			rafCallbacks.length = 0;
			const seen: number[] = [];
			let ready!: () => void;
			const waiting = () => new Promise<void>((resolve) => (ready = resolve));
			const over = playTurn((ms) => seen.push(ms), waiting);
			expect(state).toMatchObject({ isPlaying: false, progress: 0 });
			expect(rafCallbacks).toHaveLength(0);
			ready();
			await vi.waitFor(() => expect(state.isPlaying).toBe(true));
			[0, 0.5, 1].forEach(at);
			expect(await over).toBe(true);
			expect(seen).toEqual([0, 500]);
			expect(state.progress).toBe(0.6);

			// Stopped, or failed, before it was ready.
			const stopped = playTurn(() => {}, waiting);
			stopAnimation();
			ready();
			expect(await stopped).toBe(false);
			const failed = playTurn(
				() => {},
				() => Promise.reject(new Error('no recorder'))
			);
			await expect(failed).rejects.toThrow('no recorder');
			expect(state).toMatchObject({ isPlaying: false, progress: 0.6 });
		});

		it('says when it was stopped before, also from its own frame', async () => {
			const { start, stopAnimation, scrubTo, at, state, seen } = await turn({ loop: true });
			scrubTo(0.3);
			const over = start();
			at(0);
			stopAnimation();
			expect(await over).toBe(false);
			expect(state).toMatchObject({ isPlaying: false, progress: 0.3 });

			const again = start(() => stopAnimation());
			at(0);
			expect(await again).toBe(false);
			expect(seen).toHaveLength(2);
			expect(rafCallbacks).toHaveLength(0);
		});

		it('is over with it: Play is Play again', async () => {
			const { start, togglePlay, at, seen, state } = await turn({ loop: true });
			const over = start();
			[0, 1].forEach(at);
			await over;
			rafCallbacks.length = 0;
			togglePlay();
			[0, 0.5, 1.5].forEach(at);
			expect(seen).toHaveLength(1);
			expect(state.isPlaying).toBe(true);
		});
	});
});

describe('kaleidoscope keyframe application', () => {
	beforeEach(() => {
		vi.resetModules();
	});

	it('does nothing when the track is disabled (slider value stands)', async () => {
		const animation = await import('./animation');
		const { keyframes, KALEIDO_GLOBAL_ROTATION: ROT } = await import('./keyframes.svelte');
		const { kaleidoscope, setGlobalRotation } = await import('./kaleidoscope.svelte');
		setGlobalRotation(33);
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		animation.applyKeyframes(0.5);
		expect(kaleidoscope.globalRotation).toBe(33);
	});

	it('applies the sampled rotation when the track is enabled', async () => {
		const animation = await import('./animation');
		const { keyframes, KALEIDO_GLOBAL_ROTATION: ROT } = await import('./keyframes.svelte');
		const { kaleidoscope } = await import('./kaleidoscope.svelte');
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		keyframes.setTrackEnabled(ROT, true);
		animation.applyKeyframes(0.5);
		expect(kaleidoscope.globalRotation).toBeCloseTo(180, 4);
	});

	it('applies multiple armed params at the same progress', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { kaleidoscope } = await import('./kaleidoscope.svelte');
		const SCALE = 'kaleidoscope.scale';
		const TILEROT = 'kaleidoscope.tileRotation';
		keyframes.addKeyframe(SCALE, { time: 0, value: 1 });
		keyframes.addKeyframe(SCALE, { time: 1, value: 3 });
		keyframes.setTrackEnabled(SCALE, true);
		keyframes.addKeyframe(TILEROT, { time: 0, value: 0 });
		keyframes.addKeyframe(TILEROT, { time: 1, value: 100 });
		keyframes.setTrackEnabled(TILEROT, true);
		animation.applyKeyframes(0.5);
		expect(kaleidoscope.scale).toBeCloseTo(2, 4);
		expect(kaleidoscope.tileRotation).toBeCloseTo(50, 4);
	});

	it('leaves an unarmed param at its static value while another is armed', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { kaleidoscope, setOffsetDistance } = await import('./kaleidoscope.svelte');
		const SCALE = 'kaleidoscope.scale';
		setOffsetDistance(0.25); // unarmed
		keyframes.addKeyframe(SCALE, { time: 0, value: 1 });
		keyframes.addKeyframe(SCALE, { time: 1, value: 3 });
		keyframes.setTrackEnabled(SCALE, true);
		animation.applyKeyframes(0.5);
		expect(kaleidoscope.offsetDistance).toBe(0.25);
	});

	it('rounds a discrete (sectors) sample to a valid even value', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { kaleidoscope } = await import('./kaleidoscope.svelte');
		const SECTORS = 'kaleidoscope.sectors';
		keyframes.addKeyframe(SECTORS, { time: 0, value: 8 });
		keyframes.addKeyframe(SECTORS, { time: 1, value: 12 });
		keyframes.setTrackEnabled(SECTORS, true);
		animation.applyKeyframes(0.5); // sample ~10
		expect(kaleidoscope.sectors).toBe(10);
		expect(kaleidoscope.sectors % 2).toBe(0);
	});

	// Characterization (locks the invariant the restructure relies on): audio
	// reactivity is NOT exclusive with the kaleidoscope timeline. Keyframes ride
	// the same clock regardless of which layers drive, so an armed track must still
	// sample and apply even while an audio layer is active.
	it('applies kaleidoscope keyframes even when the audioBars layer is active', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { kaleidoscope } = await import('./kaleidoscope.svelte');
		const SCALE = 'kaleidoscope.scale';
		keyframes.addKeyframe(SCALE, { time: 0, value: 1 });
		keyframes.addKeyframe(SCALE, { time: 1, value: 3 });
		keyframes.setTrackEnabled(SCALE, true);

		animation.setLayerEnabled('audioBars', true);
		animation.applyKeyframes(0.5);

		// Track still samples (not nulled out by the audio layer)...
		expect(keyframes.sampleParam(SCALE, 0.5)).toBeCloseTo(2, 5);
		// ...and the sampled value was applied to the live kaleidoscope param.
		expect(kaleidoscope.scale).toBeCloseTo(2, 5);
	});

	// applyKeyframes now walks every registry, not just the kaleidoscope one: an
	// armed audioBars param must sample and apply through its setter too.
	it('drives an armed audioBars param through applyKeyframes', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const CRESTS = 'audioBars.waveCrests';
		keyframes.addKeyframe(CRESTS, { time: 0, value: 1 });
		keyframes.addKeyframe(CRESTS, { time: 1, value: 8 });
		keyframes.setTrackEnabled(CRESTS, true);

		animation.applyKeyframes(0.5);

		expect(animation.animationState.audioBars.waveCrests).toBeCloseTo(4.5, 1);
	});
});

describe('setAnimationFps', () => {
	it('accepts an allowed frame rate', async () => {
		const animation = await import('./animation');
		animation.setAnimationFps(50);
		expect(animation.animationState.fps).toBe(50);
	});

	it('falls back to 30 for a value outside the allowed set', async () => {
		const animation = await import('./animation');
		animation.setAnimationFps(42);
		expect(animation.animationState.fps).toBe(30);
	});
});

describe('ring morph create/remove (a morph IS keyframes)', () => {
	beforeEach(() => {
		vi.resetModules();
		mockComposition.rings = [
			{ id: 'ring-a', curveId: 'builtin-0', arrivalCurveId: 'builtin-1', morphT: 0 },
			{ id: 'ring-b', curveId: 'builtin-2', arrivalCurveId: null, morphT: 0 }
		];
	});

	it('createRingMorph seeds an armed bezier 0→1 morphT track', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { composition } = await import('./composition');
		const id = `ring.${composition.rings[1].id}.morphT`;
		keyframes.deleteTrack(id);

		animation.createRingMorph(1);

		const track = keyframes.tracks[id];
		expect(track?.enabled).toBe(true);
		const sorted = [...track.keyframes].sort((a, b) => a.time - b.time);
		expect(sorted.map((k) => [k.time, k.value])).toEqual([
			[0, 0],
			[1, 1]
		]);
		expect(sorted[0].interp).toBe('bezier');
	});

	it('removeRingMorph deletes the morphT track', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { composition } = await import('./composition');
		const id = `ring.${composition.rings[1].id}.morphT`;
		animation.createRingMorph(1);
		expect(keyframes.tracks[id]).toBeDefined();

		animation.removeRingMorph(1);
		expect(keyframes.tracks[id]).toBeUndefined();
	});
});

describe('removeRing also deletes the ring tracks', () => {
	beforeEach(() => {
		vi.resetModules();
		mockComposition.rings = [
			{ id: 'ring-a', curveId: 'builtin-0', arrivalCurveId: 'builtin-1', morphT: 0 },
			{ id: 'ring-b', curveId: 'builtin-2', arrivalCurveId: null, morphT: 0 }
		];
	});

	it('drops the removed ring tracks and leaves siblings intact', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const { composition } = await import('./composition');

		const victim = composition.rings[0].id;
		const survivor = composition.rings[1].id;
		keyframes.setTrackEnabled(`ring.${victim}.morphT`, false);
		keyframes.setTrackEnabled(`ring.${survivor}.morphT`, false);

		animation.removeRing(0);

		expect(keyframes.tracks[`ring.${victim}.morphT`]).toBeUndefined();
		expect(keyframes.tracks[`ring.${survivor}.morphT`]).toBeDefined();
		expect(composition.rings.some((r) => r.id === victim)).toBe(false);
	});
});

describe('stillFrameSec', () => {
	beforeEach(() => vi.resetModules());

	it('is the time of the frame on screen, once something is animated and it is not the first', async () => {
		const animation = await import('./animation');
		const { keyframes } = await import('./keyframes.svelte');
		const SCALE = 'kaleidoscope.scale';
		animation.setAnimationDurationSec(3);
		animation.scrubTo(0.4);
		expect(animation.stillFrameSec()).toBeNull();

		keyframes.addKeyframe(SCALE, { time: 0, value: 1 });
		keyframes.addKeyframe(SCALE, { time: 1, value: 3 });
		expect(animation.stillFrameSec()).toBeNull(); // its track is off
		keyframes.setTrackEnabled(SCALE, true);
		expect(animation.stillFrameSec()).toBeCloseTo(1.2, 10);

		animation.scrubTo(0);
		expect(animation.stillFrameSec()).toBeNull();
	});
});

describe('leaveAnimation', () => {
	beforeEach(() => vi.resetModules());
	afterEach(() => vi.unstubAllGlobals());

	it('pauses the timeline where it is', async () => {
		installRafMock();
		const animation = await import('./animation.svelte');
		animation.togglePlay();
		animation.animationState.progress = 0.4;

		animation.leaveAnimation();

		expect(animation.animationState.isPlaying).toBe(false);
		expect(animation.animationState.isPaused).toBe(true);
		expect(animation.animationState.progress).toBe(0.4);
	});

	it('does not mark a stopped timeline as paused', async () => {
		installRafMock();
		const animation = await import('./animation.svelte');

		animation.leaveAnimation();

		expect(animation.animationState.isPaused).toBe(false);
	});
});
