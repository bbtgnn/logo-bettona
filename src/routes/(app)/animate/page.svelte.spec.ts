import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AnimatePage from './+page.svelte';
import { composition } from '$lib/state/composition';
import { selection } from '$lib/state/selection.svelte';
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

	it('edits an arrival shape in the panel, until Done', async () => {
		composition.rings = [
			{ id: 'a', color: '#000', curveId: 'builtin-0', arrivalCurveId: 'builtin-1', morphT: 0 }
		];
		render(AnimatePage);
		await userEvent.click(page.getByTestId('effect-advanced-morph'));
		await userEvent.click(page.getByTestId('morph-edit-0'));
		const panel = page.getByTestId('curve-editor-panel');
		await expect.element(panel).toHaveTextContent('Edit “Curve 2”');
		expect(selection.editedArrivalId).toBe('a');
		await userEvent.click(page.getByTestId('curve-editor-panel-done'));
		await expect.element(panel).not.toBeInTheDocument();
		expect(selection.editedArrivalId).toBeNull();
	});
});
