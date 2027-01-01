import { describe, it, expect } from 'vitest';
import {
	xFromTime,
	timeFromX,
	yFromValue,
	valueFromY,
	formatMinutes,
	formatSeconds,
	snapProgressToFps,
	formatTimecode,
	parseTimecode,
	rulerMarks,
	percentOf,
	moveByFrames
} from './timeline-geometry';

describe('timeline geometry', () => {
	it('maps time to x and back', () => {
		expect(xFromTime(0.5, 200)).toBe(100);
		expect(timeFromX(100, 200)).toBe(0.5);
	});

	it('clamps time from x to 0..1', () => {
		expect(timeFromX(-10, 200)).toBe(0);
		expect(timeFromX(999, 200)).toBe(1);
	});

	it('guards zero width', () => {
		expect(timeFromX(50, 0)).toBe(0);
	});

	it('maps value to y inverted (max at top = y 0)', () => {
		expect(yFromValue(360, 0, 360, 100)).toBe(0);
		expect(yFromValue(0, 0, 360, 100)).toBe(100);
		expect(yFromValue(180, 0, 360, 100)).toBe(50);
	});

	it('maps y back to value, clamped to range', () => {
		expect(valueFromY(0, 0, 360, 100)).toBeCloseTo(360, 6);
		expect(valueFromY(100, 0, 360, 100)).toBeCloseTo(0, 6);
		expect(valueFromY(-50, 0, 360, 100)).toBe(360);
		expect(valueFromY(150, 0, 360, 100)).toBe(0);
	});
});

describe('formatSeconds', () => {
	it('drops the decimal for whole seconds', () => {
		expect(formatSeconds(3)).toBe('3s');
		expect(formatSeconds(0)).toBe('0s');
	});
	it('keeps one decimal for fractional seconds', () => {
		expect(formatSeconds(1.5)).toBe('1.5s');
	});
	it('rounds to one decimal', () => {
		expect(formatSeconds(1.234)).toBe('1.2s');
	});
	it('writes as many decimals as asked for, without the zeros at the end', () => {
		expect(formatSeconds(46 / 30, 2)).toBe('1.53s');
		expect(formatSeconds(1.5, 2)).toBe('1.5s');
		expect(formatSeconds(3, 2)).toBe('3s');
	});
});

describe('formatMinutes', () => {
	it.each([
		[0, '0:00'],
		[9.9, '0:09'],
		[60, '1:00'],
		[151, '2:31']
	])('%s s → %s', (seconds, text) => {
		expect(formatMinutes(seconds)).toBe(text);
	});
});

describe('snapProgressToFps', () => {
	it('keeps a progress that already lands on a frame', () => {
		// 25 fps over 2s = 50 frames; 0.5 → frame 25 → 0.5
		expect(snapProgressToFps(0.5, 2, 25)).toBeCloseTo(0.5, 6);
	});

	it('snaps down to the nearest frame', () => {
		// 10 fps over 1s = 10 frames; 0.51 → 5.1 → frame 5 → 0.5
		expect(snapProgressToFps(0.51, 1, 10)).toBeCloseTo(0.5, 6);
	});

	it('snaps up to the nearest frame', () => {
		// 0.56 → 5.6 → frame 6 → 0.6
		expect(snapProgressToFps(0.56, 1, 10)).toBeCloseTo(0.6, 6);
	});

	it('clamps out-of-range progress to 0..1', () => {
		expect(snapProgressToFps(-0.2, 1, 30)).toBe(0);
		expect(snapProgressToFps(1.4, 1, 30)).toBe(1);
	});
});

describe('timecode', () => {
	it('formats seconds as m:ss:ff (frames) for the given fps', () => {
		expect(formatTimecode(0, 25)).toBe('0:00:00');
		// 3.24s at 25fps = 81 frames → 3s + 6 frames
		expect(formatTimecode(3.24, 25)).toBe('0:03:06');
		// 65.52s at 25fps = 1638 frames → 1m 5s + 13 frames
		expect(formatTimecode(65.52, 25)).toBe('1:05:13');
	});

	it('adapts the frame field to the fps', () => {
		// 1.5s → half a second of frames: 25 at 50fps, 15 at 30fps
		expect(formatTimecode(1.5, 50)).toBe('0:01:25');
		expect(formatTimecode(1.5, 30)).toBe('0:01:15');
	});

	it('carries frames into seconds when rounding reaches fps', () => {
		// 3.999s at 25fps = 99.975 → 100 frames → 4s + 0 frames
		expect(formatTimecode(3.999, 25)).toBe('0:04:00');
		// 59.99s at 25fps = 1499.75 → 1500 frames → 1m 0s
		expect(formatTimecode(59.99, 25)).toBe('1:00:00');
	});

	it('clamps negative/non-finite to zero', () => {
		expect(formatTimecode(-1, 25)).toBe('0:00:00');
		expect(formatTimecode(NaN, 25)).toBe('0:00:00');
	});

	it('parses m:ss:ff and ss:ff to seconds for the given fps', () => {
		expect(parseTimecode('1:05:13', 25)).toBeCloseTo(65.52, 5);
		expect(parseTimecode('03:06', 25)).toBeCloseTo(3.24, 5);
		expect(parseTimecode('7', 25)).toBe(7);
		expect(parseTimecode('3.2', 25)).toBeCloseTo(3.2, 5);
		expect(parseTimecode('1,5', 30)).toBe(1.5);
	});

	it('returns null for invalid input', () => {
		expect(parseTimecode('', 25)).toBeNull();
		expect(parseTimecode('abc', 25)).toBeNull();
		expect(parseTimecode('1,5,2', 25)).toBeNull();
		expect(parseTimecode('-1', 25)).toBeNull();
		expect(parseTimecode('1:2:3:4', 25)).toBeNull();
	});
});

describe('rulerMarks', () => {
	it('marks every second where there is room', () => {
		expect(rulerMarks(8, 700)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
	});

	it('takes longer steps when seconds would be on top of each other', () => {
		expect(rulerMarks(90, 700)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90]);
	});

	it('always ends with the duration, and drops the mark too close to it', () => {
		expect(rulerMarks(3.2, 600)).toEqual([0, 1, 2, 3.2]);
		expect(rulerMarks(0.1, 600)).toEqual([0, 0.1]);
	});

	it('has only the two ends before the ruler is measured', () => {
		expect(rulerMarks(90, 0)).toEqual([0, 90]);
	});

	it.each([
		[8, 200],
		[59.9, 700],
		[90, 5600],
		[1000, 900],
		[100000, 700]
	])('keeps marks 40 px apart (%d s in %d px)', (duration, width) => {
		const marks = rulerMarks(duration, width);
		expect(marks.length).toBeLessThanOrEqual(width / 40 + 1);
		expect(marks.at(-1)).toBe(duration);
		for (let i = 1; i < marks.length; i++) {
			expect(((marks[i] - marks[i - 1]) / duration) * width).toBeGreaterThanOrEqual(40);
		}
	});
});

describe('percentOf', () => {
	it('is the share of the lane, kept inside it', () => {
		expect([0, 0.25, 1, 1.5, -1, NaN].map(percentOf)).toEqual([
			'0%',
			'25%',
			'100%',
			'100%',
			'0%',
			'0%'
		]);
	});
});

describe('moveByFrames', () => {
	const move = (progress: number, frames: number) => moveByFrames(progress, frames, 3, 30);

	it('goes from a frame to the one that many away', () => {
		expect(move(0.5, 1)).toBeCloseTo(46 / 90, 12);
		expect(move(0.5, -10)).toBeCloseTo(35 / 90, 12);
		// Every frame is one step from the one before, whatever the noise of the division.
		let at = 0;
		for (let frame = 1; frame <= 90; frame++) {
			at = move(at, 1);
			expect(at).toBeCloseTo(frame / 90, 12);
		}
	});

	it('from between two frames goes to the next one in that direction', () => {
		expect(move(0.505, 1)).toBeCloseTo(46 / 90, 12);
		expect(move(0.505, -1)).toBeCloseTo(45 / 90, 12);
	});

	it('stays within the duration', () => {
		expect(move(0, -10)).toBe(0);
		expect(move(1, 1)).toBe(1);
	});
});
