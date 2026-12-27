import { page, userEvent } from 'vitest/browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import RingMorphConfigItem from './RingMorphConfigItem.svelte';
import { composition } from '$lib/state/composition';
import { switchLocale } from '$lib/state/locale.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { findCurve } from '$lib/state/curve-links';
import { pathLibrary } from '$lib/state/path-library';
import type { Path, Ring } from '$lib/types';

const PATH: Path = { cmds: ['M', 'L', 'Z'], crds: [0, 0, 10, 0] };

function ring(): Ring {
	return {
		id: 'test-ring',
		color: '#000',
		curveId: 'start',
		arrivalCurveId: 'arrival',
		morphT: 0,
		ringHeightOverride: 0.25
	};
}

describe('RingMorphConfigItem', () => {
	beforeEach(() => {
		switchLocale('en');
		composition.rings = [ring()];
		pathLibrary.entries = withBuiltinCurves([
			{ id: 'start', name: 'Forma', createdAt: 1, path: PATH },
			{ id: 'arrival', name: 'Forma · arrival', createdAt: 1, path: PATH }
		]);
	});

	it('calls the ring by its name', async () => {
		composition.rings = [{ ...ring(), name: 'Petali' }];
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0 });
		await expect.element(page.getByRole('button', { name: 'Petali' })).toBeInTheDocument();
		expect(page.getByText('Ring 1').query()).toBeNull();
	});

	it('can start open', async () => {
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0, startOpen: true });
		await expect
			.element(page.getByRole('button', { name: 'Remove arrival shape' }))
			.toBeInTheDocument();
	});

	it('explains an incompatible shape in the current language', async () => {
		composition.rings = [ring()];
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0 });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 C1 1 2 2 3 3"/></svg>';
		await userEvent.upload(
			page.getByLabelText('Import SVG'),
			new File([svg], 'shape.svg', { type: 'image/svg+xml' })
		);
		await expect.element(page.getByText(/does not work with the morph/)).toBeInTheDocument();
		expect(composition.rings[0].arrivalCurveId).toBe('arrival');
	});

	it('changes or removes the arrival shape; the blend is on the card', async () => {
		composition.rings = [ring()];
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0 });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		await expect
			.element(page.getByRole('button', { name: 'Remove arrival shape' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Load from library' }))
			.toBeInTheDocument();
		expect(page.getByRole('slider').query()).toBeNull();
		await userEvent.click(page.getByRole('button', { name: 'Remove arrival shape' }));
		expect(composition.rings[0].arrivalCurveId).toBeNull();
	});

	it('loading the arrival shape from the library links it, or explains why it cannot', async () => {
		composition.rings = [{ ...ring(), curveId: 'builtin-0', arrivalCurveId: 'builtin-1' }];
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0 });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		const load = async (id: string) => {
			await userEvent.click(page.getByRole('button', { name: 'Load from library' }));
			await page.getByTestId(`library-picker-entry-${id}`).click();
			await page.getByTestId('library-picker-confirm').click();
		};
		await load('builtin-5');
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-5');
		await load('start');
		await expect.element(page.getByText(/does not work with the morph/)).toBeInTheDocument();
		expect(composition.rings[0].arrivalCurveId).toBe('builtin-5');
		expect(findCurve('start')!.path).toEqual(PATH);
	});

	it('shows which curve the arrival shape uses and detaches it from the other rings', async () => {
		composition.rings = [ring(), { ...ring(), id: 'other', name: 'Corona' }];
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0 });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		const info = page.getByTestId('morph-curve-info-0');
		await expect.element(info).toHaveTextContent(/Forma · arrival · also used by Corona/);
		await page.getByTestId('morph-detach-0').click();
		const [first, second] = composition.rings;
		expect(findCurve(first.arrivalCurveId)!.name).toBe('Forma · arrival (copy)');
		expect(first.curveId).toBe('start');
		expect(second.arrivalCurveId).toBe('arrival');
	});

	it('shows the morph preview, primary reference and Try once a target exists', async () => {
		composition.rings = [ring()];
		render(RingMorphConfigItem, { ring: composition.rings[0], index: 0 });
		await userEvent.click(page.getByRole('button', { name: /Ring 1/ }));
		expect(page.getByTestId('ring-morph-preview-try').query()).not.toBeNull();
		await expect.element(page.getByText('Starting shape')).toBeInTheDocument();
	});
});
