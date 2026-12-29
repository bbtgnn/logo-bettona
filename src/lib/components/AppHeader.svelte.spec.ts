import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppHeader from './AppHeader.svelte';
import { createPersistedComposition } from '$lib/state/composition-persistence.svelte';
import { DEFAULT_COMPOSITION, DEFAULT_RING_PATH } from '$lib/state/default';
import { switchLocale } from '$lib/state/locale.svelte';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';

const messages = () => toasts.items.map((t) => t.message);

/** Loads a saved project whose ring carries its own shape. */
function loadOldProject() {
	const key = 'test-app-header';
	const ring = { id: 'r1', color: '#000000', morphT: 0, ringHeight: 0.12 };
	const rings = [{ ...ring, templatePath: DEFAULT_RING_PATH, secondaryTemplatePath: null }];
	localStorage.setItem(key, JSON.stringify({ ...DEFAULT_COMPOSITION, rings }));
	createPersistedComposition(key, DEFAULT_COMPOSITION);
}

const props = { panelOpen: true, ontoggle: () => {} };

describe('AppHeader', () => {
	beforeEach(() => {
		switchLocale('it');
	});
	afterEach(() => {
		for (const { id } of toasts.items) dismissToast(id);
	});

	it('says once that the rings of an old project now use library curves', () => {
		loadOldProject();
		// The header of a section is destroyed and created again when the section changes.
		const { unmount } = render(AppHeader, { props });
		expect(messages()).toEqual([
			'Ora gli anelli usano le curve della libreria: modificare una curva cambia tutti gli anelli che la usano. «Stacca» crea una copia.'
		]);
		unmount();
		dismissToast(toasts.items[0].id);
		render(AppHeader, { props });
		expect(messages()).toEqual([]);
	});

	it('says nothing when no project was converted', () => {
		render(AppHeader, { props });
		expect(messages()).toEqual([]);
	});
});
