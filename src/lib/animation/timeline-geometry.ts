import { clamp01 } from './keyframes';

export function xFromTime(t: number, width: number): number {
	return clamp01(t) * width;
}

/** A normalized time as a share of its lane, for CSS: 0.25 → `25%`. Kept inside the lane. */
export function percentOf(t: number): string {
	return `${clamp01(t) * 100}%`;
}

export function timeFromX(x: number, width: number): number {
	if (!Number.isFinite(width) || width <= 0) return 0;
	return clamp01(x / width);
}

export function yFromValue(value: number, min: number, max: number, height: number): number {
	const span = max - min || 1;
	const frac = (value - min) / span;
	return height - clamp01(frac) * height;
}

export function valueFromY(y: number, min: number, max: number, height: number): number {
	if (!Number.isFinite(height) || height <= 0) return min;
	const frac = 1 - clamp01(y / height);
	return min + frac * (max - min);
}

/**
 * Snaps a normalized playhead progress to the nearest frame boundary for the given
 * duration and frame rate. Frames span the whole duration (`fps * durationSec`); the
 * result is re-normalized to 0..1. Used for Shift-scrubbing on the ruler.
 */
export function snapProgressToFps(progress: number, durationSec: number, fps: number): number {
	const frames = Math.max(1, Math.round(fps * Math.max(0.1, durationSec)));
	const snappedFrame = Math.round(clamp01(progress) * frames);
	return clamp01(snappedFrame / frames);
}

/**
 * The progress this many frames away, within the duration. From between two frames, where a
 * drag may leave it, the first step goes to the next frame in that direction.
 */
export function moveByFrames(
	progress: number,
	frames: number,
	durationSec: number,
	fps: number
): number {
	const total = Math.max(1, Math.round(fps * Math.max(0.1, durationSec)));
	const exact = clamp01(progress) * total;
	const nearest = Math.round(exact);
	const onFrame = Math.abs(exact - nearest) < 1e-6; // the noise of the division
	const from = onFrame ? nearest : frames > 0 ? Math.floor(exact) : Math.ceil(exact);
	return clamp01((from + frames) / total);
}

/** Where a key of a slider brings a place in the timeline (see `slideOf`). */
export function slideByFrames(
	progress: number,
	slide: number | 'start' | 'end',
	durationSec: number,
	fps: number
): number {
	if (slide === 'start') return 0;
	if (slide === 'end') return 1;
	return moveByFrames(progress, slide, durationSec, fps);
}

const RULER_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];

/**
 * The seconds a ruler this wide has room to label, `minGap` pixels apart: from 0, at a round
 * step, to the duration, which is always there.
 */
export function rulerMarks(durationSec: number, width: number, minGap = 40): number[] {
	const gap = width > 0 ? (minGap / width) * durationSec : Infinity;
	if (gap >= durationSec) return [0, durationSec];
	let step = RULER_STEPS.find((s) => s >= gap) ?? RULER_STEPS[RULER_STEPS.length - 1];
	while (step < gap) step *= 2;
	const marks: number[] = [];
	for (let s = 0; durationSec - s >= gap; s += step) marks.push(s);
	return [...marks, durationSec];
}

export function formatSeconds(sec: number): string {
	const r = Math.round(sec * 10) / 10;
	return (Number.isInteger(r) ? String(r) : r.toFixed(1)) + 's';
}

/** Whole minutes and seconds: 151 → `2:31`. */
export function formatMinutes(seconds: number): string {
	const total = Math.floor(seconds);
	return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Normalizes an fps to a positive integer; falls back to 30 for bad input. */
function safeFps(fps: number): number {
	return Number.isFinite(fps) && fps > 0 ? Math.round(fps) : 30;
}

/**
 * Formats seconds as After-Effects-style `m:ss:ff`, where `ff` is the frame
 * number (0..fps-1) at the given frame rate. Negative/non-finite → `0:00:00`.
 */
export function formatTimecode(sec: number, fps: number): string {
	const f = safeFps(fps);
	const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
	// Round to whole frames first so carrying rolls seconds and minutes correctly.
	const totalFrames = Math.round(safe * f);
	const ff = totalFrames % f;
	const totalSec = Math.floor(totalFrames / f);
	const s = totalSec % 60;
	const min = Math.floor(totalSec / 60);
	return `${min}:${String(s).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
}

/**
 * Parses a user-typed time to seconds at the given fps. Accepts `m:ss:ff`,
 * `ss:ff` (rightmost field is always frames, like After Effects), and a bare
 * `ss` / decimal. Returns null for empty, malformed, or negative input.
 */
export function parseTimecode(str: string, fps: number): number | null {
	const f = safeFps(fps);
	const t = str.trim();
	if (t === '') return null;
	let seconds: number;
	if (t.includes(':')) {
		const parts = t.split(':');
		if (!parts.every((p) => /^\d+$/.test(p))) return null;
		if (parts.length === 3) {
			const [minStr, secStr, frameStr] = parts;
			seconds = Number(minStr) * 60 + Number(secStr) + Number(frameStr) / f;
		} else if (parts.length === 2) {
			const [secStr, frameStr] = parts;
			seconds = Number(secStr) + Number(frameStr) / f;
		} else {
			return null;
		}
	} else {
		if (!/^\d+(\.\d+)?$/.test(t)) return null;
		seconds = Number(t);
	}
	if (!Number.isFinite(seconds) || seconds < 0) return null;
	return seconds;
}
