import { fixTrackDurations } from './mp4-header';

/** The files a video can be saved as, the first one being the one to prefer. */
export type VideoFormat = 'mp4' | 'webm';
export const VIDEO_FORMATS: VideoFormat[] = ['mp4', 'webm'];

const MIME_TYPES: Record<VideoFormat, string[]> = {
	// H.264 and AAC only: what QuickTime, Keynote and the social networks open.
	mp4: ['video/mp4;codecs=avc1,mp4a.40.2'],
	webm: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
};

/** The encoder starts late, and what it is given meanwhile can get lost. */
const WARM_UP_MS = 400;
/**
 * On a busy computer it is also some frames behind, and at the stop those are thrown away: a
 * WebM lost up to 9 of its last frames, an MP4 up to 2. Waiting this long, none of 150 did.
 */
const WIND_DOWN_MS = 400;
/** Flat colours with sharp edges: more than the browser's own choice, which blurs them. */
const BITS_PER_PIXEL = 0.15;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function mimeTypeFor(format: VideoFormat): string | null {
	if (typeof MediaRecorder === 'undefined') return null;
	return MIME_TYPES[format].find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

/** What this browser can record from a canvas; empty if nothing. */
export function supportedVideoFormats(): VideoFormat[] {
	if (typeof HTMLCanvasElement === 'undefined') return [];
	if (typeof HTMLCanvasElement.prototype.captureStream !== 'function') return [];
	return VIDEO_FORMATS.filter((format) => mimeTypeFor(format) !== null);
}

export function videoBitrate(size: { width: number; height: number }, fps: number): number {
	return Math.round(size.width * size.height * fps * BITS_PER_PIXEL);
}

export type VideoRecorder = {
	/** Adds what the canvas shows now, at this moment of the video. Throws if it is over. */
	capture(): void;
	/** The time until `resume` is not in the video. */
	pause(): void;
	resume(): void;
	/** The file, a moment later. Rejects if the recording failed, or stopped by itself. */
	finish(): Promise<Blob>;
	/** Stops, and drops what was recorded. */
	cancel(): void;
};

/**
 * Records a canvas, one `capture` at a time, in real time. It resolves when nothing that is
 * captured can get lost any more; the video begins there, with what the canvas shows now.
 */
export async function recordCanvas(options: {
	canvas: HTMLCanvasElement;
	format: VideoFormat;
	fps: number;
	audio: MediaStream | null;
}): Promise<VideoRecorder> {
	const { canvas, format, fps, audio } = options;
	const mimeType = mimeTypeFor(format);
	if (!mimeType) throw new Error(`This browser does not record ${format}`);

	// 0: no frame but the ones asked for.
	const stream = canvas.captureStream(0);
	const [track] = stream.getVideoTracks();
	// Firefox has `requestFrame` on the stream.
	const source = ('requestFrame' in track ? track : stream) as CanvasCaptureMediaStreamTrack;
	for (const sound of audio?.getAudioTracks() ?? []) stream.addTrack(sound);

	const recorder = new MediaRecorder(stream, {
		mimeType,
		videoBitsPerSecond: videoBitrate(canvas, fps)
	});
	const chunks: Blob[] = [];
	let finishing = false;
	const file = new Promise<Blob>((resolve, reject) => {
		recorder.ondataavailable = (e) => chunks.push(e.data);
		recorder.onerror = () => reject(new Error('The recording failed'));
		recorder.onstop = () => {
			if (finishing) resolve(new Blob(chunks, { type: `video/${format}` }));
			else reject(new Error('The recording stopped by itself'));
		};
	});
	file.catch(() => {}); // `finish` says it

	const isOn = () => recorder.state !== 'inactive';
	const end = () => {
		if (isOn()) recorder.stop();
		track.stop(); // the audio is not ours
	};
	const recording: VideoRecorder = {
		capture: () => {
			if (!isOn()) throw new Error('The recording stopped by itself');
			source.requestFrame();
		},
		pause: () => {
			if (isOn()) recorder.pause();
		},
		resume: () => {
			if (isOn()) recorder.resume();
		},
		finish: async () => {
			recording.pause();
			await sleep(WIND_DOWN_MS);
			recording.resume(); // Safari makes an MP4 that is stopped in pause twice as long
			finishing = isOn();
			end();
			return format === 'mp4' ? file.then(fixTrackDurations) : file;
		},
		cancel: end
	};

	recorder.start();
	recording.capture();
	await new Promise(requestAnimationFrame);
	recording.pause();
	await sleep(WARM_UP_MS);
	recording.resume();
	return recording;
}
