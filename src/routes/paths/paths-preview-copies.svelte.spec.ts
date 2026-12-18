import { page } from 'vitest/browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

// Capture every composition handed to the render pipeline so we can assert the
// Tracciati main preview forwards the live `composition.copies` rather than the
// RingPreview default of 8.
const renderCalls: Array<{ composition?: { copies?: number } }> = [];

vi.mock('$lib/geometry/render-pipeline', () => ({
	createRenderPipeline: () => ({
		render: (opts: { composition?: { copies?: number } }) => {
			renderCalls.push(opts);
		},
		dispose: () => {}
	})
}));

import PathsPage from './+page.svelte';
import { withBuiltinCurves } from '$lib/state/builtin-curves';
import { pathLibrary } from '$lib/state/path-library';
import { composition, setCopies } from '$lib/state/composition';

describe('Tracciati main preview copies', () => {
	beforeEach(async () => {
		pathLibrary.entries = withBuiltinCurves([]);
		renderCalls.length = 0;
		setCopies(8);
		await page.viewport(1280, 800);
	});

	it('uses composition.copies for the selected-curve preview, not a fixed 8', async () => {
		setCopies(12);
		render(PathsPage);

		await vi.waitFor(() => {
			expect(renderCalls.some((c) => c.composition?.copies === 12)).toBe(true);
		});

		expect(composition.copies).toBe(12);
	});
});
