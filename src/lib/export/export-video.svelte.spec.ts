import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { flushSync } from 'svelte';
import { previewPresenter } from '$lib/components/preview-presenter.svelte';
import {
	animationState,
	audioSource,
	scrubTo,
	setAnimationAlternate,
	setAnimationDurationSec,
	setAudioSource,
	setVideoFormat,
	stopAnimation,
	togglePlay
} from '$lib/state/animation';
import { exportStatus } from '$lib/state/export-status.svelte';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { keyframes } from '$lib/state/keyframes.svelte';
import { switchLocale } from '$lib/state/locale.svelte';
import { setScreenFormat } from '$lib/state/tela.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import { cancelVideoExport, chosenVideoFormat, exportVideo } from './export-video';
import { readVideo } from './fixtures/read-video';
import { supportedVideoFormats } from './video-recorder';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const [FORMAT] = supportedVideoFormats();

let saved: { name: string; src: string }[] = [];
let unmount: () => void;

beforeEach(() => {
	saved = [];
	switchLocale('en');
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		saved.push({ name: this.download, src: this.href });
	});
	project([ring('a', 'builtin-1', 'builtin-0')]); // first: it undoes everything
	setScreenFormat('post-square');
	setAnimationDurationSec(0.5);
	setVideoFormat('mp4');
	keyframes.addKeyframe('ring.a.morphT', { time: 0, value: 0 });
	keyframes.addKeyframe('ring.a.morphT', { time: 1, value: 1 });
	keyframes.setTrackEnabled('ring.a.morphT', true);

	const canvas = document.createElement('canvas');
	document.body.append(canvas);
	const stop = $effect.root(() => {
		$effect(() => previewPresenter.attach(canvas, () => 'animation'));
	});
	flushSync();
	unmount = () => {
		stop();
		canvas.remove();
	};
	scrubTo(0.6);
});

afterEach(() => {
	stopAnimation();
	unmount();
	vi.restoreAllMocks();
	void setAudioSource('demo');
	vi.unstubAllGlobals();
	Reflect.deleteProperty(document, 'hidden');
	setAnimationAlternate(false);
	setAnimationDurationSec(3);
	for (const { id } of toasts.items) dismissToast(id);
});

function setHidden(hidden: boolean) {
	Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
	document.dispatchEvent(new Event('visibilitychange'));
}

const read = (times: number[] = []) => readVideo({ src: saved[0].src, times, sampleWidth: 54 });
/** The export is running, and past the warm-up. */
const playing = () => vi.waitFor(() => expect(animationState.progress).toBeGreaterThan(0.3));
/** The last frame is drawn, and the file is not saved yet. */
async function turnOver() {
	await playing();
	await vi.waitFor(() => expect(animationState.isPlaying).toBe(false));
}
const microphone = { stop: vi.fn(), onended: null as (() => void) | null };
async function useMicrophone() {
	// Before a click the browser holds the sound back, and a WebM that waits for it stays empty.
	const button = document.createElement('button');
	document.body.append(button);
	await page.elementLocator(button).click();
	button.remove();
	// A real, silent stream: the audio graph refuses anything else.
	const { stream } = new AudioContext().createMediaStreamDestination();
	vi.spyOn(stream, 'getTracks').mockReturnValue([microphone as unknown as MediaStreamTrack]);
	vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockResolvedValue(stream);
	await setAudioSource('mic');
	expect(animationState).toMatchObject({ audioSource: 'mic', audioReady: true });
}
/** Everything is as before the export. */
function expectFree() {
	expect(exportStatus.rendering).toBe(false);
	expect(animationState).toMatchObject({ isPlaying: false, isPaused: false, progress: 0.6 });
}

describe('exportVideo', () => {
	it('saves one whole turn from the first instant, at the size of the tela', async () => {
		const drawn: number[] = [];
		const { videoSurface } = previewPresenter;
		vi.spyOn(previewPresenter, 'videoSurface').mockImplementation((size) => {
			const surface = videoSurface(size);
			const draw = () => {
				drawn.push(animationState.progress);
				surface.draw();
			};
			return { ...surface, draw };
		});
		const progress: number[] = [];
		const watch = setInterval(() => progress.push(exportStatus.progress), 30);
		await Promise.all([exportVideo(), exportVideo()]);
		clearInterval(watch);

		expect(saved.map((s) => s.name)).toEqual([`mark-single-1080x1080.${FORMAT}`]);
		const video = await read();
		expect([video.width, video.height]).toEqual([1080, 1080]);
		expect(video.duration).toBeGreaterThan(0.4);
		expect(video.duration).toBeLessThan(0.65);
		expect(video.sound).toBeNull();
		// 15 frames, and the one the recorder warms up with: it is the first instant too.
		expect(drawn.slice(0, 2)).toEqual([0, 0]);
		expect(drawn.length).toBeGreaterThan(12);
		expect(drawn.length).toBeLessThanOrEqual(16);
		expect(progress).toEqual([...progress].sort((a, b) => a - b));
		expect(progress.at(-1)).toBeGreaterThan(0.7);
		expect(toasts.items.map((t) => t.message)).toEqual([
			`Exported “mark-single-1080x1080.${FORMAT}”`
		]);
		expectFree();
	});

	it('says that the turn is over while the file is being finished', async () => {
		const over = exportVideo();
		await turnOver();
		await vi.waitFor(() => expect(exportStatus).toMatchObject({ rendering: true, progress: 1 }));
		expect(saved).toEqual([]);
		await over;
	});

	it('goes and comes back with the return trip', async () => {
		setAnimationAlternate(true);
		scrubTo(0.6);
		await exportVideo();
		const { duration } = await read();
		expect(duration).toBeGreaterThan(0.9);
		expect(duration).toBeLessThan(1.15);
	});

	it.each([
		['while it gets ready', () => sleep(100)],
		['half way', playing],
		['while the file is being finished', turnOver]
	])('cancelled %s saves nothing', async (_, moment) => {
		const over = exportVideo();
		await moment();
		cancelVideoExport();
		await over;
		expect(saved).toEqual([]);
		expect(toasts.items).toEqual([]);
		expectFree();
	});

	it.each([
		['while it gets ready', () => sleep(100)],
		['half way', playing]
	])('waits for a page hidden %s', async (_, moment) => {
		const over = exportVideo();
		await moment();
		setHidden(true);
		await sleep(700);
		const held = animationState.progress;
		await sleep(100);
		expect(animationState.progress).toBe(held);
		expect(exportStatus.rendering).toBe(true);
		setHidden(false);
		await over;
		const { duration } = await read();
		expect(duration).toBeGreaterThan(0.35);
		expect(duration).toBeLessThan(0.8);
		expectFree();
	});

	it('a microphone that goes away half way leaves nothing locked', async () => {
		await useMicrophone();
		// Late enough for some of its sound to be in the file.
		setAnimationDurationSec(2);
		const over = exportVideo();
		await vi.waitFor(() => expect(animationState.progress).toBeGreaterThan(0.7), 6000);
		microphone.onended?.();
		await over;
		expect(saved).toHaveLength(1);
		expect((await read()).duration).toBeGreaterThan(1.5);
		expectFree();
	});

	it('keeps the size it started with', async () => {
		const over = exportVideo();
		await playing();
		setScreenFormat('story');
		await over;
		const video = await read();
		expect([video.width, video.height]).toEqual([1080, 1080]);
		expect(saved[0].name).toContain('-1080x1080.');
	});

	describe('that goes wrong', () => {
		beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));

		async function expectFailure() {
			await exportVideo();
			expect(saved).toEqual([]);
			expect(toasts.items).toHaveLength(1);
			expect(exportStatus.rendering).toBe(false);
			expectFree();
			togglePlay();
			await vi.waitFor(() => expect(animationState.progress).not.toBe(0.6));
		}

		it('a recorder that does not start', async () => {
			const { isTypeSupported } = MediaRecorder;
			const Broken = function () {
				throw new Error('no encoder');
			};
			vi.stubGlobal('MediaRecorder', Object.assign(Broken, { isTypeSupported }));
			await expectFailure();
		});

		it('an audio that cannot be recorded', async () => {
			await useMicrophone();
			vi.spyOn(audioSource, 'createRecordingStream').mockImplementation(() => {
				throw new Error('no audio');
			});
			await expectFailure();
		});

		it('and says so until the next one', async () => {
			const { videoSurface } = previewPresenter;
			const surface = vi.spyOn(previewPresenter, 'videoSurface').mockImplementation(() => {
				throw new Error('no picture');
			});
			vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
			await exportVideo();
			vi.advanceTimersByTime(3_600_000);
			vi.useRealTimers();
			expect(toasts.items).toHaveLength(1);
			surface.mockImplementation(videoSurface);
			await exportVideo();
			expect(toasts.items.map((t) => t.message)).toEqual([`Exported “${saved[0].name}”`]);
			expect(saved).toHaveLength(1);
		});

		it('a recorder that stops by itself', async () => {
			let inner!: MediaRecorder;
			const Original = MediaRecorder;
			const Watched = function (...args: ConstructorParameters<typeof MediaRecorder>) {
				inner = new Original(...args);
				setTimeout(() => inner.stop(), 550);
				return inner;
			};
			const isTypeSupported = Original.isTypeSupported.bind(Original);
			vi.stubGlobal('MediaRecorder', Object.assign(Watched, { isTypeSupported }));
			await expectFailure();
		});

		it('a frame that cannot be drawn', async () => {
			const { videoSurface } = previewPresenter;
			vi.spyOn(previewPresenter, 'videoSurface').mockImplementation((size) => {
				const surface = videoSurface(size);
				let count = 0;
				const draw = () => {
					if (++count === 3) throw new Error('no picture');
					surface.draw();
				};
				return { ...surface, draw };
			});
			await expectFailure();
		});
	});
});

describe('chosenVideoFormat', () => {
	const only = (...types: string[]) =>
		vi.stubGlobal('MediaRecorder', {
			isTypeSupported: (type: string) => types.some((t) => type.startsWith(t))
		});

	it('is the one asked for, or the one there is', async () => {
		only('video/mp4', 'video/webm');
		setVideoFormat('webm');
		expect(chosenVideoFormat()).toBe('webm');
		only('video/mp4');
		expect(chosenVideoFormat()).toBe('mp4');
		only();
		expect(chosenVideoFormat()).toBeNull();
		await exportVideo();
		expect(exportStatus.rendering).toBe(false);
	});
});
