import { expect, it } from 'vitest';
import { recordCanvas } from './video-recorder';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const [WIDTH, HEIGHT, BAR, RUNS] = [1080, 1920, 20, 10];

/** When each frame inside a WebM is shown, in ms: read from the file, not from a player. */
async function timesIn(file: Blob): Promise<number[]> {
	const b = new Uint8Array(await file.arrayBuffer());
	const times: number[] = [];
	let at = 0;
	let cluster = 0;
	const number = (keep: boolean) => {
		let n = 1;
		while (n < 9 && !(b[at] & (0x80 >> (n - 1)))) n++;
		let value = keep ? b[at] : b[at] & (0xff >> n);
		let unknown = (b[at] & (0xff >> n)) === 0xff >> n;
		for (let i = 1; i < n; i++) {
			value = value * 256 + b[at + i];
			unknown &&= b[at + i] === 0xff;
		}
		at += n;
		return { value, unknown };
	};
	while (at < b.length) {
		const id = number(true).value;
		const size = number(false);
		if (id === 0x18538067 || id === 0x1f43b675 || id === 0xa0) continue; // look inside
		if (size.unknown) throw new Error(`size of ${id.toString(16)}`);
		if (id === 0xe7) cluster = b.slice(at, at + size.value).reduce((sum, x) => sum * 256 + x, 0);
		if (id === 0xa3 || id === 0xa1) times.push(cluster + ((b[at + 1] << 24) >> 16) + b[at + 2]);
		at += size.value;
	}
	return times;
}

const cases = [0, 400].map((wait) => ({ format: 'webm' as const, wait }));
it.each(cases)(
	'PROBE $format $wait',
	async ({ format, wait }) => {
		const found: string[] = [];
		for (let i = 0; i < RUNS; i++) {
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
			const recorder = await recordCanvas({ canvas, format, fps: 30, audio: null });
			const from = performance.now();
			for (let n = 0; n < 15; n++) {
				show(n);
				recorder.capture();
				await sleep(1000 / 30);
			}
			const over = performance.now() - from;
			if (wait) {
				recorder.pause();
				await sleep(wait);
			}
			const times = await timesIn(await recorder.finish());
			found.push(`${times.length} (${times[0]}, ${times[1]} … ${times.at(-1)} of ${Math.round(over)})`);
		}
		expect(`${format}, waits ${wait} ms: ${found.join(', ')}`).toBe('');
	},
	120_000
);
