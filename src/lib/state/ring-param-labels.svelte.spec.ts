import { beforeEach, describe, expect, it } from 'vitest';
import type { Ring } from '$lib/types';
import { getAllAnimatableParams } from './animation.svelte';
import { composition, renameRing, reorderRings } from './composition';
import { switchLocale } from './locale.svelte';

function ring(id: string, name?: string): Ring {
	return {
		id,
		name,
		color: '#000',
		curveId: 'builtin-0',
		arrivalCurveId: 'builtin-1',
		morphT: 0,
		ringHeightOverride: 0.1,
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
		expect(labelOf('ring.a.morphT')).toBe('Petali · Miscela');
		expect(labelOf('ring.a.wave.crests')).toBe('Petali · Creste');
		expect(labelOf('ring.a.wave.amplitudeGain')).toBe('Petali · Intensità');
		expect(labelOf('ring.a.wave.phaseSpeed')).toBe('Petali · Velocità');
		expect(labelOf('ring.b.morphT')).toBe('Anello 2 · Miscela');
	});

	it('of an audio effect start with its name', () => {
		expect(labelOf('audioBars.waveAmplitudeGain')).toBe('Onda audio · Intensità');
		expect(labelOf('audioBars.inputGain')).toBe('Onda audio · Ingresso');
		expect(labelOf('audioZones.bass')).toBe('Zone audio · Bassi · punta');
		switchLocale('en');
		expect(labelOf('audioBars.waveAmplitudeGain')).toBe('Audio wave · Intensity');
	});

	it('follow a rename and a reorder: names move with the ring, positions renumber', () => {
		reorderRings(0, 1);
		expect(labelOf('ring.a.morphT')).toBe('Petali · Miscela');
		expect(labelOf('ring.b.morphT')).toBe('Anello 1 · Miscela');
		renameRing(1, '  ');
		expect(labelOf('ring.a.morphT')).toBe('Anello 2 · Miscela');
	});
});
