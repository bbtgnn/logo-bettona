export type VideoReading = {
	width: number;
	height: number;
	duration: number;
	/** The audio inside, or null without any. */
	sound: { seconds: number; peak: number } | null;
	/** What the video shows at each of `times`: RGBA, reduced to `sampleWidth`. */
	frames: number[][];
	sampleHeight: number;
};

/**
 * Opens a recorded file as a player would. Everything it needs is inside: the e2e tests run
 * it in the page.
 */
export async function readVideo(input: {
	src: string;
	times: number[];
	sampleWidth: number;
}): Promise<VideoReading> {
	const video = document.createElement('video');
	video.muted = true;
	const ready = new Promise((resolve, reject) => {
		video.onloadeddata = resolve;
		video.onerror = () => reject(new Error(`The file does not open: ${video.error?.message}`));
	});
	video.src = input.src;
	await ready;

	const canvas = document.createElement('canvas');
	canvas.width = input.sampleWidth;
	canvas.height = Math.round((input.sampleWidth * video.videoHeight) / video.videoWidth);
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.imageSmoothingQuality = 'high';
	const frames: number[][] = [];
	for (const time of input.times) {
		const moved = new Promise((resolve) => (video.onseeked = resolve));
		video.currentTime = time;
		await moved;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
		frames.push(Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data));
	}

	const bytes = await (await fetch(input.src)).arrayBuffer();
	const audio = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes).catch(() => null);
	const peak = audio?.getChannelData(0).reduce((max, v) => Math.max(max, Math.abs(v)), 0) ?? 0;
	return {
		width: video.videoWidth,
		height: video.videoHeight,
		duration: video.duration,
		sound: audio && { seconds: audio.duration, peak },
		frames,
		sampleHeight: canvas.height
	};
}
