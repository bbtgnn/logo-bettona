import { describe, expect, it } from 'vitest';
import { BUILTIN_CURVES } from '$lib/state/builtin-curves';
import { ringOutline } from './ring-outline';

const base = (n: number) => BUILTIN_CURVES[n - 1].path;
const HEIGHT = 0.12;
const COPIES = 8;

describe('ringOutline', () => {
	it('tells apart the base curves that look alike as lines', () => {
		const drawings = [1, 5, 7].map((n) => ringOutline(base(n), HEIGHT, COPIES)!.d);
		expect(new Set(drawings).size).toBe(3);
	});

	it('is the ring with its own height and copies', () => {
		const drawings = [
			ringOutline(base(1), HEIGHT, COPIES),
			ringOutline(base(1), 0.3, COPIES),
			ringOutline(base(1), HEIGHT, 12)
		].map((drawing) => drawing!.d);
		expect(new Set(drawings).size).toBe(3);
	});

	it('is whole in its box, with the centre of the mark in the middle', () => {
		const { d, viewBox } = ringOutline(base(1), HEIGHT, COPIES)!;
		const [x, y, width, height] = viewBox.split(' ').map(Number);
		expect([x, y]).toEqual([-width / 2, -height / 2]);
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		path.setAttribute('d', d);
		svg.append(path);
		document.body.append(svg);
		const drawn = path.getBBox();
		svg.remove();
		expect(drawn.width).toBeGreaterThan(width * 0.9);
		expect(drawn.width).toBeLessThan(width);
	});

	it('is null for what cannot be drawn', () => {
		expect(ringOutline({ cmds: ['M', 'L'], crds: [0, 0, 10, 0] }, HEIGHT, COPIES)).toBeNull();
		expect(ringOutline({ cmds: [], crds: [] }, HEIGHT, COPIES)).toBeNull();
	});
});
