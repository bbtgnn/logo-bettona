import { describe, expect, it } from 'vitest';
import { CANDIDATE_RING_ID } from '$lib/geometry/mark-highlight';
import { composition, newRing, nextRingColor } from './composition';
import { PETAL, THREE_POINTS, WIDE, curve, project, ring } from './fixtures/curve-project';
import { markScene } from './mark-scene';

const library = () => [
	curve('u1', 'Petali', PETAL),
	curve('u2', 'Larga', WIDE),
	curve('u3', 'Tre punti', THREE_POINTS)
];
const ids = (scene: ReturnType<typeof markScene>) => scene.mark.rings.map((r) => r.id);

describe('markScene', () => {
	it('in Tracciati, highlights the rings using the curve', () => {
		project([ring('a', 'u1'), ring('b', 'u2'), ring('c', 'u2', 'u1')], library());
		const scene = markScene('u1');
		expect(ids(scene)).toEqual(['a', 'b', 'c']);
		expect(scene.highlighted).toEqual(new Set(['a', 'c']));
	});

	it('in Tracciati, draws at its arrival the ring that only arrives at the curve', () => {
		// ring() starts a ring that has an arrival shape half way.
		project([ring('a', 'u1'), ring('b', 'u2', 'u1'), ring('c', 'u1', 'u1')], library());
		const scene = markScene('u1');
		expect(scene.mark.rings.map((r) => r.morphT)).toEqual([0, 1, 0.5]);
		expect(scene.highlighted).toEqual(new Set(['a', 'b', 'c']));
		expect(markScene('u2').mark.rings.map((r) => r.morphT)).toEqual([0, 0.5, 0.5]);
		expect(composition.rings.map((r) => r.morphT)).toEqual([0, 0.5, 0.5]);
	});

	it('in Tracciati, adds an unused curve as a dashed new ring', () => {
		project([{ ...ring('a', 'u1'), color: '#000000' }], library());
		const scene = markScene('u2');
		expect(ids(scene)).toEqual(['a', CANDIDATE_RING_ID]);
		expect(nextRingColor()).not.toBe('#000000');
		const { morphT } = newRing('u2');
		expect(scene.mark.rings[1]).toMatchObject({
			color: nextRingColor(),
			morphT,
			ringHeight: composition.ringHeight,
			templatePath: WIDE,
			secondaryTemplatePath: null
		});
		expect(scene.highlighted).toEqual(new Set());
	});

	it('applied to a ring, shows that ring with the new shape', () => {
		project([ring('a', 'u1'), ring('b', 'u1')], library());
		const scene = markScene('u2', { kind: 'existing', index: 1 });
		expect(scene.mark.rings.map((r) => r.templatePath)).toEqual([PETAL, WIDE]);
		expect(scene.highlighted).toEqual(new Set(['b']));
	});

	it('applied to a ring whose arrival would drop, shows it without it', () => {
		project([ring('a', 'u1', 'u2')], library());
		const kept = markScene('u2', { kind: 'existing', index: 0 });
		expect(kept.mark.rings[0].secondaryTemplatePath).toEqual(WIDE);
		const dropped = markScene('u3', { kind: 'existing', index: 0 });
		expect(dropped.mark.rings[0]).toMatchObject({
			templatePath: THREE_POINTS,
			secondaryTemplatePath: null
		});
	});

	it('applied to a new ring, adds it dashed and highlights none', () => {
		project([ring('a', 'u2')], library());
		const scene = markScene('u2', { kind: 'new' });
		expect(ids(scene)).toEqual(['a', CANDIDATE_RING_ID]);
		expect(scene.highlighted).toEqual(new Set());
	});
});
