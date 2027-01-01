import type { FullPalette, MonochromePalette } from '$lib/types';

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Reads one colour typed or pasted, with or without its `#` and the spaces around it: three or
 * six digits, given back as six in lower case. Null when it is not a colour.
 */
export function parseHex(text: string): string | null {
	const color = `#${text.trim().replace(/^#/, '')}`;
	return HEX_RE.test(color) ? longHex(color).toLowerCase() : null;
}

/**
 * Reads a list of colours typed or pasted: `#rgb`, `#rrggbb`, or `rrggbb` without the `#`,
 * separated by commas, semicolons, spaces or new lines. A `#` begins a new word by itself,
 * because lines pasted into a one-line field can be joined. All or nothing: `wrong` is the
 * first word that is not a colour, and then there are no `colors`.
 */
export function parseHexColors(input: string): { colors: string[]; wrong: string | null } {
	const words = input
		.replaceAll('#', ' #')
		.split(/[\s,;]+/)
		.filter((word) => word !== '');
	const colors = words.map((word) => (/^[0-9a-f]{6}$/i.test(word) ? `#${word}` : word));
	const wrong = colors.find((color) => !HEX_RE.test(color)) ?? null;
	return wrong === null ? { colors, wrong } : { colors: [], wrong };
}

export function applyMonochrome(palette: MonochromePalette, ringCount: number): string[] {
	const result: string[] = new Array(ringCount);
	for (let i = 0; i < ringCount; i++) {
		// outermost = last index = primary; alternate inward to secondary
		const distFromOuter = ringCount - 1 - i;
		result[i] = distFromOuter % 2 === 0 ? palette.primary : palette.secondary;
	}
	return result;
}

/** One colour per ring, at random, never the same on two neighbours (with 2+ colours). */
export function applyPalette(
	palette: FullPalette,
	ringCount: number,
	random: () => number = Math.random
): string[] {
	const colors = palette.colors;
	if (colors.length === 0) return new Array(ringCount).fill('#000000');
	if (colors.length === 1) return new Array(ringCount).fill(colors[0]);

	const result: string[] = [];
	for (let i = 0; i < ringCount; i++) {
		const prev = result[i - 1];
		const available = colors.filter((c) => c !== prev);
		const pick = available[Math.min(available.length - 1, Math.floor(random() * available.length))];
		result.push(pick);
	}
	return result;
}

/** A colour scheme with its palette. */
export type Scheme =
	| { mode: 'monochrome'; palette: MonochromePalette }
	| { mode: 'palette'; palette: FullPalette };

/** `#rgb` → `#rrggbb` (what a colour input takes); other values as they are. */
export function longHex(color: string): string {
	return /^#[0-9a-fA-F]{3}$/.test(color)
		? '#' + [...color.slice(1)].map((d) => d + d).join('')
		: color;
}

export function isHexColor(value: unknown): value is string {
	return typeof value === 'string' && HEX_RE.test(value);
}

/**
 * The colour that continues the scheme after `previous` (the colour of the ring next to
 * it): monochrome alternates from the primary; a palette takes its next colour, starting
 * over at the end. Without `previous`, or with a colour the scheme does not have, the
 * first colour.
 */
export function nextSchemeColor(scheme: Scheme, previous: string | undefined): string {
	if (scheme.mode === 'monochrome') {
		const { primary, secondary } = scheme.palette;
		return previous === primary ? secondary : primary;
	}
	const colors = scheme.palette.colors;
	if (colors.length === 0) return '#000000';
	const at = previous === undefined ? -1 : colors.indexOf(previous);
	return colors[(at + 1) % colors.length];
}

/** The scheme's colours for every ring: alternated from the outside, or reshuffled. */
export function schemeColors(
	scheme: Scheme,
	ringCount: number,
	random: () => number = Math.random
): string[] {
	return scheme.mode === 'monochrome'
		? applyMonochrome(scheme.palette, ringCount)
		: applyPalette(scheme.palette, ringCount, random);
}

/**
 * The rings' colours after the palette went from `from` to `to`. A colour still in the
 * palette stays; one replaced in its position by a new colour takes it; one gone with no
 * replacement continues `scheme` from the ring before it; a colour that was never in the
 * palette stays.
 */
export function remapColors(
	colors: string[],
	from: string[],
	to: string[],
	scheme: Scheme
): string[] {
	const result: string[] = [];
	for (const color of colors) {
		const at = from.indexOf(color);
		if (at < 0 || to.includes(color)) result.push(color);
		else if (at < to.length && !from.includes(to[at])) result.push(to[at]);
		else result.push(nextSchemeColor(scheme, result.at(-1)));
	}
	return result;
}
