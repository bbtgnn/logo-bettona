import { describe, it, expect, beforeAll } from 'vitest';
import paper from 'paper';
import { ringAtPoint } from './ring-hit';

let rings: { ringId: string; item: paper.Item }[];

describe('ringAtPoint', () => {
	beforeAll(() => {
		const canvas = document.createElement('canvas');
		canvas.width = 200;
		canvas.height = 200;
		const scope = new paper.PaperScope();
		scope.setup(canvas);
		scope.activate();
		const outer = new paper.CompoundPath({
			children: [
				new paper.Path.Circle(new paper.Point(100, 100), 80),
				new paper.Path.Circle(new paper.Point(100, 100), 60)
			],
			fillRule: 'evenodd',
			fillColor: '#000'
		});
		const inner = new paper.Path.Circle({ center: [100, 100], radius: 30, fillColor: '#000' });
		rings = [
			{ ringId: 'out', item: outer },
			{ ringId: 'in', item: inner }
		];
	});

	it('finds the ring under the point', () => {
		expect(ringAtPoint(rings, new paper.Point(100, 30))).toBe('out');
	});

	it('prefers the ring drawn last', () => {
		expect(ringAtPoint(rings, new paper.Point(100, 100))).toBe('in');
	});

	it('finds nothing in the gap between rings', () => {
		expect(ringAtPoint(rings, new paper.Point(100, 55))).toBeNull();
	});

	it('finds nothing outside the mark', () => {
		expect(ringAtPoint(rings, new paper.Point(5, 5))).toBeNull();
	});

	it('accepts a point just outside the edge', () => {
		expect(ringAtPoint(rings, new paper.Point(100, 18))).toBe('out');
	});

	it('prefers the ring right under the point over a nearby edge on top', () => {
		// Rings are filled shapes: an outer disc under an inner one, as the pipeline draws them.
		const disc = new paper.Path.Circle({ center: [100, 100], radius: 80, fillColor: '#000' });
		const core = new paper.Path.Circle({ center: [100, 100], radius: 30, fillColor: '#000' });
		const stacked = [
			{ ringId: 'out', item: disc },
			{ ringId: 'in', item: core }
		];
		// 2 px outside the inner edge, well inside the outer disc.
		expect(ringAtPoint(stacked, new paper.Point(100, 68))).toBe('out');
	});
});
