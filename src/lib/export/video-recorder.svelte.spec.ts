import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { readVideo } from './fixtures/read-video';
import {
	recordCanvas,
	supportedVideoFormats,
	videoBitrate,
	type VideoFormat,
	type VideoRecorder
} from './video-recorder';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const FRAME_MS = 1000 / 30;
const BAR = 20;

// The size of a story: on a small canvas the encoder is ready at once, and loses nothing.
const [WIDTH, HEIGHT] = [1080, 1920];

/** A canvas that shows a number, as the place of a black bar. */
function numbered() {
	const canvas = document.createElement('canvas');
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const ctx = canvas.getContext('2d')!;
	const show = (n: number) => {
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		ctx.fillStyle = '#000000';
		ctx.fillRect(n * BAR, 0, BAR, HEIGHT);
	};
	show(0);
	return { canvas, show };
}

/** The number a frame of the file shows. */
function numberIn(rgba: number[]): number {
	const line = Array.from({ length: WIDTH / BAR }, (_, x) => rgba[x * 4]);
	return line.indexOf(Math.min(...line));
}

const read = (file: Blob, looks: number, every = FRAME_MS) =>
	readVideo({
		src: URL.createObjectURL(file),
		times: Array.from({ length: looks }, (_, n) => ((n + 0.5) * every) / 1000),
		sampleWidth: WIDTH / BAR
	});

async function tone() {
	const button = document.createElement('button');
	document.body.append(button);
	await page.elementLocator(button).click(); // sound needs a click
	button.remove();
	const context = new AudioContext();
	await context.resume();
	const oscillator = context.createOscillator();
	const out = context.createMediaStreamDestination();
	oscillator.connect(out);
	oscillator.start();
	return { stream: out.stream, close: () => context.close() };
}

/** The browser's own recorder, inside the one under test. */
function watchRecorder(): () => MediaRecorder | null {
	let inner: MediaRecorder | null = null;
	const Original = window.MediaRecorder;
	const Watched = function (...args: ConstructorParameters<typeof MediaRecorder>) {
		return (inner = new Original(...args));
	};
	Watched.isTypeSupported = Original.isTypeSupported.bind(Original);
	vi.stubGlobal('MediaRecorder', Watched);
	return () => inner;
}

async function play(
	recorder: VideoRecorder,
	show: (n: number) => void,
	frames: number,
	at: (n: number) => Promise<void> | void = () => {}
) {
	for (let n = 0; n < frames; n++) {
		await at(n);
		show(n);
		recorder.capture();
		await sleep(FRAME_MS);
	}
}

describe('recordCanvas', () => {
	const formats: VideoFormat[] = supportedVideoFormats();

	it('has something to record with here', () => {
		expect(formats).toContain('webm');
	});

	it.each(formats.flatMap((format) => [true, false].map((sound) => ({ format, sound }))))(
		'loses no frame at the start ($format, sound: $sound)',
		async ({ format, sound }) => {
			const { canvas, show } = numbered();
			const audio = sound ? await tone() : null;
			const recorder = await recordCanvas({
				canvas,
				format,
				fps: 30,
				audio: audio?.stream ?? null
			});
			await play(recorder, show, 15);
			const file = await recorder.finish();
			expect(file.type).toBe(`video/${format}`);
			// Four looks at each frame: on a busy computer one comes late, and stays less.
			const video = await read(file, 24, FRAME_MS / 4);
			expect([video.width, video.height]).toEqual([WIDTH, HEIGHT]);
			const shown = video.frames.map(numberIn);
			expect(shown[0]).toBe(0);
			expect(shown.at(-1)).toBeGreaterThan(2);
			expect(Math.max(...shown.slice(1).map((n, i) => n - shown[i]))).toBe(1);
			expect(video.duration).toBeGreaterThan(0.45);
			expect(video.duration).toBeLessThan(0.75);
			if (sound) expect(video.sound!.peak).toBeGreaterThan(0.5);
			else expect(video.sound).toBeNull();
			await audio?.close();
		}
	);

	// Chrome loses the first 8 frames of an MP4 with sound otherwise; the Chromium of the tests
	// does not, so here only the wait can be checked.
	it('gives the encoder time to start, out of the video', async () => {
		const inner = watchRecorder();
		const { canvas } = numbered();
		const from = performance.now();
		const ready = recordCanvas({ canvas, format: 'webm', fps: 30, audio: null });
		await sleep(200);
		expect(inner()!.state).toBe('paused');
		const recorder = await ready;
		expect(performance.now() - from).toBeGreaterThanOrEqual(400);
		expect(inner()!.state).toBe('recording');
		recorder.cancel();
	});

	// On a busy computer the encoder is some frames behind, and what it has not done yet when it
	// stops is lost. Here it keeps up, so only the wait can be checked.
	it('gives the encoder time to finish, out of the video', async () => {
		const inner = watchRecorder();
		const { canvas, show } = numbered();
		const recorder = await recordCanvas({ canvas, format: 'webm', fps: 30, audio: null });
		await play(recorder, show, 15);
		const native = inner()!;
		const stop = native.stop.bind(native);
		const stateAtStop: string[] = [];
		native.stop = () => {
			stateAtStop.push(native.state);
			stop();
		};
		const from = performance.now();
		const ready = recorder.finish();
		await sleep(200);
		expect(native.state).toBe('paused');
		const file = await ready;
		expect(performance.now() - from).toBeGreaterThanOrEqual(400);
		// Safari makes an MP4 that is stopped in pause twice as long.
		expect(stateAtStop).toEqual(['recording']);
		expect((await read(file, 1)).duration).toBeLessThan(0.75);
	});

	it('leaves a pause out of the file', async () => {
		const { canvas, show } = numbered();
		const recorder = await recordCanvas({ canvas, format: 'webm', fps: 30, audio: null });
		await play(recorder, show, 15, async (n) => {
			if (n !== 7) return;
			recorder.pause();
			await sleep(600);
			recorder.resume();
		});
		const video = await read(await recorder.finish(), 1);
		expect(video.duration).toBeGreaterThan(0.4);
		expect(video.duration).toBeLessThan(0.8);
	});

	it('when cancelled leaves the audio on, and does nothing more', async () => {
		const { canvas, show } = numbered();
		const audio = await tone();
		const recorder = await recordCanvas({
			canvas,
			format: 'webm',
			fps: 30,
			audio: audio.stream
		});
		await play(recorder, show, 2);
		recorder.cancel();
		recorder.cancel();
		recorder.pause();
		recorder.resume();
		expect(audio.stream.getAudioTracks()[0].readyState).toBe('live');
		await audio.close();
	});

	const withMp4 = it.skipIf(!formats.includes('mp4'));
	withMp4('writes no wrong length in an MP4: Apple players would add it to the video', async () => {
		const { canvas, show } = numbered();
		const recorder = await recordCanvas({ canvas, format: 'mp4', fps: 30, audio: null });
		for (let n = 1; n < 10; n++) {
			show(n);
			recorder.capture();
			await sleep(FRAME_MS);
		}
		const bytes = await (await recorder.finish()).arrayBuffer();
		const at = new TextDecoder('latin1').decode(bytes).indexOf('mdhd') + 4;
		expect(at).toBeGreaterThan(4);
		const view = new DataView(bytes);
		const length = view.getUint8(at) ? view.getBigUint64(at + 24) : view.getUint32(at + 16);
		expect(Number(length)).toBe(0);
	});

	it('says so when the recorder stops by itself', async () => {
		const inner = watchRecorder();
		const { canvas, show } = numbered();
		const recorder = await recordCanvas({ canvas, format: 'webm', fps: 30, audio: null });
		await play(recorder, show, 2);
		inner()!.stop();
		await sleep(50);
		expect(() => recorder.capture()).toThrow();
		await expect(recorder.finish()).rejects.toThrow();
	});

	it('does not start in a format the browser does not record', async () => {
		vi.stubGlobal('MediaRecorder', { isTypeSupported: () => false });
		const { canvas } = numbered();
		await expect(recordCanvas({ canvas, format: 'mp4', fps: 30, audio: null })).rejects.toThrow();
	});
});

describe('supportedVideoFormats', () => {
	const only = (accepts: (type: string) => boolean) =>
		vi.stubGlobal('MediaRecorder', { isTypeSupported: accepts });

	it('puts MP4 first', () => {
		only(() => true);
		expect(supportedVideoFormats()).toEqual(['mp4', 'webm']);
	});

	it('leaves out an MP4 that would not open everywhere', () => {
		only((type) => !type.includes('avc1') || !type.includes('mp4a'));
		expect(supportedVideoFormats()).toEqual(['webm']);
	});

	it('takes any WebM there is', () => {
		only((type) => type === 'video/webm');
		expect(supportedVideoFormats()).toEqual(['webm']);
	});

	it('is empty where a canvas cannot be recorded', () => {
		vi.stubGlobal('MediaRecorder', undefined);
		expect(supportedVideoFormats()).toEqual([]);
		vi.unstubAllGlobals();
		const { captureStream } = HTMLCanvasElement.prototype;
		Reflect.deleteProperty(HTMLCanvasElement.prototype, 'captureStream');
		expect(supportedVideoFormats()).toEqual([]);
		HTMLCanvasElement.prototype.captureStream = captureStream;
	});
});

it('gives every frame the same share of the file, whatever the size', () => {
	expect(videoBitrate({ width: 1080, height: 1920 }, 30)).toBe(9_331_200);
	expect(videoBitrate({ width: 1080, height: 1920 }, 60)).toBe(18_662_400);
});

afterEach(() => vi.unstubAllGlobals());
