import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import EffectsSection from './EffectsSection.svelte';
import { removeRing } from '$lib/state/animation';
import { composition } from '$lib/state/composition';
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

	it('a ring can go away while its items are open', async () => {
		composition.rings = ['Petals', 'Crown'].map((name) => ({
			id: name,
			name,
			color: '#000',
			curveId: 'builtin-0',
			arrivalCurveId: 'builtin-1',
			morphT: 0
		}));
		render(EffectsSection);
		for (const effect of ['morph', 'audioBars', 'audioZones'])
			await userEvent.click(page.getByTestId(`effect-advanced-${effect}`));
		const petals = page.getByRole('button', { name: 'Petals', exact: true });
		for (const item of petals.elements()) await userEvent.click(item);
		await expect
			.element(page.getByRole('button', { name: 'Remove arrival shape · Petals' }))
			.toBeVisible();

		removeRing(0);
		await expect.element(page.getByTestId('morph-row-0')).toHaveTextContent('Crown');
		expect(page.getByText('Petals').query()).toBeNull();
		// The items of the two audio effects; the one of the morph has no button of its own name.
		expect(page.getByRole('button', { name: 'Crown', exact: true }).elements()).toHaveLength(2);
		await expect.element(page.getByTestId('ring-morph-config-0')).toHaveTextContent('Crown');
	});
});
