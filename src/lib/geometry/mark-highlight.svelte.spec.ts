import { beforeEach, describe, expect, it } from 'vitest';
import paper from 'paper';
import { CANVAS_COLORS } from '$lib/color/canvas-colors';
import { CANDIDATE_RING_ID, highlightRings } from './mark-highlight';

let scope: paper.PaperScope;

const drawn: { ringId: string; item: paper.Item }[] = [];

/** A filled square standing for a drawn ring, listed as the render pipeline reports it. */
function ringItem(ringId: string): paper.Path {
	const item = new paper.Path.Rectangle({ point: [0, 0], size: [10, 10] });
	item.fillColor = new paper.Color('#000000');
	drawn.push({ ringId, item });
	return item;
}

beforeEach(() => {
	scope = new paper.PaperScope();
	scope.setup(new paper.Size(100, 100));
	scope.activate();
	drawn.length = 0;
});

describe('highlightRings', () => {
	it('dims the rings that do not use the curve', () => {
		const used = ringItem('r0');
		const other = ringItem('r1');
		highlightRings(drawn, new Set(['r0']));
		expect(used.opacity).toBe(1);
		expect(other.opacity).toBe(0.25);
	});

	it('outlines the rings that use the curve, and only those', () => {
		const used = ringItem('r0');
		const other = ringItem('r1');
		highlightRings(drawn, new Set(['r0']));
		expect(used.strokeColor?.toCSS(true)).toBe(CANVAS_COLORS.selection);
		expect(used.strokeWidth).toBe(2);
		expect(used.fillColor?.toCSS(true)).toBe('#000000');
		expect(other.strokeColor).toBeNull();
	});

	it('draws the candidate dashed and unfilled', () => {
		const candidate = ringItem(CANDIDATE_RING_ID);
		highlightRings(drawn, new Set());
		expect(candidate.fillColor).toBeNull();
		expect(candidate.strokeColor?.toCSS(true)).toBe(CANVAS_COLORS.pencil);
		expect(candidate.strokeWidth).toBe(1.5);
		expect(candidate.dashArray).toEqual([6, 4]);
		expect(candidate.opacity).toBe(1);
	});

	it('leaves alone what is not a ring, like the background', () => {
		const background = new paper.Path.Rectangle({ point: [0, 0], size: [100, 100] });
		highlightRings(drawn, new Set());
		expect(background.opacity).toBe(1);
	});
});
