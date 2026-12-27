import { page } from 'vitest/browser';
import { describe, expect, it, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AnimatePage from './+page.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('Animate page', () => {
	beforeEach(() => switchLocale('en'));

	it('renders the per-layer windows with their switches', async () => {
		render(AnimatePage);
		await expect.element(page.getByTestId('layer-toggle-dataSeries')).toBeInTheDocument();
		await expect.element(page.getByTestId('layer-toggle-audioBars')).toBeInTheDocument();
		await expect.element(page.getByTestId('layer-toggle-audioZones')).toBeInTheDocument();
	});

	it('starts with the audio source, once', async () => {
		render(AnimatePage);
		const groups = page.getByRole('group', { name: 'Audio source' });
		await expect.element(groups).toBeInTheDocument();
		expect(groups.elements()).toHaveLength(1);
		const first = document.querySelector('[data-testid^="layer-toggle-"]')!;
		expect(groups.element().compareDocumentPosition(first)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});

	it('shows the kaleidoscope audio section but no static sliders', async () => {
		render(AnimatePage);
		await expect.element(page.getByTestId('layer-toggle-kaleidoscope')).toBeInTheDocument();
		expect(page.getByLabelText('Animate Global rotation').query()).toBeNull();
		expect(page.getByLabelText('Sectors', { exact: true }).query()).toBeNull();
	});
});
