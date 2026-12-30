import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { exportStatus } from '$lib/state/export-status.svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const { cancelVideoExport } = vi.hoisted(() => ({ cancelVideoExport: vi.fn() }));
vi.mock('$lib/export/export-video', async (original) => ({
	...(await original<typeof import('$lib/export/export-video')>()),
	cancelVideoExport
}));

import RecordingStatus from './RecordingStatus.svelte';

describe('RecordingStatus', () => {
	beforeEach(() => {
		switchLocale('it');
		Object.assign(exportStatus, { rendering: true, progress: 0 });
	});
	afterEach(() => {
		Object.assign(exportStatus, { rendering: false, progress: 0 });
	});

	it('shows how far the recording is, and stops it', async () => {
		render(RecordingStatus);
		exportStatus.progress = 0.45;
		const bar = page.getByRole('progressbar', { name: 'Esporta video' });
		await expect.element(bar).toHaveAttribute('aria-valuenow', '45');
		await expect.element(page.getByText('Registro il video… 45%')).toBeInTheDocument();
		const stop = page.getByTestId('export-video-cancel');
		await expect.element(stop).toHaveTextContent('Interrompi');
		await expect.element(stop).toHaveFocus();
		await stop.click();
		expect(cancelVideoExport).toHaveBeenCalledOnce();
	});
});
