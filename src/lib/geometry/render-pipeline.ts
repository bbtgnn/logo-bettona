import paper from 'paper';
import type { DrawableComposition, DrawableRing } from '$lib/types';
import { buildRingPath } from './bend';
import { composeRingTemplate } from './compose-ring';
import { computeRingRadii } from './ring-radii';
import { resolveRingCopies } from './ring-copies';
import { markFrame, type Placement } from './placement';

type RenderViewport = {
	width: number;
	height: number;
	padding?: number;
};

export type RenderInput = {
	composition: DrawableComposition;
	scope: paper.PaperScope;
	viewport: RenderViewport;
	/**
	 * When true, the cymatic wave rides each ring's PRIMARY template (path A) and the
	 * stored `morphT` is bypassed for this render — without mutating it, so the other
	 * modes that depend on morphT are untouched. Used by audioBars mode so the rest
	 * shape is the petal the user actually authored, not a residual morph blend.
	 */
	ignoreMorph?: boolean;
	/** When true, skip the audio wave, so a still view shows the mark without it. */
	ignoreWave?: boolean;
	/**
	 * When set (finite, > 0), apply this fixed scale + recenter in the finalize phase
	 * instead of the bounds-derived `fitToView`. Lets audioZones hold a stable scale so
	 * opening petals extend toward the canvas edge instead of being re-fitted away.
	 */
	fitScale?: number;
	/** When true, skip zone deformation: still views, and measuring the rest pose. */
	ignoreZoneDrive?: boolean;
	/**
	 * When set, render twice: first measure the rest pose with zone drive ignored, then
	 * render the deformed pose at a fixed scale that leaves `fraction` headroom for opening
	 * petals. Hides the two-pass ordering behind the interface so every caller — the visible
	 * canvas and the kaleidoscope tile alike — gets the same stable audioZones scale.
	 */
	restFit?: { fraction: number };
	/**
	 * Where a flat layout puts the mark (Singolo's placement, or Pattern's central mark): its
	 * longest side as a share of the viewport's short side, its centre moved by a share of the
	 * width and height. Without it the mark fills the viewport less the padding, centred.
	 */
	placement?: Placement;
};

export type RenderResult = {
	renderedCount: number;
	skippedCount: number;
	warnings: string[];
	renderDurationMs: number;
	/** Max side of the united layer bounds BEFORE fitting; 0 when empty. */
	boundSide: number;
	/** The item drawn for each ring, in drawing order (outermost first); skipped rings are absent. */
	ringItems: { ringId: string; item: paper.Item }[];
};

export class RenderPipelineError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'RenderPipelineError';
	}
}

function toPipelineError(error: unknown, context: string): RenderPipelineError {
	if (error instanceof RenderPipelineError) return error;
	const details = error instanceof Error ? error.message : String(error);
	return new RenderPipelineError(`${context}: ${details}`);
}

/**
 * Fixed render scale for a rest pose: places the mark at `restFraction` of the
 * available square, leaving headroom for petals to open. Returns 1 (no scaling)
 * for a degenerate bound or viewport.
 */
export function computeRestScale(
	boundSide: number,
	viewport: { width: number; height: number; padding?: number },
	restFraction: number,
	placement?: Placement
): number {
	const available = markFrame(viewport, placement).side;
	if (!Number.isFinite(boundSide) || boundSide <= 0 || available <= 0) return 1;
	return (available * restFraction) / boundSide;
}

export function createRenderPipeline(): {
	render: (input: RenderInput) => RenderResult;
	dispose: () => void;
} {
	function assertViewport(viewport: RenderViewport): void {
		if (viewport.width <= 0 || viewport.height <= 0) {
			throw new RenderPipelineError('Viewport width and height must be greater than zero');
		}
	}

	function assertScope(scope: unknown): asserts scope is paper.PaperScope {
		if (
			!scope ||
			typeof scope !== 'object' ||
			typeof (scope as { activate?: unknown }).activate !== 'function' ||
			typeof (scope as { project?: unknown }).project !== 'object' ||
			!(scope as { project: { activeLayer?: unknown } }).project?.activeLayer ||
			typeof (scope as { project: { clear?: unknown } }).project.clear !== 'function' ||
			typeof (scope as { view?: unknown }).view !== 'object' ||
			typeof (scope as { view: { update?: unknown } }).view?.update !== 'function'
		) {
			throw new RenderPipelineError('Render input scope is missing or invalid');
		}
	}

	function assertComposition(composition: unknown): asserts composition is DrawableComposition {
		if (
			!composition ||
			typeof composition !== 'object' ||
			!Array.isArray((composition as { rings?: unknown }).rings) ||
			typeof (composition as { baseRadius?: unknown }).baseRadius !== 'number' ||
			typeof (composition as { ringIncrement?: unknown }).ringIncrement !== 'number'
		) {
			throw new RenderPipelineError('Render input composition is missing or invalid');
		}
	}

	function unionBounds(scope: paper.PaperScope): paper.Rectangle | null {
		const items = scope.project.activeLayer.children;
		if (items.length === 0) return null;
		let bounds = items[0].bounds.clone();
		for (let i = 1; i < items.length; i++) bounds = bounds.unite(items[i].bounds);
		return bounds;
	}

	function fitToView(
		scope: paper.PaperScope,
		viewport: RenderViewport,
		bounds: paper.Rectangle,
		placement: Placement | undefined
	): void {
		if (bounds.width === 0 || bounds.height === 0) return;

		const frame = markFrame(viewport, placement);
		if (frame.side <= 0) return;

		const scale = frame.side / Math.max(bounds.width, bounds.height);
		scope.project.activeLayer.scale(scale, bounds.center);
		scope.project.activeLayer.position = new paper.Point(frame.centerX, frame.centerY);
	}

	function applyFixedScale(
		scope: paper.PaperScope,
		fitScale: number,
		bounds: paper.Rectangle,
		viewport: RenderViewport,
		placement: Placement | undefined
	): void {
		const frame = markFrame(viewport, placement);
		scope.project.activeLayer.scale(fitScale, bounds.center);
		scope.project.activeLayer.position = new paper.Point(frame.centerX, frame.centerY);
	}

	function renderOnce(input: RenderInput): RenderResult {
		const startedAt = performance.now();
		try {
			assertScope(input.scope);
			assertViewport(input.viewport);
			assertComposition(input.composition);
		} catch (error) {
			throw toPipelineError(error, 'Render pipeline failed during input validation');
		}

		const { composition, scope, viewport } = input;
		const warnings: string[] = [];
		let renderedCount = 0;
		let skippedCount = 0;
		const ringItems: RenderResult['ringItems'] = [];

		try {
			scope.activate();
			scope.view.viewSize = new paper.Size(viewport.width, viewport.height);
			scope.project.clear();
		} catch (error) {
			throw toPipelineError(error, 'Render pipeline failed during setup phase');
		}

		const radii = computeRingRadii(composition);

		for (let i = composition.rings.length - 1; i >= 0; i--) {
			try {
				const ring = composition.rings[i];
				const copies = resolveRingCopies(ring, composition.copies);
				if (copies <= 0) {
					throw new Error('composition copies must be greater than zero');
				}

				// Template-space prep (morph → wave) is pure; zone deformation stays in
				// polar space inside buildRingPath below. See compose-ring.ts / ADR-0001.
				const composed = composeRingTemplate(ring, {
					ignoreMorph: input.ignoreMorph,
					ignoreWave: input.ignoreWave
				});
				if (composed.morphWarning) {
					warnings.push(`Ring ${i} morph fallback: ${composed.morphWarning}`);
				}
				let effectiveRing: DrawableRing = { ...ring, templatePath: composed.path };

				// Zone deformation (audioZones mode) is applied inside buildRingPath in final
				// polar space, driven by ring.zoneDrive. Strip the drive when measuring the
				// rest pose so the fixed scale is taken from the undeformed shape.
				if (input.ignoreZoneDrive && effectiveRing.zoneDrive) {
					effectiveRing = { ...effectiveRing, zoneDrive: null };
				}

				const radius = radii[i];
				const ringPath = buildRingPath(effectiveRing, radius, copies, scope);

				if (!ringPath) {
					skippedCount += 1;
					warnings.push(`Ring ${i} skipped: template path is not renderable`);
					continue;
				}

				ringPath.fillColor = new paper.Color(effectiveRing.color);
				ringPath.strokeColor = null;
				ringItems.push({ ringId: ring.id, item: ringPath });
				renderedCount += 1;
			} catch (error) {
				skippedCount += 1;
				const details = error instanceof Error ? error.message : String(error);
				warnings.push(`Ring ${i} skipped: render failure (${details})`);
			}
		}

		let boundSide = 0;
		try {
			const bounds = unionBounds(scope);
			boundSide = bounds ? Math.max(bounds.width, bounds.height) : 0;
			if (bounds) {
				if (input.fitScale && Number.isFinite(input.fitScale) && input.fitScale > 0) {
					applyFixedScale(scope, input.fitScale, bounds, viewport, input.placement);
				} else {
					fitToView(scope, viewport, bounds, input.placement);
				}
			}
			scope.view.update();
		} catch (error) {
			throw toPipelineError(error, 'Render pipeline failed during finalize phase');
		}

		return {
			renderedCount,
			skippedCount,
			warnings,
			renderDurationMs: performance.now() - startedAt,
			boundSide,
			ringItems
		};
	}

	function render(input: RenderInput): RenderResult {
		if (input.restFit && input.restFit.fraction > 0) {
			// First pass: measure the rest pose (zone drive ignored, no fixed scale).
			const rest = renderOnce({
				...input,
				ignoreZoneDrive: true,
				fitScale: undefined,
				restFit: undefined
			});
			// Second pass: render the deformed pose at the headroom-derived fixed scale so
			// opening petals extend toward the reserved edge instead of being re-fitted away.
			const fitScale = computeRestScale(
				rest.boundSide,
				input.viewport,
				input.restFit.fraction,
				input.placement
			);
			return renderOnce({ ...input, fitScale, restFit: undefined });
		}
		return renderOnce(input);
	}

	function dispose(): void {
		// Task 2 boundary: disposal lifecycle is intentionally deferred.
	}

	return { render, dispose };
}
