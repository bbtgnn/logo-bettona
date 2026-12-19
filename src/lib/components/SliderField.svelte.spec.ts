import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SliderField from './SliderField.svelte';

const props = (onchange = vi.fn(), value = 5) => ({
	label: 'Copies',
	value,
	min: 1,
	max: 24,
	step: 1,
	onchange,
	testid: 'copies'
});

describe('SliderField', () => {
	it('shows the value in the slider and the number field', async () => {
		render(SliderField, props());
		await expect.element(page.getByText('Copies')).toBeInTheDocument();
		await expect.element(page.getByTestId('copies-input')).toHaveValue(5);
		await expect.element(page.getByTestId('copies-slider')).toBeInTheDocument();
	});

	it('typing a number reports it', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.fill(page.getByTestId('copies-input'), '7');
		expect(onchange).toHaveBeenLastCalledWith(7);
	});

	it('a value outside the slider is reported as typed', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.fill(page.getByTestId('copies-input'), '40');
		expect(onchange).toHaveBeenLastCalledWith(40);
	});

	it('an empty field reports nothing', async () => {
		const onchange = vi.fn();
		render(SliderField, props(onchange));
		await userEvent.fill(page.getByTestId('copies-input'), '');
		expect(onchange).not.toHaveBeenCalled();
	});
});
