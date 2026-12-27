import { afterEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { exportStatus } from './export-status.svelte';
import { history } from './history.svelte';
import { layout, setLayoutMode } from './layout.svelte';
import { closeStep } from './fixtures/curve-project';

describe('export status', () => {
	afterEach(() => {
		exportStatus.rendering = false;
		setLayoutMode('single');
		flushSync();
	});

	it('undo waits for the end of a recording', () => {
		setLayoutMode('single');
		closeStep();
		setLayoutMode('pattern');
		closeStep();

		exportStatus.rendering = true;
		flushSync();
		history.undo();
		flushSync();
		expect(layout.mode).toBe('pattern');

		exportStatus.rendering = false;
		flushSync();
		history.undo();
		flushSync();
		expect(layout.mode).toBe('single');
	});
});
