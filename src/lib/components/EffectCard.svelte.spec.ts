import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import EffectCard from './EffectCard.svelte';
import { animationState, setLayerEnabled } from '$lib/state/animation';
import { switchLocale } from '$lib/state/locale.svelte';

const text = (content: string) => createRawSnippet(() => ({ render: () => `<p>${content}</p>` }));

describe('EffectCard', () => {
	beforeEach(() => {
		switchLocale('en');
		setLayerEnabled('audioBars', false);
	});

	it('is called by the name of the effect, and its switch turns it on and off', async () => {
		render(EffectCard, { layer: 'audioBars', title: 'Audio wave' });
		const toggle = page.getByRole('checkbox', { name: 'Audio wave', exact: true });
		await expect.element(toggle).not.toBeChecked();
		await userEvent.click(toggle);
		expect(animationState.layers.audioBars).toBe(true);
		await expect.element(toggle).toBeChecked();
		await userEvent.click(toggle);
		expect(animationState.layers.audioBars).toBe(false);
	});

	it('shows the base part also while the effect is off, and the advanced one when opened', async () => {
		render(EffectCard, {
			layer: 'audioBars',
			title: 'Audio wave',
			children: text('base part'),
			advanced: text('advanced part')
		});
		await expect.element(page.getByText('base part')).toBeVisible();
		await expect.element(page.getByText('advanced part')).not.toBeVisible();
		await userEvent.click(page.getByRole('button', { name: 'Advanced · Audio wave', exact: true }));
		await expect.element(page.getByText('advanced part')).toBeVisible();
	});

	it('has no advanced part when there is none', async () => {
		render(EffectCard, { layer: 'dataSeries', title: 'Data', note: 'Coming soon', disabled: true });
		await expect.element(page.getByText('Coming soon')).toBeVisible();
		await expect.element(page.getByRole('checkbox')).toBeDisabled();
		expect(page.getByTestId('effect-advanced-dataSeries').query()).toBeNull();
	});
});
