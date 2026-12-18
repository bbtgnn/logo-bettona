import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import RingCurveInfo from './RingCurveInfo.svelte';
import { composition, renameRing } from '$lib/state/composition';
import type { CurveSlot } from '$lib/state/curve-links';
import { PETAL, WIDE, curve, project, ring } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';

const info = () => page.getByTestId('ring-curve-info-0');
const detach = () => page.getByTestId('ring-detach-0');
const show = (curveSlot?: CurveSlot) =>
	render(RingCurveInfo, { ring: composition.rings[0], index: 0, curveSlot });

describe('RingCurveInfo', () => {
	beforeEach(() => {
		switchLocale('it');
	});

	it('shows the translated name of a base curve, which can always be detached', async () => {
		project([ring('a', 'builtin-0')]);
		show();
		await expect.element(info()).toHaveTextContent(/^Forma Curva 1\s+Stacca$/);
		expect(info().element().textContent).not.toContain('usata anche da');
		await expect.element(detach()).toBeEnabled();
		await expect
			.element(detach())
			.toHaveAttribute('title', 'Crea una copia usata solo da questo anello');
	});

	it('names the other rings using the curve, each once and as they are called now', async () => {
		project(
			[
				ring('a', 'u1', 'u1'),
				{ ...ring('b', 'u1', 'u1'), name: 'Corona' },
				ring('c', 'u2'),
				ring('d', 'u2', 'u1')
			],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		show();
		await expect
			.element(info())
			.toHaveTextContent(
				/^Forma Petali · usata anche da Corona, Anello 4 · usata anche come forma di arrivo\s+Stacca$/
			);
		renameRing(1, 'Bordo');
		await expect.element(info()).toHaveTextContent('usata anche da Bordo, Anello 4');
	});

	it('a curve of its own cannot be detached', async () => {
		project(
			[ring('a', 'u1'), ring('b', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		show();
		await expect.element(info()).toHaveTextContent('Petali');
		expect(info().element().textContent).not.toContain('usata anche da');
		await expect.element(detach()).toBeDisabled();
	});

	it('detaches the arrival shape from the starting one of the same ring', async () => {
		project([ring('a', 'u1', 'u1')], [curve('u1', 'Petali', PETAL)]);
		const { rerender } = show('arrival');
		const arrivalInfo = page.getByTestId('morph-curve-info-0');
		await expect
			.element(arrivalInfo)
			.toHaveTextContent(/^Forma di arrivo Petali · usata anche come forma di partenza\s+Stacca$/);
		await page.getByTestId('morph-detach-0').click();
		expect(composition.rings[0].curveId).toBe('u1');
		await rerender({ ring: composition.rings[0], index: 0, curveSlot: 'arrival' });
		await expect
			.element(arrivalInfo)
			.toHaveTextContent(/^Forma di arrivo Petali \(copia\)\s+Stacca$/);
		await expect.element(page.getByTestId('morph-detach-0')).toBeDisabled();
	});

	it('shows nothing without a curve', () => {
		project([ring('a', 'gone')]);
		const { container } = show();
		expect(container.textContent!.trim()).toBe('');
		expect(info().query()).toBeNull();
	});

	it('shows the curve with its thumbnail', async () => {
		project([ring('a', 'builtin-0')]);
		show();
		await expect.element(page.getByTestId('ring-curve-thumbnail-0')).toBeInTheDocument();
	});

	it('puts the given actions before Detach', async () => {
		project([ring('a', 'builtin-0')]);
		const actions = createRawSnippet(() => ({ render: () => '<button>Change</button>' }));
		render(RingCurveInfo, { ring: composition.rings[0], index: 0, actions });
		const labels = [...info().element().querySelectorAll('button')].map((b) =>
			b.textContent?.trim()
		);
		expect(labels).toEqual(['Change', 'Stacca']);
	});
});
