import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import {
	kaleidoscope,
	setSectors,
	setRepeat,
	setFollowAudio,
	DEFAULT_KALEIDOSCOPE,
	normalizeKaleidoscope
} from './kaleidoscope.svelte';

describe('kaleidoscope state', () => {
	beforeEach(() => {
		setSectors(6);
		setRepeat(2);
		setFollowAudio(true);
	});

	it('clamps sectors to even 4..24', () => {
		setSectors(7);
		expect(kaleidoscope.sectors).toBe(6);
		setSectors(100);
		expect(kaleidoscope.sectors).toBe(24);
	});

	it('clamps repeat to 1..10', () => {
		setRepeat(99);
		expect(kaleidoscope.repeat).toBe(10);
	});

	it('follows the audio, or not', () => {
		setFollowAudio(false);
		expect(kaleidoscope.followAudio).toBe(false);
		setFollowAudio(true);
		expect(kaleidoscope.followAudio).toBe(true);
	});

	it('always paints its own background (drawBackground constant true)', () => {
		expect(kaleidoscope.drawBackground).toBe(true);
	});
});

describe('kaleidoscope persistence', () => {
	it('repairs invalid saved values and keeps valid ones', () => {
		expect(
			normalizeKaleidoscope({
				enabled: true,
				sectors: 7,
				repeat: 99,
				offsetDistance: 'far',
				scale: -2,
				tileSize: 0.3,
				tileRotation: 45,
				circularMask: 'no',
				followAudio: false,
				drawBackground: false
			})
		).toEqual({
			...DEFAULT_KALEIDOSCOPE,
			enabled: true,
			sectors: 6,
			repeat: 10,
			tileSize: 0.3,
			tileRotation: 45,
			followAudio: false
		});
	});
	it('an old save follows the audio: its live tile switch changed nothing', () => {
		const old = normalizeKaleidoscope({ sectors: 12, liveTile: false });
		expect(old.followAudio).toBe(true);
		expect(old).not.toHaveProperty('liveTile');
	});
	it('keeps the old layout switch only when the save has it', () => {
		expect(DEFAULT_KALEIDOSCOPE).not.toHaveProperty('enabled');
		expect(normalizeKaleidoscope({ sectors: 12 })).not.toHaveProperty('enabled');
		expect(normalizeKaleidoscope({ enabled: 'yes' })).not.toHaveProperty('enabled');
		expect(normalizeKaleidoscope({ enabled: true }).enabled).toBe(true);
		expect(normalizeKaleidoscope({ enabled: false }).enabled).toBe(false);
	});
	it('returns the defaults for non-object data', () => {
		expect(normalizeKaleidoscope(null)).toEqual(DEFAULT_KALEIDOSCOPE);
	});
	it('saves changes under bettona-kaleidoscope', () => {
		setSectors(10);
		flushSync();
		const saved = JSON.parse(localStorage.getItem('bettona-kaleidoscope') ?? 'null');
		expect(saved.$version).toBe(1);
		expect(saved.data.sectors).toBe(10);
	});
});
