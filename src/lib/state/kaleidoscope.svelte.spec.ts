import { describe, it, expect, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import {
	kaleidoscope,
	setKaleidoscopeEnabled,
	setSectors,
	setRepeat,
	setLiveTile,
	DEFAULT_KALEIDOSCOPE,
	normalizeKaleidoscope
} from './kaleidoscope.svelte';

describe('kaleidoscope state', () => {
	beforeEach(() => {
		setKaleidoscopeEnabled(false);
		setSectors(6);
		setRepeat(2);
		setLiveTile(false);
	});

	it('toggles enabled', () => {
		setKaleidoscopeEnabled(true);
		expect(kaleidoscope.enabled).toBe(true);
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

	it('toggles the live tile flag', () => {
		setLiveTile(true);
		expect(kaleidoscope.liveTile).toBe(true);
		setLiveTile(false);
		expect(kaleidoscope.liveTile).toBe(false);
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
				liveTile: true,
				drawBackground: false
			})
		).toEqual({
			...DEFAULT_KALEIDOSCOPE,
			enabled: true,
			sectors: 6,
			repeat: 10,
			tileSize: 0.3,
			tileRotation: 45,
			liveTile: true
		});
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
