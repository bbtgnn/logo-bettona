import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import PatternPanel from './PatternPanel.svelte';
import { layout } from '$lib/state/layout.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

describe('PatternPanel', () => {
	let savedPattern = { ...layout.pattern };
	let savedSingle = { ...layout.single };
	beforeEach(() => {
		switchLocale('en');
		savedPattern = { ...layout.pattern };
		savedSingle = { ...layout.single };
		Object.assign(layout.pattern, { size: 0.25, spacing: 0.1 });
	});
	afterEach(() => {
		Object.assign(layout.pattern, savedPattern);
		Object.assign(layout.single, savedSingle);
		switchLocale('en');
	});

	async function type(testid: string, value: string) {
		await userEvent.fill(page.getByTestId(testid), value);
		await userEvent.keyboard('{Enter}');
	}

	it('shows size and spacing in percent', async () => {
		render(PatternPanel);
		await expect.element(page.getByTestId('pattern-size-input')).toHaveValue(25);
		await expect.element(page.getByTestId('pattern-spacing-input')).toHaveValue(10);
	});

	it('sets the size of the marks, not the Single one', async () => {
		layout.single.size = 0.8;
		render(PatternPanel);
		await type('pattern-size-input', '40');
		expect(layout.pattern.size).toBe(0.4);
		expect(layout.single.size).toBe(0.8);
		await type('pattern-size-input', '5');
		expect(layout.pattern.size).toBe(0.1);
		await type('pattern-size-input', '300');
		expect(layout.pattern.size).toBe(2);
	});

	it('sets the spacing within its limits', async () => {
		render(PatternPanel);
		await type('pattern-spacing-input', '35');
		expect(layout.pattern.spacing).toBe(0.35);
		await type('pattern-spacing-input', '-10');
		expect(layout.pattern.spacing).toBe(0);
		await type('pattern-spacing-input', '900');
		expect(layout.pattern.spacing).toBe(2);
	});

	it.each([
		['en', 'Mark size', 'Spacing'],
		['it', 'Dimensione marchi', 'Spaziatura']
	] as const)('names its controls in %s', async (locale, size, spacing) => {
		// The app remounts its pages on a change of language.
		switchLocale(locale);
		render(PatternPanel);
		await expect.element(page.getByLabelText(size).first()).toBeInTheDocument();
		await expect.element(page.getByLabelText(spacing).first()).toBeInTheDocument();
	});
});
