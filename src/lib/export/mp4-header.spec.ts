import { describe, expect, it } from 'vitest';
import { fixTrackDurations } from './mp4-header';

const u32 = (...values: number[]) =>
	values.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
const box = (type: string, ...content: number[][]): number[] => {
	const inside = content.flat();
	return [...u32(8 + inside.length), ...[...type].map((c) => c.charCodeAt(0)), ...inside];
};

/** Version 1 has times of 64 bits, version 0 of 32. */
const mdhd = (version: 0 | 1, duration: number) =>
	version
		? box('mdhd', u32(1 << 24, 0, 7, 0, 7, 30000, 0, duration, 0))
		: box('mdhd', u32(0, 7, 7, 30000, duration, 0));
/** `samples`: those listed in the header, none when they all are in the fragments. */
const track = (header: number[], samples: number) =>
	box(
		'trak',
		box('tkhd', u32(1, 2, 3)),
		box(
			'mdia',
			header,
			box(
				'minf',
				box('stbl', box('stts', u32(0, samples ? 1 : 0, ...(samples ? [samples, 1000] : []))))
			)
		)
	);
const file = (...tracks: number[][]) => [
	...box('ftyp', u32(1, 2)),
	...box('moov', box('mvhd', u32(9, 9)), ...tracks),
	...box('moof', u32(5)),
	...box(
		'mdat',
		Array.from({ length: 70_000 }, (_, i) => i & 255)
	)
];

async function fixed(bytes: number[]) {
	const blob = new Blob([new Uint8Array(bytes)], { type: 'video/mp4' });
	const out = await fixTrackDurations(blob);
	expect(out.type).toBe('video/mp4');
	return Buffer.from(await out.arrayBuffer());
}
const same = (out: Buffer, bytes: number[]) => out.equals(Buffer.from(bytes));

describe('fixTrackDurations', () => {
	it('clears the length of the tracks whose frames are all in the fragments', async () => {
		const out = await fixed(file(track(mdhd(1, 7996), 0), track(mdhd(0, 8033), 0)));
		expect(same(out, file(track(mdhd(1, 0), 0), track(mdhd(0, 0), 0)))).toBe(true);
	});

	it('leaves a track that lists its frames as it is', async () => {
		const bytes = file(track(mdhd(1, 240_000), 240));
		expect(same(await fixed(bytes), bytes)).toBe(true);
	});

	it.each([
		['empty', []],
		['cut', file(track(mdhd(1, 7996), 0)).slice(0, 60)],
		['not an MP4', Array.from({ length: 300 }, (_, i) => (i * 7) & 255)],
		['with a box of no size', [...u32(0), ...box('moov')]]
	])('leaves a file that is %s as it is', async (_, bytes) => {
		expect(same(await fixed(bytes), bytes)).toBe(true);
	});
});
