import { page, userEvent } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppShell from './AppShell.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const panel = createRawSnippet(() => ({
	render: () =>
		'<div><details data-testid="part"><summary>Marchio</summary>Copie</details><button>In the panel</button></div>'
}));
const children = createRawSnippet(() => ({ render: () => '<main>Mark</main>' }));

const aside = () => page.getByTestId('app-panel');
const toggle = () => page.getByTestId('panel-toggle');
const part = () => page.getByTestId('part').element() as HTMLDetailsElement;

describe('AppShell', () => {
	beforeEach(async () => {
		switchLocale('it');
		await page.viewport(1280, 800);
		render(AppShell, { props: { panel, children } });
	});

	it('closing the panel keeps what is in it', async () => {
		const details = part();
		details.open = true;
		await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');
		await expect.element(toggle()).toHaveAttribute('aria-controls', 'app-panel');
		await expect.element(toggle()).toHaveAccessibleName('Pannello');
		await expect.element(aside()).not.toHaveAttribute('inert');

		await toggle().click();
		await expect.element(aside()).toHaveAttribute('inert');
		await expect.element(toggle()).toHaveAttribute('aria-expanded', 'false');

		await toggle().click();
		await expect.element(aside()).not.toHaveAttribute('inert');
		await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');
		expect(part()).toBe(details);
		expect(details.open).toBe(true);
	});

	it('Ctrl+B closes and opens the panel', async () => {
		await userEvent.keyboard('{Control>}b{/Control}');
		await expect.element(aside()).toHaveAttribute('inert');
		await userEvent.keyboard('{Meta>}b{/Meta}');
		await expect.element(aside()).not.toHaveAttribute('inert');
		await userEvent.keyboard('b');
		await expect.element(aside()).not.toHaveAttribute('inert');
	});

	it('closing the panel from inside it leaves the focus on its button', async () => {
		(page.getByText('In the panel').element() as HTMLElement).focus();
		await userEvent.keyboard('{Control>}b{/Control}');
		await expect.element(toggle()).toHaveFocus();
	});

	it('closing the panel leaves the focus where it is, outside it', async () => {
		const undo = document.createElement('button');
		document.body.append(undo);
		undo.focus();
		await userEvent.keyboard('{Control>}b{/Control}');
		await expect.element(aside()).toHaveAttribute('inert');
		expect(document.activeElement).toBe(undo);
		undo.remove();
	});
});
