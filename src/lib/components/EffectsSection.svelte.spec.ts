import { page } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import EffectsSection from './EffectsSection.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('EffectsSection', () => {
	beforeEach(() => switchLocale('en'));

	it('has one card per effect, with Data last and not available yet', async () => {
		render(EffectsSection);
		await expect.element(page.getByRole('button', { name: 'Effects' })).toBeInTheDocument();
		const cards = [...document.querySelectorAll('[data-testid^="effect-card-"]')];
		expect(cards.map((card) => card.getAttribute('data-testid'))).toEqual([
			'effect-card-morph',
			'effect-card-audioBars',
			'effect-card-audioZones',
			'effect-card-dataSeries'
		]);
		await expect.element(page.getByRole('checkbox', { name: 'Data', exact: true })).toBeDisabled();
		await expect
			.element(page.getByTestId('effect-card-dataSeries').getByText('Coming soon'))
			.toBeVisible();
	});
});
