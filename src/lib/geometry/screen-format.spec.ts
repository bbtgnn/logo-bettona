import { describe, expect, it } from 'vitest';
import { FREE_LONG_SIDE, SCREEN_FORMATS, screenFormatForRatio } from './screen-format';

describe('screen formats', () => {
	it('lists the four social formats in wireframe order', () => {
		expect(SCREEN_FORMATS).toEqual([
			{ id: 'post-portrait', width: 1080, height: 1350 },
			{ id: 'post-square', width: 1080, height: 1080 },
			{ id: 'story', width: 1080, height: 1920 },
			{ id: 'landscape', width: 1920, height: 1080 }
		]);
	});

	it('free proportions use a 1920 px long side', () => {
		expect(FREE_LONG_SIDE).toBe(1920);
	});

	it('maps the old ratios that match a format', () => {
		expect(screenFormatForRatio('1:1')).toBe('post-square');
		expect(screenFormatForRatio('4:5')).toBe('post-portrait');
		expect(screenFormatForRatio('9:16')).toBe('story');
		expect(screenFormatForRatio('16:9')).toBe('landscape');
		expect(screenFormatForRatio('3:4')).toBeNull();
		expect(screenFormatForRatio('4:3')).toBeNull();
		expect(screenFormatForRatio('5:4')).toBeNull();
	});
});
