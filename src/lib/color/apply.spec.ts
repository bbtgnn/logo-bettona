import { describe, it, expect } from 'vitest';
import {
	applyMonochrome,
	applyPalette,
	isHexColor,
	nextSchemeColor,
	parseHex,
	parseHexColors,
	remapColors,
	schemeColors
} from './apply';

describe('parseHex', () => {
	it.each([
		[' 264653 ', '#264653'],
		['#2A9D8F\n', '#2a9d8f'],
		['#abc', '#aabbcc'],
		['abc', '#aabbcc'],
		['red', null],
		['', null],
		['#12', null],
		['##264653', null],
		['#264653, #2a9d8f', null]
	])('%j is %s', (text, color) => {
		expect(parseHex(text)).toBe(color);
	});
});

describe('parseHexColors', () => {
	it.each([
		['commas', '#264653, #2a9d8f'],
		['spaces', '#264653 #2a9d8f'],
		['new lines', '#264653\n#2a9d8f\n'],
		['semicolons', '#264653;#2a9d8f'],
		['nothing, as when lines are pasted into one', '#264653#2a9d8f'],
		['commas, without the #', '264653, 2a9d8f']
	])('reads colours separated by %s', (_, input) => {
		expect(parseHexColors(input)).toEqual({ colors: ['#264653', '#2a9d8f'], wrong: null });
	});

	it('reads a short colour, but only with its #', () => {
		expect(parseHexColors('#f00, #0f0')).toEqual({ colors: ['#f00', '#0f0'], wrong: null });
		expect(parseHexColors('#f00, bad')).toEqual({ colors: [], wrong: 'bad' });
	});

	it('names the first word that is not a colour, and gives no colours', () => {
		expect(parseHexColors('#ff0000, blu, #00ff00, verde')).toEqual({ colors: [], wrong: 'blu' });
		expect(parseHexColors('#12345')).toEqual({ colors: [], wrong: '#12345' });
	});

	it('finds nothing, right or wrong, in an empty text', () => {
		expect(parseHexColors(' , \n')).toEqual({ colors: [], wrong: null });
	});
});

describe('applyMonochrome', () => {
	it('outermost ring (last index) gets primary color', () => {
		const result = applyMonochrome(
			{ primary: '#000000', secondary: '#ffffff', background: '#eeeeee' },
			4
		);
		expect(result[3]).toBe('#000000');
	});

	it('alternates primary/secondary strictly inward from outermost', () => {
		const result = applyMonochrome(
			{ primary: '#000000', secondary: '#ffffff', background: '#eeeeee' },
			4
		);
		// index 3 = primary, 2 = secondary, 1 = primary, 0 = secondary
		expect(result).toEqual(['#ffffff', '#000000', '#ffffff', '#000000']);
	});

	it('even ring count: innermost gets secondary', () => {
		const result = applyMonochrome(
			{ primary: '#111111', secondary: '#eeeeee', background: '#cccccc' },
			4
		);
		expect(result[0]).toBe('#eeeeee');
	});

	it('odd ring count: innermost gets primary', () => {
		const result = applyMonochrome(
			{ primary: '#111111', secondary: '#eeeeee', background: '#cccccc' },
			3
		);
		// index 2 = primary, 1 = secondary, 0 = primary
		expect(result[0]).toBe('#111111');
	});

	it('single ring gets primary color', () => {
		const result = applyMonochrome(
			{ primary: '#ff0000', secondary: '#0000ff', background: '#00ff00' },
			1
		);
		expect(result).toEqual(['#ff0000']);
	});

	it('never uses background as a ring color', () => {
		const result = applyMonochrome(
			{ primary: '#111111', secondary: '#222222', background: '#eeeeee' },
			5
		);
		expect(result).not.toContain('#eeeeee');
	});
});

describe('applyPalette', () => {
	it('single color palette applies that color to all rings', () => {
		const result = applyPalette({ colors: ['#ff0000'] }, 5);
		expect(result).toEqual(['#ff0000', '#ff0000', '#ff0000', '#ff0000', '#ff0000']);
	});

	it('no two adjacent rings share the same color (run multiple times)', () => {
		for (let run = 0; run < 20; run++) {
			const result = applyPalette({ colors: ['#ff0000', '#00ff00', '#0000ff'] }, 8);
			for (let i = 1; i < result.length; i++) {
				expect(result[i]).not.toBe(result[i - 1]);
			}
		}
	});

	it('loops when palette is shorter than ring count', () => {
		// 2 colors, 6 rings — all rings must get a color
		const result = applyPalette({ colors: ['#aaaaaa', '#bbbbbb'] }, 6);
		expect(result).toHaveLength(6);
		result.forEach((c) => expect(['#aaaaaa', '#bbbbbb']).toContain(c));
	});

	it('returns correct length', () => {
		const result = applyPalette({ colors: ['#ff0000', '#00ff00'] }, 10);
		expect(result).toHaveLength(10);
	});
});

const MONO = {
	mode: 'monochrome' as const,
	palette: { primary: '#000000', secondary: '#ffffff', background: '#eeeeee' }
};
const FULL = { mode: 'palette' as const, palette: { colors: ['#aa0000', '#00bb00', '#0000cc'] } };

describe('nextSchemeColor', () => {
	it('monochrome: the first ring gets the primary colour', () => {
		expect(nextSchemeColor(MONO, undefined)).toBe('#000000');
	});

	it('monochrome: alternates from the ring next to it', () => {
		expect(nextSchemeColor(MONO, '#000000')).toBe('#ffffff');
		expect(nextSchemeColor(MONO, '#ffffff')).toBe('#000000');
	});

	it('monochrome: a colour outside the palette gives the primary', () => {
		expect(nextSchemeColor(MONO, '#123456')).toBe('#000000');
	});

	it('palette: continues the palette, starting over at the end', () => {
		expect(nextSchemeColor(FULL, undefined)).toBe('#aa0000');
		expect(nextSchemeColor(FULL, '#aa0000')).toBe('#00bb00');
		expect(nextSchemeColor(FULL, '#0000cc')).toBe('#aa0000');
		expect(nextSchemeColor(FULL, '#123456')).toBe('#aa0000');
	});

	it('palette of one colour gives that colour', () => {
		expect(nextSchemeColor({ mode: 'palette', palette: { colors: ['#123456'] } }, '#123456')).toBe(
			'#123456'
		);
	});
});

describe('applyPalette with a given random source', () => {
	it('is deterministic and never puts one colour on two neighbours', () => {
		const a = applyPalette(FULL.palette, 6, () => 0);
		const b = applyPalette(FULL.palette, 6, () => 0);
		expect(a).toEqual(b);
		for (let i = 1; i < a.length; i++) expect(a[i]).not.toBe(a[i - 1]);
	});
});

describe('schemeColors', () => {
	it('monochrome alternates from the outermost ring', () => {
		expect(schemeColors(MONO, 3)).toEqual(applyMonochrome(MONO.palette, 3));
	});

	it('palette uses the random source', () => {
		expect(schemeColors(FULL, 4, () => 0)).toEqual(applyPalette(FULL.palette, 4, () => 0));
	});
});

describe('remapColors', () => {
	it('puts each palette colour on its new value, by position', () => {
		expect(
			remapColors(
				['#000000', '#ffffff', '#000000'],
				['#000000', '#ffffff'],
				['#ff0000', '#ffffff'],
				MONO
			)
		).toEqual(['#ff0000', '#ffffff', '#ff0000']);
	});

	it('leaves a colour that was not in the palette', () => {
		expect(remapColors(['#123456'], ['#000000', '#ffffff'], ['#ff0000', '#ffffff'], MONO)).toEqual([
			'#123456'
		]);
	});

	it('a colour gone from the palette continues the scheme from the ring before it', () => {
		const to = { mode: 'palette' as const, palette: { colors: ['#aa0000', '#00bb00'] } };
		expect(
			remapColors(['#aa0000', '#0000cc', '#00bb00'], FULL.palette.colors, to.palette.colors, to)
		).toEqual(['#aa0000', '#00bb00', '#00bb00']);
		expect(remapColors(['#0000cc'], FULL.palette.colors, to.palette.colors, to)).toEqual([
			'#aa0000'
		]);
	});
});

describe('isHexColor', () => {
	it('accepts #rgb and #rrggbb', () => {
		expect(isHexColor('#fff')).toBe(true);
		expect(isHexColor('#A1b2C3')).toBe(true);
	});

	it('refuses anything else', () => {
		for (const v of ['red', '#ffff', 3, null, undefined]) expect(isHexColor(v)).toBe(false);
	});
});
