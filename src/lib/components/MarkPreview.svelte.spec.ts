import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { RenderInput } from '$lib/geometry/render-pipeline';

// Capture what the preview hands to the render pipeline: the drawing itself is the
// pipeline's job and has its own tests.
const renderCalls: RenderInput[] = [];

vi.mock('$lib/geometry/render-pipeline', () => ({
	createRenderPipeline: () => ({
		render: (input: RenderInput) => {
			renderCalls.push(input);
			return {
				renderedCount: 0,
				skippedCount: 0,
				warnings: [],
				renderDurationMs: 0,
				boundSide: 0,
				ringItems: []
			};
		},
		dispose: () => {}
	})
}));

import MarkPreview from './MarkPreview.svelte';
import { CANDIDATE_RING_ID } from '$lib/geometry/mark-highlight';
import { composition, setCopies } from '$lib/state/composition';
import { updateEntryPath } from '$lib/state/path-library';
import { LINE, PETAL, WIDE, curve, project, ring } from '$lib/state/fixtures/curve-project';

const last = () => renderCalls[renderCalls.length - 1];
const drawnRings = () => last().composition.rings;

describe('MarkPreview', () => {
	beforeEach(() => {
		renderCalls.length = 0;
		setCopies(8);
	});

	it('draws the mark as it is when a ring uses the curve', async () => {
		project(
			[ring('a', 'u1'), ring('b', 'u2')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		render(MarkPreview, { curveId: 'u2' });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		expect(drawnRings().map((r) => r.id)).toEqual(['a', 'b']);
		expect(drawnRings().map((r) => r.templatePath)).toEqual([PETAL, WIDE]);
	});

	it('adds the curve as a new outer ring when no ring uses it', async () => {
		project([ring('a', 'u1')], [curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]);
		render(MarkPreview, { curveId: 'u2' });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		expect(drawnRings().map((r) => r.id)).toEqual(['a', CANDIDATE_RING_ID]);
		expect(drawnRings()[1]).toMatchObject({ templatePath: WIDE, secondaryTemplatePath: null });
	});

	it("draws the mark with each ring's own copies", async () => {
		project([ring('a', 'u1')], [curve('u1', 'Petali', PETAL)]);
		composition.rings = [{ ...composition.rings[0], copiesOverride: 5 }];
		render(MarkPreview, { curveId: 'u1' });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		expect(last().composition.copies).toBe(8);
		expect(drawnRings()[0].copiesOverride).toBe(5);
	});

	it('redraws when the curve changes', async () => {
		project([ring('a', 'u1')], [curve('u1', 'Petali', PETAL)]);
		render(MarkPreview, { curveId: 'u1' });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		updateEntryPath('u1', LINE);
		await vi.waitFor(() => expect(drawnRings()[0].templatePath).toEqual(LINE));
	});

	it('a ring without a curve does not stop the others', async () => {
		project([ring('a', null), ring('b', 'u1')], [curve('u1', 'Petali', PETAL)]);
		render(MarkPreview, { curveId: 'u1' });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		expect(drawnRings().map((r) => r.templatePath)).toEqual([null, PETAL]);
	});

	it('shows the mark still', async () => {
		project([ring('a', 'u1')], [curve('u1', 'Petali', PETAL)]);
		render(MarkPreview, { curveId: 'u1', size: 300 });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		expect(last()).toMatchObject({
			ignoreWave: true,
			ignoreZoneDrive: true,
			viewport: { width: 300, height: 300, padding: 20 }
		});
	});

	it('shows the result of applying when given a target', async () => {
		project(
			[ring('a', 'u1'), ring('b', 'u1')],
			[curve('u1', 'Petali', PETAL), curve('u2', 'Larga', WIDE)]
		);
		// Inside `props`: a top-level `target` is read as where to mount.
		render(MarkPreview, { props: { curveId: 'u2', target: { kind: 'existing', index: 0 } } });
		await vi.waitFor(() => expect(renderCalls.length).toBeGreaterThan(0));
		expect(drawnRings().map((r) => r.templatePath)).toEqual([WIDE, PETAL]);
	});
});
