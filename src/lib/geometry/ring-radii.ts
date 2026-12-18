import type { Composition, RingBase } from '$lib/types';

type RadiiInput = Pick<Composition, 'baseRadius' | 'ringIncrement'> & {
	rings: readonly Pick<RingBase, 'incrementOverride'>[];
};

/**
 * Raggi cumulativi degli anelli. L'anello più interno (indice 0) sta a
 * `baseRadius`; ogni anello successivo somma al precedente il proprio incremento,
 * dove l'incremento è `incrementOverride ?? ringIncrement`. Senza override si
 * riduce a `baseRadius + ringIncrement * i`, identico alla spaziatura piatta
 * precedente.
 */
export function computeRingRadii(composition: RadiiInput): number[] {
	const radii: number[] = [];
	let r = composition.baseRadius;
	for (let i = 0; i < composition.rings.length; i++) {
		if (i > 0) {
			r += composition.rings[i].incrementOverride ?? composition.ringIncrement;
		}
		radii.push(r);
	}
	return radii;
}
