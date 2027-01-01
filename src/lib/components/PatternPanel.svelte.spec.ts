import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import PatternPanel from './PatternPanel.svelte';
import { layout } from '$lib/state/layout.svelte';
import { DEFAULT_PATTERN, type PatternParams } from '$lib/geometry/pattern';
import { switchLocale } from '$lib/state/locale.svelte';

describe('PatternPanel', () => {
	let savedPattern = { ...layout.pattern };
	let savedSingle = { ...layout.single };
	beforeEach(() => {
		switchLocale('en');
		savedPattern = { ...layout.pattern };
		savedSingle = { ...layout.single };
		Object.assign(layout.pattern, DEFAULT_PATTERN);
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

	it('each value has its unit', async () => {
		layout.pattern.arrangement = 'bricks';
		layout.pattern.markRotation = 30; // not at its start: Advanced is open
		render(PatternPanel);
		for (const name of ['size', 'spacing', 'row-shift', 'offset-x', 'offset-y']) {
			await expect.element(input(name)).toHaveAccessibleDescription('%');
		}
		for (const name of ['mark-rotation', 'rotation']) {
			await expect.element(input(name)).toHaveAccessibleDescription('°');
		}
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

	const input = (name: string) => page.getByTestId(`pattern-${name}-input`);

	it('offers Grid, Bricks and Hexagons, in this order', async () => {
		render(PatternPanel);
		const group = page.getByRole('group', { name: 'Arrangement' });
		await expect.element(group).toBeInTheDocument();
		const names = [...group.element().querySelectorAll('button')].map((b) => b.textContent?.trim());
		expect(names).toEqual(['Grid', 'Bricks', 'Hexagons']);
		await expect
			.element(page.getByTestId('pattern-arrangement-grid'))
			.toHaveAttribute('aria-pressed', 'true');

		await userEvent.click(page.getByRole('button', { name: 'Hexagons' }));
		expect(layout.pattern.arrangement).toBe('hexagons');
		await expect
			.element(page.getByTestId('pattern-arrangement-hexagons'))
			.toHaveAttribute('aria-pressed', 'true');
	});

	it('keeps Advanced closed until asked', async () => {
		render(PatternPanel);
		await expect.element(input('rotation')).not.toBeVisible();
		await userEvent.click(page.getByTestId('pattern-advanced-toggle'));
		await expect.element(input('rotation')).toBeVisible();
	});

	it.each([
		{ spacingY: 0.1 },
		{ arrangement: 'bricks', rowShift: 0.3 },
		{ markRotation: 5 },
		{ rotation: 30 },
		{ offsetX: 0.1 },
		{ offsetY: 0.1 }
	] satisfies Partial<PatternParams>[])('opens Advanced when %o is set', async (change) => {
		Object.assign(layout.pattern, change);
		render(PatternPanel);
		await expect.element(input('rotation')).toBeVisible();
	});

	it('a row shift kept from Bricks does not open Advanced in Grid, where it is not shown', async () => {
		layout.pattern.rowShift = 0.3;
		render(PatternPanel);
		await expect.element(input('rotation')).not.toBeVisible();
	});

	it('back in Bricks, a kept row shift opens Advanced: it changes the pattern again', async () => {
		layout.pattern.rowShift = 0.3;
		render(PatternPanel);
		await userEvent.click(page.getByRole('button', { name: 'Bricks' }));
		await expect.element(input('row-shift')).toBeVisible();
		await expect.element(input('row-shift')).toHaveValue(30);
	});

	it('Bricks at its usual shift leaves Advanced closed', async () => {
		render(PatternPanel);
		await userEvent.click(page.getByRole('button', { name: 'Bricks' }));
		await expect.element(input('row-shift')).not.toBeVisible();
	});

	it('shows the row shift only in Bricks, and keeps its value', async () => {
		layout.pattern.arrangement = 'bricks';
		layout.pattern.rowShift = 0.25;
		render(PatternPanel);
		await expect.element(input('row-shift')).toHaveValue(25);
		await userEvent.click(page.getByRole('button', { name: 'Grid' }));
		expect(input('row-shift').query()).toBeNull();
		await userEvent.click(page.getByRole('button', { name: 'Bricks' }));
		await expect.element(input('row-shift')).toHaveValue(25);
	});

	it('separates the vertical spacing, and joins it back', async () => {
		layout.pattern.spacing = 0.3;
		render(PatternPanel);
		await userEvent.click(page.getByTestId('pattern-advanced-toggle'));
		expect(input('spacing-y').query()).toBeNull();
		await userEvent.click(page.getByTestId('pattern-spacing-separate'));
		await expect.element(input('spacing-y')).toHaveValue(30);
		await expect.element(page.getByText('Horizontal spacing', { exact: true })).toBeInTheDocument();
		await type('pattern-spacing-y-input', '50');
		expect(layout.pattern).toMatchObject({ spacing: 0.3, spacingY: 0.5 });

		await userEvent.click(page.getByTestId('pattern-spacing-separate'));
		expect(layout.pattern.spacingY).toBeNull();
		await expect.element(page.getByText('Spacing', { exact: true })).toBeInTheDocument();
		expect(input('spacing-y').query()).toBeNull();
	});

	it('each advanced field writes its value, within its limits', async () => {
		Object.assign(layout.pattern, { arrangement: 'bricks', spacingY: 0.1 });
		render(PatternPanel);
		await type('pattern-spacing-y-input', '900');
		await type('pattern-row-shift-input', '150');
		await type('pattern-mark-rotation-input', '-15');
		await type('pattern-rotation-input', '400');
		await type('pattern-offset-x-input', '80');
		await type('pattern-offset-y-input', '-20');
		expect(layout.pattern).toMatchObject({
			spacingY: 2,
			rowShift: 1,
			markRotation: 345,
			rotation: 40,
			offsetX: 0.5,
			offsetY: -0.2
		});
	});

	it.each([
		[
			'en',
			['Mark size', 'Horizontal spacing', 'Vertical spacing', 'Row shift'],
			['Mark rotation', 'Pattern rotation', 'Offset X', 'Offset Y'],
			['Arrangement', 'Advanced', 'Separate horizontal / vertical spacing']
		],
		[
			'it',
			['Dimensione marchi', 'Spaziatura orizzontale', 'Spaziatura verticale', 'Sfalsamento righe'],
			['Rotazione marchi', 'Rotazione pattern', 'Spostamento X', 'Spostamento Y'],
			['Disposizione', 'Avanzate', 'Spaziatura orizz. / vert. separate']
		]
	] as const)('names its controls in %s', async (locale, first, second, texts) => {
		// The app remounts its pages on a change of language.
		switchLocale(locale);
		Object.assign(layout.pattern, { arrangement: 'bricks', spacingY: 0.1 });
		render(PatternPanel);
		for (const name of [...first, ...second]) {
			await expect.element(page.getByLabelText(name).first()).toBeInTheDocument();
		}
		for (const text of texts) {
			await expect.element(page.getByText(text, { exact: true })).toBeInTheDocument();
		}
	});
});
