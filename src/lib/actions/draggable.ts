import type { Action } from 'svelte/action';

export type DraggableHandlers = {
	onStart?: (e: PointerEvent) => void;
	onMove: (e: PointerEvent) => void;
	/** The end of the drag, also when the browser cuts it short: what was moved stays. */
	onEnd?: (e: PointerEvent) => void;
};

/**
 * Owns a drag's pointer lifecycle for one element: records the active pointer id on
 * down, routes pointermove to onMove only for that pointer, and calls onEnd on up or
 * cancel. Secondary pointers are ignored while a drag is active (pointer-id awareness).
 * The call site supplies the semantic move via the handler closures; the action holds no
 * app logic. Used as an action (not an attachment) so `update` swaps the closures without
 * re-adding listeners.
 *
 * During a drag it listens on the window: a node that is moved in the page meanwhile, like a
 * keyframe dragged past another one, loses its pointer capture and would never see the end.
 */
export const draggable: Action<Element, DraggableHandlers> = (node, initial) => {
	let handlers = initial;
	let activePointer: number | null = null;

	function onDown(event: Event) {
		const e = event as PointerEvent;
		// The same pointer pressing again: its release was never seen.
		if (activePointer !== null && activePointer !== e.pointerId) return;
		activePointer = e.pointerId;
		try {
			// Keeps the cursor of the handle, and hover off everything else.
			node.setPointerCapture(e.pointerId);
		} catch {
			// Best-effort: synthetic events (and some pointer types) have no active
			// pointer to capture. The drag still works via the activePointer guard.
		}
		window.addEventListener('pointermove', onMove, { capture: true });
		window.addEventListener('pointerup', onEnd, { capture: true });
		window.addEventListener('pointercancel', onEnd, { capture: true });
		handlers.onStart?.(e);
	}

	function onMove(e: PointerEvent) {
		if (activePointer !== e.pointerId) return;
		// A mouse with no button held: the release went elsewhere, as to a context menu.
		if (e.pointerType === 'mouse' && e.buttons === 0) return onEnd(e);
		handlers.onMove(e);
	}

	function onEnd(e: PointerEvent) {
		if (activePointer !== e.pointerId) return;
		stop();
		handlers.onEnd?.(e);
	}

	function stop() {
		if (activePointer !== null && node.hasPointerCapture(activePointer)) {
			node.releasePointerCapture(activePointer);
		}
		activePointer = null;
		window.removeEventListener('pointermove', onMove, { capture: true });
		window.removeEventListener('pointerup', onEnd, { capture: true });
		window.removeEventListener('pointercancel', onEnd, { capture: true });
	}

	// layout.css takes touch scrolling off it. Not an inline style: Svelte writes `style`
	// anew when a handle moves.
	node.setAttribute('data-drag', '');
	node.addEventListener('pointerdown', onDown);

	return {
		update(next: DraggableHandlers) {
			handlers = next;
		},
		destroy() {
			stop();
			node.removeEventListener('pointerdown', onDown);
		}
	};
};
