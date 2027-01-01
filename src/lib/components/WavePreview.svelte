<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import paper from 'paper';
	import type { Path, DrawableRing } from '$lib/types';
	import { composeRingTemplate } from '$lib/geometry/compose-ring';
	import { buildRingPath } from '$lib/geometry/bend';
	import { paperCanvas, fitPreviewToView } from './paper-canvas.svelte';
	import { still } from '$lib/state/screen.svelte';

	// Parametric, audio-free preview of the wave the sliders sculpt. It renders the
	// SAME bent ring the engine does (buildRingPath), so ringHeight, copies and the
	// smooth taper all shape it faithfully — a flat petal could not show ringHeight,
	// which only bites once x→angle / y→radius. Two overlaid layers show the envelope
	// the audio modulates between: a static "rest" outline (amplitude 0, what silence
	// looks like) and a translucent "reach" fill at full amplitude (= waveAmplitudeGain,
	// audio maxed on that ring), animated by the phase at wavePhaseSpeed.
	let {
		template,
		copies,
		ringHeight,
		crests,
		amplitude,
		phaseSpeed
	}: {
		template: Path | null;
		copies: number;
		ringHeight: number;
		crests: number;
		amplitude: number;
		phaseSpeed: number;
	} = $props();

	const PREVIEW_RADIUS = 100;

	// Phase advances with real time, scaled by phaseSpeed — the same travelling-wave
	// motion the audioBars driver applies. rAF is the only way to drive it; reading
	// phaseSpeed reactively restarts the cadence when the slider moves. It stops out of sight:
	// what is closed stays in the page, and would be drawn for nobody.
	let phase = $state(0);
	let inSight = $state(false);
	$effect(() => {
		if (still.current || !inSight) return;
		const speed = phaseSpeed;
		let last = performance.now();
		let raf = requestAnimationFrame(function loop(now: number) {
			phase += ((now - last) / 1000) * speed;
			last = now;
			raf = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(raf);
	});

	function watchSight(element: Element) {
		const observer = new IntersectionObserver((entries) => {
			inSight = entries.at(-1)!.isIntersecting;
		});
		observer.observe(element);
		return () => observer.disconnect();
	}

	function draw(scope: paper.PaperScope) {
		scope.project.clear();

		if (template) {
			const baseRing: DrawableRing = {
				id: 'wave-preview-ring',
				color: '#000000',
				templatePath: template,
				secondaryTemplatePath: null,
				morphT: 0,
				ringHeight
			};
			const effectiveCopies = Math.max(1, Math.floor(copies));

			// reach: full-amplitude wave on the primary template, translucent fill.
			const reach = buildRingPath(
				{
					...baseRing,
					templatePath: composeRingTemplate({
						...baseRing,
						wave: { amplitude, crests, phase }
					}).path
				},
				PREVIEW_RADIUS,
				effectiveCopies,
				scope
			);
			if (reach) {
				reach.fillColor = new paper.Color(0, 0, 0, 0.18);
				reach.strokeColor = null;
			}

			// rest: silent shape, crisp outline (strokeScaling off so fit doesn't fatten it).
			const rest = buildRingPath(baseRing, PREVIEW_RADIUS, effectiveCopies, scope);
			if (rest) {
				rest.fillColor = null;
				rest.strokeColor = new paper.Color(0, 0, 0);
				rest.strokeWidth = 1;
				rest.strokeScaling = false;
			}

			fitPreviewToView(scope);
		}

		scope.view.update();
	}
</script>

<div
	class="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded border bg-muted/50"
>
	<span
		class="absolute top-2 left-2 rounded bg-background/80 px-1.5 py-0.5 text-xs text-muted-foreground"
	>
		{m.animate_wave_preview()}
	</span>
	{#if !template}
		<span class="text-xs text-muted-foreground">{m.animate_preview_no_shape()}</span>
	{/if}
	<canvas
		{@attach paperCanvas(draw)}
		{@attach watchSight}
		width="200"
		height="200"
		class="h-full w-full"
		aria-hidden="true"
	></canvas>
</div>
