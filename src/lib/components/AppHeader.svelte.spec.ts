import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import AppHeader from './AppHeader.svelte';
import { createPersistedComposition } from '$lib/state/composition-persistence.svelte';
import { DEFAULT_COMPOSITION, DEFAULT_RING_PATH } from '$lib/state/default';
import { exportStatus } from '$lib/state/export-status.svelte';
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
		exportStatus.rendering = false;
		for (const { id } of toasts.items) dismissToast(id);
	});

	it('says once that the rings of an old project now use library curves', () => {
		loadOldProject();
		// The header of a section is destroyed and created again when the section changes.
		const { unmount } = render(AppHeader, { props });
		expect(messages()).toEqual([
			'Ora gli anelli usano le curve della libreria: modificare una curva cambia tutti gli anelli che la usano. «Rendi indipendente» crea una copia.'
		]);
		unmount();
		dismissToast(toasts.items[0].id);
		render(AppHeader, { props });
		expect(messages()).toEqual([]);
	});

	it('while recording it shows the recording in place of its commands', async () => {
		render(AppHeader, { props });
		const commands = ['history-undo', 'history-redo', 'language-switcher', 'header-about-link'];
		for (const id of commands) await expect.element(page.getByTestId(id)).toBeInTheDocument();
		expect(page.getByRole('progressbar').query()).toBeNull();

		exportStatus.rendering = true;
		await expect.element(page.getByRole('progressbar')).toBeInTheDocument();
		for (const id of commands) expect(page.getByTestId(id).query(), id).toBeNull();
		await expect.element(page.getByTestId('panel-toggle')).toBeEnabled();

		exportStatus.rendering = false;
		for (const id of commands) await expect.element(page.getByTestId(id)).toBeInTheDocument();
		expect(page.getByRole('progressbar').query()).toBeNull();
	});

	it('says nothing when no project was converted', () => {
		render(AppHeader, { props });
		expect(messages()).toEqual([]);
	});
});
