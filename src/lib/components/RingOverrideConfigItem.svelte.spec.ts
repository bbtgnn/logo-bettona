import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import RingOverrideConfigItem from './RingOverrideConfigItem.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const preview = createRawSnippet(() => ({ render: () => `<p>preview marker</p>` }));

function open() {
	return userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
}

describe('RingOverrideConfigItem', () => {
	beforeEach(() => switchLocale('en'));

	it('toggling the checkbox calls onToggle with the checked state', async () => {
		let toggled: boolean | null = null;
		render(RingOverrideConfigItem, {
			title: 'Ring 1',
			hasOverride: false,
			onToggle: (v: boolean) => (toggled = v),
			overrideId: 'x-override-0',
			customizeLabel: 'Customize',
			sliders: [],
			preview
		});
		await open();
		await userEvent.click(page.getByRole('checkbox'));
		expect(toggled).toBe(true);
	});

	it('hides sliders when hasOverride is false', async () => {
		render(RingOverrideConfigItem, {
			title: 'Ring 1',
			hasOverride: false,
			onToggle: () => {},
			overrideId: 'x-override-0',
			customizeLabel: 'Customize',
			sliders: [
				{ id: 's1', label: 'Slider one', min: 0, max: 1, step: 0.1, value: 0.5, oninput: () => {} }
			],
			preview
		});
		await open();
		expect(page.getByTestId('s1-input').query()).toBeNull();
	});

	it('shows sliders when hasOverride is true and reports numeric input', async () => {
		let got: number | null = null;
		render(RingOverrideConfigItem, {
			title: 'Ring 1',
			hasOverride: true,
			onToggle: () => {},
			overrideId: 'x-override-0',
			customizeLabel: 'Customize',
			sliders: [
				{
					id: 's1',
					label: 'Slider one',
					min: 0,
					max: 10,
					step: 1,
					value: 3,
					oninput: (v: number) => (got = v)
				}
			],
			preview
		});
		await open();
		// Every ring has the same sliders: whose it is goes in the name, as in the timeline.
		await expect
			.element(page.getByRole('slider', { name: 'Ring 1 · Slider one', exact: true }))
			.toBeInTheDocument();
		await userEvent.fill(page.getByTestId('s1-input'), '7');
		await userEvent.keyboard('{Enter}');
		expect(got).toBe(7);
		// The value of an effect stays within its slider.
		await userEvent.fill(page.getByTestId('s1-input'), '70');
		await userEvent.keyboard('{Enter}');
		expect(got).toBe(10);
	});
});
