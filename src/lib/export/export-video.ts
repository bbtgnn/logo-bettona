import { previewPresenter, type VideoSurface } from '$lib/components/preview-presenter.svelte';
import { m } from '$lib/paraglide/messages';
import {
	animationState,
	getExportAudioStream,
	pauseAnimation,
	playTurn,
	stopAnimation,
	togglePlay,
	turnSec
} from '$lib/state/animation';
import { exportStatus } from '$lib/state/export-status.svelte';
import { telaVideoSize } from '$lib/state/tela.svelte';
import { dismissToast, showToast } from '$lib/state/toasts.svelte';
import {
	recordCanvas,
	supportedVideoFormats,
	type VideoFormat,
	type VideoRecorder
} from './video-recorder';

/** A screen's frames come a little early or late: less than this is on time. */
const JITTER_MS = 4;
/** Safari reads a download after the click. */
const KEEP_FILE_MS = 10_000;

/** The format a video comes out in: the one asked for, else one this browser records, if any. */
export function chosenVideoFormat(): VideoFormat | null {
	const formats = supportedVideoFormats();
	return formats.find((f) => f === animationState.videoFormat) ?? formats[0] ?? null;
}

function save(file: Blob, name: string): void {
	const link = document.createElement('a');
	link.href = URL.createObjectURL(file);
	link.download = name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), KEEP_FILE_MS);
}

function pageShown(): Promise<void> {
	if (!document.hidden) return Promise.resolve();
	return new Promise((resolve) =>
		document.addEventListener('visibilitychange', () => resolve(), { once: true })
	);
}

let failureNotice = -1;
/** What stops the recording that goes on now. */
let cancel = stopAnimation;

/**
 * Records one whole turn of the animation, with its audio, and saves the file. It takes as
 * long as the video; `exportStatus` follows it. A failure is said in a notice, which waits for
 * whoever went away meanwhile.
 */
export async function exportVideo(): Promise<void> {
	const format = chosenVideoFormat();
	if (exportStatus.rendering || !format) return;
	exportStatus.rendering = true;
	exportStatus.progress = 0;
	cancel = stopAnimation;
	dismissToast(failureNotice);

	// All read once: another tab can change the tela meanwhile.
	const size = telaVideoSize();
	const { fps } = animationState;
	const durationMs = turnSec() * 1000;
	const lastFrame = Math.max(1, Math.round((durationMs * fps) / 1000)) - 1;

	let surface: VideoSurface | null = null;
	let recorder: VideoRecorder | null = null;
	let audio: ReturnType<typeof getExportAudioStream> = null;

	async function getReady() {
		surface = previewPresenter.videoSurface(size);
		surface.draw();
		recorder = await recordCanvas({
			canvas: surface.canvas,
			format: format!,
			fps,
			audio: audio?.stream ?? null
		});
		// A hidden page draws nothing: what it shows would be recorded as a still picture.
		recorder.pause();
		await pageShown();
		recorder.resume();
	}
	function onVisibilityChange() {
		if (document.hidden && animationState.isPlaying) {
			recorder?.pause();
			pauseAnimation();
		} else if (!document.hidden && animationState.isPaused) {
			recorder?.resume();
			togglePlay();
		}
	}

	let shown = -1;
	let failure: unknown = null;
	function onFrame(elapsedMs: number) {
		exportStatus.progress = elapsedMs / durationMs;
		const frame = Math.min(lastFrame, Math.floor(((elapsedMs + JITTER_MS) * fps) / 1000));
		if (frame === shown) return;
		shown = frame;
		try {
			surface!.draw();
			recorder!.capture();
		} catch (e) {
			failure = e;
			stopAnimation();
		}
	}

	document.addEventListener('visibilitychange', onVisibilityChange);
	try {
		audio = getExportAudioStream();
		const whole = await playTurn(onFrame, getReady);
		if (failure) throw failure;
		if (whole) {
			// The turn is over, and the playhead back in its place: only the file is left to drop.
			let wanted = true;
			cancel = () => (wanted = false);
			const file = await recorder!.finish();
			if (wanted) save(file, `animation.${format}`);
		}
	} catch (e) {
		console.error(e);
		failureNotice = showToast({ message: m.export_video_failed(), durationMs: null });
	} finally {
		// First: whatever goes wrong below, the page is free.
		exportStatus.rendering = false;
		document.removeEventListener('visibilitychange', onVisibilityChange);
		(recorder as VideoRecorder | null)?.cancel();
		(surface as VideoSurface | null)?.dispose();
		audio?.dispose();
	}
}

/** Stops the recording: nothing is saved. */
export function cancelVideoExport(): void {
	if (exportStatus.rendering) cancel();
}
