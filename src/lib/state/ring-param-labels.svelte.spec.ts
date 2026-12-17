import { beforeEach, describe, expect, it } from 'vitest';
import type { Ring } from '$lib/types';
import { getAllAnimatableParams } from './animation.svelte';
import { composition, renameRing, reorderRings } from './composition';
import { switchLocale } from './locale.svelte';

const path: Ring['templatePath'] = { cmds: ['M', 'L'], crds: [0, 0, 10, 0] };

function ring(id: string, name?: string): Ring {
	return {
		id,
		name,
		color: '#000',
		templatePath: path,
		secondaryTemplatePath: path,
		morphT: 0,
		ringHeight: 0.1,
		waveConfig: { crests: 2, amplitudeGain: 0.4, phaseSpeed: 1 }
	};
}

const labelOf = (id: string) => getAllAnimatableParams().find((p) => p.id === id)?.label;

describe('per-ring parameter labels', () => {
	beforeEach(() => {
		switchLocale('it');
		composition.rings = [ring('a', 'Petali'), ring('b')];
	});

	it('carry the ring name and the translated parameter name', () => {
		expect(labelOf('ring.a.morphT')).toBe('Petali · Morph');
		expect(labelOf('ring.a.wave.crests')).toBe('Petali · Creste onda');
		expect(labelOf('ring.a.wave.amplitudeGain')).toBe('Petali · Guadagno ampiezza');
		expect(labelOf('ring.a.wave.phaseSpeed')).toBe('Petali · Velocità fase');
		expect(labelOf('ring.b.morphT')).toBe('Anello 2 · Morph');
	});

	it('follow a rename and a reorder: names move with the ring, positions renumber', () => {
		reorderRings(0, 1);
		expect(labelOf('ring.a.morphT')).toBe('Petali · Morph');
		expect(labelOf('ring.b.morphT')).toBe('Anello 1 · Morph');
		renameRing(1, '  ');
		expect(labelOf('ring.a.morphT')).toBe('Anello 2 · Morph');
	});
});
