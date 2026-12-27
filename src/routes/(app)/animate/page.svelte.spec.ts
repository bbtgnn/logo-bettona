import { page } from 'vitest/browser';
import { describe, expect, it, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AnimatePage from './+page.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('Animate page', () => {
	beforeEach(() => switchLocale('en'));

	it('has the effects after the audio source', async () => {
		render(AnimatePage);
		const effects = page.getByRole('button', { name: 'Effects', exact: true });
		await expect.element(effects).toBeInTheDocument();
		const source = page.getByRole('group', { name: 'Audio source' }).element();
		expect(source.compareDocumentPosition(effects.element())).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('starts with the audio source, once', async () => {
		render(AnimatePage);
		const groups = page.getByRole('group', { name: 'Audio source' });
		await expect.element(groups).toBeInTheDocument();
		expect(groups.elements()).toHaveLength(1);
		const first = document.querySelector('[data-testid^="layer-toggle-"]')!;
		expect(groups.element().compareDocumentPosition(first)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});

	it('shows no static kaleidoscope sliders', async () => {
		render(AnimatePage);
		await expect.element(page.getByTestId('layer-toggle-audioBars')).toBeInTheDocument();
		expect(page.getByLabelText('Animate Global rotation').query()).toBeNull();
		expect(page.getByLabelText('Sectors', { exact: true }).query()).toBeNull();
	});
});
