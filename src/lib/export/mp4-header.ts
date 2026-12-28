type Box = { type: string; start: number; end: number };

/** The boxes an MP4, or one of its boxes, is made of. Stops at the first that does not fit. */
function boxes(view: DataView, start: number, end: number): Box[] {
	const found: Box[] = [];
	for (let at = start; at + 8 <= end; ) {
		const size = view.getUint32(at);
		if (size < 8 || at + size > end) break;
		const type = String.fromCharCode(...[4, 5, 6, 7].map((i) => view.getUint8(at + i)));
		found.push({ type, start: at + 8, end: at + size });
		at += size;
	}
	return found;
}

/** The recorders write the header first, about 1 KB of it. */
const HEAD_BYTES = 65_536;

/**
 * Chrome writes the length of a track in milliseconds where the format wants the track's own
 * unit, in a file whose frames all come later, in fragments. QuickTime and the other Apple
 * players add it to the frames: 8 s would last 8.27, still at the end. Without frames in the
 * header the right length is 0.
 */
export async function fixTrackDurations(file: Blob): Promise<Blob> {
	const head = await file.slice(0, HEAD_BYTES).arrayBuffer();
	const view = new DataView(head);
	const inside = (parents: Box[], type: string) =>
		parents.flatMap((p) => boxes(view, p.start, p.end)).filter((b) => b.type === type);

	const moov = boxes(view, 0, head.byteLength).filter((b) => b.type === 'moov');
	for (const track of inside(moov, 'trak')) {
		const media = inside([track], 'mdia');
		const [header] = inside(media, 'mdhd');
		const [times] = inside(inside(inside(media, 'minf'), 'stbl'), 'stts');
		if (!header || !times || view.getUint32(times.start + 4) > 0) continue;
		if (view.getUint8(header.start) === 1) view.setBigUint64(header.start + 24, 0n);
		else view.setUint32(header.start + 16, 0);
	}
	return new Blob([head, file.slice(HEAD_BYTES)], { type: file.type });
}
