import { expect, it } from 'vitest';
import { recordCanvas } from './video-recorder';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const [WIDTH, HEIGHT, BAR] = [1080, 1920, 20];

/** How many frames an MP4 holds: the samples of its fragments. */
async function framesIn(file: Blob): Promise<number> {
	const bytes = await file.arrayBuffer();
	const text = new TextDecoder('latin1').decode(bytes);
	const view = new DataView(bytes);
	let sum = 0;
	for (let at = text.indexOf('trun'); at > -1; at = text.indexOf('trun', at + 4))
		sum += view.getUint32(at + 8);
	return sum;
}

it.each(['at once', 'with the wait'])(
	'PROBE %s',
	async (how) => {
		const Original = window.MediaRecorder;
		let inner!: MediaRecorder;
		const Mp4 = function (stream: MediaStream, options: MediaRecorderOptions) {
			return (inner = new Original(stream, { ...options, mimeType: 'video/mp4;codecs=avc1' }));
		};
		Mp4.isTypeSupported = Original.isTypeSupported.bind(Original);
		const found: string[] = [];
		for (let i = 0; i < 10; i++) {
			const canvas = document.createElement('canvas');
			[canvas.width, canvas.height] = [WIDTH, HEIGHT];
			const ctx = canvas.getContext('2d')!;
			const show = (n: number) => {
				ctx.fillStyle = '#ffffff';
				ctx.fillRect(0, 0, WIDTH, HEIGHT);
				ctx.fillStyle = '#000000';
				ctx.fillRect(n * BAR, 0, BAR, HEIGHT);
			};
			show(0);
			window.MediaRecorder = Mp4 as never;
			const recorder = await recordCanvas({ canvas, format: 'webm', fps: 30, audio: null });
			window.MediaRecorder = Original;
			for (let n = 0; n < 15; n++) {
				show(n);
				recorder.capture();
				await sleep(1000 / 30);
			}
			let file: Blob;
			if (how === 'at once') {
				const chunks: Blob[] = [];
				const over = new Promise((resolve) => inner.addEventListener('stop', resolve));
				inner.addEventListener('dataavailable', (e) => chunks.push(e.data));
				inner.stop();
				await over;
				file = new Blob(chunks);
			} else file = await recorder.finish();
			found.push(`${await framesIn(file)}`);
		}
		expect(`mp4 ${how}: ${found.join(' ')}`).toBe('');
	},
	120_000
);
