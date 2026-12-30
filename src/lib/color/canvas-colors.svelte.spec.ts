import { describe, expect, it } from 'vitest';
import css from '../../routes/layout.css?raw';
import { CANVAS_COLORS } from './canvas-colors';

/** What a colour looks like once painted, as [red, green, blue]. */
function painted(color: string): number[] {
	const pen = document.createElement('canvas').getContext('2d')!;
	pen.fillStyle = color;
	pen.fillRect(0, 0, 1, 1);
	return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
}

/** The value of a token of the page, in the light theme (the only one in use). */
function token(name: string): string {
	const value = css.slice(css.indexOf(':root')).match(new RegExp(`--${name}: ([^;]+);`))?.[1];
	if (!value) throw new Error(`No token --${name} in layout.css`);
	return value;
}

describe('CANVAS_COLORS', () => {
	it.each([
		['ink', 'foreground'],
		['pencil', 'muted-foreground'],
		['selection', 'signal-selection']
	] as const)('%s is the colour of the page', (color, name) => {
		const [drawn, page] = [painted(CANVAS_COLORS[color]), painted(token(name))];
		drawn.forEach((channel, i) => expect(Math.abs(channel - page[i])).toBeLessThanOrEqual(1));
	});

	it.each(['line', 'grid'] as const)('%s is a grey without a hue', (color) => {
		const [red, green, blue] = painted(CANVAS_COLORS[color]);
		expect([green, blue]).toEqual([red, red]);
	});
});
