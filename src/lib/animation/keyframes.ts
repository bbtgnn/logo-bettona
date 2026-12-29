export type Interp = 'linear' | 'bezier' | 'hold';
export type Handle = { dx: number; dy: number };
export type Keyframe = {
	id: string;
	time: number;
	value: number;
	interp: Interp;
	handleOut: Handle;
	handleIn: Handle;
};
export type Track = {
	paramId: string;
	enabled: boolean;
	keyframes: Keyframe[];
	inPoint?: number;
	outPoint?: number;
};

export const EASY_EASE_OUT: Handle = { dx: 1 / 3, dy: 0 };
export const EASY_EASE_IN: Handle = { dx: -1 / 3, dy: 0 };

export function clamp01(n: number): number {
	if (!Number.isFinite(n)) return 0;
	return Math.max(0, Math.min(1, n));
}

export function sortKeyframes(kfs: Keyframe[]): Keyframe[] {
	return [...kfs].sort((a, b) => a.time - b.time);
}

const INTERPS: readonly Interp[] = ['linear', 'bezier', 'hold'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

function toHandle(value: unknown, fallback: Handle): Handle {
	if (isPlainObject(value) && isFiniteNumber(value.dx) && isFiniteNumber(value.dy)) {
		return { dx: value.dx, dy: value.dy };
	}
	return { ...fallback };
}

/**
 * Turns saved (possibly hand-edited or corrupt) tracks into valid ones: entries that
 * are not objects and keyframes without a finite time/value are dropped, the rest is
 * repaired (time clamped, unknown interpolation → linear, malformed handles → the
 * defaults, missing or duplicate ids → `makeId()`, so keyed lists never see a
 * duplicate), and in/out points are kept only when numeric, clamped and ordered.
 */
export function normalizeTracks(value: unknown, makeId: () => string): Record<string, Track> {
	if (!isPlainObject(value)) return {};
	const tracks: Record<string, Track> = {};
	for (const [paramId, raw] of Object.entries(value)) {
		if (!isPlainObject(raw)) continue;
		const usedIds = new Set<string>();
		const keyframes: Keyframe[] = [];
		for (const k of Array.isArray(raw.keyframes) ? raw.keyframes : []) {
			if (!isPlainObject(k) || !isFiniteNumber(k.time) || !isFiniteNumber(k.value)) continue;
			const id =
				typeof k.id === 'string' && k.id.length > 0 && !usedIds.has(k.id) ? k.id : makeId();
			usedIds.add(id);
			keyframes.push({
				id,
				time: clamp01(k.time),
				value: k.value,
				interp: INTERPS.includes(k.interp as Interp) ? (k.interp as Interp) : 'linear',
				handleOut: toHandle(k.handleOut, EASY_EASE_OUT),
				handleIn: toHandle(k.handleIn, EASY_EASE_IN)
			});
		}
		const track: Track = {
			paramId,
			enabled: raw.enabled === true,
			keyframes: sortKeyframes(keyframes)
		};
		if (isFiniteNumber(raw.inPoint)) track.inPoint = clamp01(raw.inPoint);
		if (isFiniteNumber(raw.outPoint)) {
			const out = clamp01(raw.outPoint);
			track.outPoint = track.inPoint !== undefined ? Math.max(out, track.inPoint) : out;
		}
		tracks[paramId] = track;
	}
	return tracks;
}

function lerp(a: number, b: number, u: number): number {
	return a + (b - a) * u;
}

function cubic(p0: number, p1: number, p2: number, p3: number, u: number): number {
	const v = 1 - u;
	return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
}

type Place = { time: number; value: number };

/** Where the outgoing handle of `a` pulls the curve towards `b`: see `sampleBezierSegment`. */
export function handlePoint(a: Keyframe, b: Keyframe): Place {
	return {
		time: lerp(a.time, b.time, clamp01(a.handleOut.dx)),
		value: lerp(a.value, b.value, a.handleOut.dy)
	};
}

/**
 * The outgoing handle of `a` that pulls the curve there on its way to `b`. Between two equal
 * values its height has no effect, and stays as it is.
 */
export function handleTowards(a: Keyframe, b: Keyframe, at: Place): Handle {
	const span = b.time - a.time;
	if (span <= 0) return { ...a.handleOut };
	const rise = b.value - a.value;
	return {
		dx: clamp01((at.time - a.time) / span),
		dy: rise !== 0 ? (at.value - a.value) / rise : a.handleOut.dy
	};
}

export function sampleBezierSegment(a: Keyframe, b: Keyframe, t: number): number {
	const span = b.time - a.time;
	if (span <= 0) return b.value;
	const dv = b.value - a.value;

	const outDx = Math.max(0, Math.min(1, a.handleOut.dx));
	const inDx = Math.max(-1, Math.min(0, b.handleIn.dx));

	const x0 = a.time;
	const x1 = a.time + outDx * span;
	const x2 = b.time + inDx * span;
	const x3 = b.time;

	const y0 = a.value;
	const y1 = a.value + a.handleOut.dy * dv;
	const y2 = b.value + b.handleIn.dy * dv;
	const y3 = b.value;

	if (t <= a.time) return a.value;
	if (t >= b.time) return b.value;

	// Bisection solve X(u) = t (X is monotonic given the dx clamps above).
	let lo = 0;
	let hi = 1;
	let u = (t - a.time) / span;
	for (let i = 0; i < 40; i++) {
		const x = cubic(x0, x1, x2, x3, u);
		if (Math.abs(x - t) < 1e-7) break;
		if (x < t) lo = u;
		else hi = u;
		u = (lo + hi) / 2;
	}
	return cubic(y0, y1, y2, y3, u);
}

function sampleSegment(a: Keyframe, b: Keyframe, t: number): number {
	if (a.interp === 'hold') return t >= b.time ? b.value : a.value;
	if (a.interp === 'bezier') return sampleBezierSegment(a, b, t);
	const span = b.time - a.time;
	const u = span <= 0 ? 1 : (t - a.time) / span;
	return lerp(a.value, b.value, u);
}

export function sampleTrack(track: Track, t: number): number | null {
	if (track.inPoint != null && t < track.inPoint) return null;
	if (track.outPoint != null && t > track.outPoint) return null;
	const kfs = sortKeyframes(track.keyframes);
	if (kfs.length === 0) return null;
	if (kfs.length === 1) return kfs[0].value;
	// Upper edge is checked first so that keyframes sharing the same time resolve
	// to the later value (spec: "equal times → step to the later value").
	if (t >= kfs[kfs.length - 1].time) return kfs[kfs.length - 1].value;
	if (t <= kfs[0].time) return kfs[0].value;
	for (let i = 0; i < kfs.length - 1; i++) {
		const a = kfs[i];
		const b = kfs[i + 1];
		if (t >= a.time && t <= b.time) return sampleSegment(a, b, t);
	}
	return kfs[kfs.length - 1].value;
}
