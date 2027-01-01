import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { switchLocale } from '$lib/state/locale.svelte';

const animApi = vi.hoisted(() => ({
	loadAudioFile: vi.fn<(file: File) => Promise<void>>(async () => {}),
	removeSong: vi.fn(),
	audioSource: {
		getPeaks: vi.fn(() => [] as { min: number; max: number }[]),
		getDuration: vi.fn(() => 0),
		getCurrentTime: vi.fn(() => 0),
		seek: vi.fn(),
		setRegion: vi.fn(),
		getRegion: vi.fn(() => ({ start: 0, end: 0 })),
		setLoopRegion: vi.fn(),
		isLoopRegion: vi.fn(() => false)
	}
}));

// The state is the real one: the panel follows it. What touches the audio is replaced.
vi.mock('$lib/state/animation', async (original) => ({
	...(await original<typeof import('$lib/state/animation')>()),
	...animApi
}));

import { animationState } from '$lib/state/animation';
import { dismissToast, toasts } from '$lib/state/toasts.svelte';
import AudioFilePanel from './AudioFilePanel.svelte';

const advanced = page.getByTestId('audio-advanced-toggle');
const canvas = () => document.querySelector('canvas');

function songLoaded(name = 'brano.mp3', seconds = 151, region = { start: 0, end: seconds }) {
	animApi.audioSource.getDuration.mockReturnValue(seconds);
	animApi.audioSource.getRegion.mockReturnValue(region);
	Object.assign(animationState, { audioFileName: name, audioReady: true });
}

async function choose(file: File) {
	await userEvent.upload(page.elementLocator(document.querySelector('#audio-file-input')!), file);
}

describe('AudioFilePanel', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		switchLocale('en');
		Object.assign(animationState, {
			audioSource: 'file',
			audioReady: false,
			audioFileName: null
		});
		animApi.loadAudioFile.mockReset().mockResolvedValue();
		animApi.audioSource.getDuration.mockReturnValue(0);
		animApi.audioSource.getPeaks.mockReturnValue([]);
		animApi.audioSource.getRegion.mockReturnValue({ start: 0, end: 0 });
	});

	it('shows drop zone with "browse" affordance when no file loaded', async () => {
		render(AudioFilePanel);
		await expect.element(page.getByText(/drop audio file|browse/i)).toBeInTheDocument();
		expect(page.getByText(/again: after a reload/).query()).toBeNull();
	});

	it('loads the chosen file and then shows it, without a remount', async () => {
		animApi.loadAudioFile.mockImplementation(async (file) => songLoaded(file.name));
		render(AudioFilePanel);
		await choose(new File(['x'], 'bettona.mp3', { type: 'audio/mpeg' }));
		expect(animApi.loadAudioFile.mock.calls[0][0].name).toBe('bettona.mp3');
		await expect.element(page.getByTestId('audio-song')).toHaveTextContent('bettona.mp3 · 2:31');
	});

	it('after a reload asks for the same song', async () => {
		animationState.audioFileName = 'brano.mp3';
		render(AudioFilePanel);
		const ask = page.getByText(/Choose “brano\.mp3” again/);
		await expect.element(ask).toBeInTheDocument();
		const zone = page.getByText(/drop audio file/i).element();
		expect(ask.element().compareDocumentPosition(zone)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});

	it('shows name and length of the song, and that Play is in the timeline', async () => {
		songLoaded();
		render(AudioFilePanel);
		await expect.element(page.getByTestId('audio-song')).toHaveTextContent('brano.mp3 · 2:31');
		await expect.element(page.getByRole('button', { name: 'Replace' })).toBeInTheDocument();
		await expect
			.element(page.getByText('Press Play in the timeline to hear it.'))
			.toBeInTheDocument();
		expect(page.getByRole('button', { name: /^(play|pause)$/i }).query()).toBeNull();
	});

	describe('Remove', () => {
		const restore = vi.fn<() => Promise<void>>();
		let canRestore = true;
		const notices = () => toasts.items.map((t) => t.message);
		async function remove() {
			songLoaded();
			animApi.removeSong.mockReturnValue({ restore, canRestore: () => canRestore });
			render(AudioFilePanel);
			await userEvent.click(page.getByRole('button', { name: 'Remove' }));
		}
		beforeEach(() => {
			canRestore = true;
			restore.mockReset().mockResolvedValue();
			for (const { id } of toasts.items) dismissToast(id);
		});

		it('forgets the song and says so; Undo brings it back', async () => {
			await remove();
			expect(animApi.removeSong).toHaveBeenCalledOnce();
			expect(notices()).toEqual(['Song removed: “brano.mp3”']);
			const undo = toasts.items[0].action!;
			expect(undo.label).toBe('Undo');
			expect(undo.available!()).toBe(true);
			undo.run();
			expect(restore).toHaveBeenCalledOnce();
			canRestore = false;
			expect(undo.available!()).toBe(false);
		});

		it('says when the song cannot come back', async () => {
			await remove();
			restore.mockRejectedValue(new Error('gone'));
			toasts.items[0].action!.run();
			await vi.waitFor(() => expect(notices().at(-1)).toMatch(/Could not decode audio/));
		});
	});

	it('a failed Replace says so and keeps the song', async () => {
		songLoaded();
		animApi.loadAudioFile.mockRejectedValueOnce(new Error('decode'));
		render(AudioFilePanel);
		await choose(new File(['x'], 'rotto.mp3'));
		await expect.element(page.getByRole('alert')).toHaveTextContent(/Could not decode audio/);
		await expect.element(page.getByTestId('audio-song')).toHaveTextContent('brano.mp3 · 2:31');
		await choose(new File(['y'], 'buono.mp3'));
		await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
	});

	it('the error of a file replaced by a later choice is not shown', async () => {
		const slow = Promise.withResolvers<void>();
		animApi.loadAudioFile.mockReturnValueOnce(slow.promise);
		render(AudioFilePanel);
		await choose(new File(['x'], 'rotto.mp3'));
		await choose(new File(['y'], 'buono.mp3'));
		slow.reject(new Error('decode'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(page.getByRole('alert').query()).toBeNull();
	});

	it('empties the input after each choice, so the same file can be chosen again', async () => {
		render(AudioFilePanel);
		await choose(new File(['x'], 'brano.mp3'));
		await vi.waitFor(() => expect(animApi.loadAudioFile).toHaveBeenCalledOnce());
		expect(document.querySelector<HTMLInputElement>('#audio-file-input')!.value).toBe('');
	});

	it('Advanced holds waveform and region, closed while the song is whole', async () => {
		songLoaded('brano.mp3', 5);
		render(AudioFilePanel);
		await expect.element(advanced).toHaveTextContent('Advanced');
		await expect.element(page.getByTestId('audio-region-start')).not.toBeVisible();
		expect(canvas()?.checkVisibility()).toBe(false);
		await userEvent.click(advanced);
		await expect.element(page.getByTestId('audio-region-start')).toBeVisible();
		expect(canvas()?.checkVisibility()).toBe(true);
	});

	it('Advanced is open when only a part of the song is heard', async () => {
		songLoaded('brano.mp3', 5, { start: 1, end: 3 });
		render(AudioFilePanel);
		await expect.element(page.getByTestId('audio-region-start')).toHaveValue(1);
		await expect.element(page.getByTestId('audio-region-length')).toHaveValue(2);
		await expect.element(page.getByTestId('audio-region-start')).toBeVisible();
	});

	it('Start moves the region, Length changes its end', async () => {
		songLoaded('brano.mp3', 5, { start: 0, end: 2 });
		render(AudioFilePanel);
		const start = page.getByLabelText('Start (s)');
		await userEvent.fill(start, '1');
		await userEvent.keyboard('{Enter}');
		expect(animApi.audioSource.setRegion).toHaveBeenLastCalledWith(1, 3);

		animApi.audioSource.getRegion.mockReturnValue({ start: 1, end: 3 });
		await userEvent.fill(page.getByLabelText('Length (s)'), '3.5');
		await userEvent.keyboard('{Enter}');
		expect(animApi.audioSource.setRegion).toHaveBeenLastCalledWith(1, 4.5);
	});

	it('Start keeps the end of the song in a region that reaches it', async () => {
		songLoaded('brano.mp3', 60, { start: 10, end: 60 });
		render(AudioFilePanel);
		const start = page.getByTestId('audio-region-start');
		await userEvent.fill(start, '5');
		await userEvent.keyboard('{Enter}');
		expect(animApi.audioSource.setRegion).toHaveBeenLastCalledWith(5, 60);
	});

	it('Start below zero is zero, with the same length', async () => {
		songLoaded('brano.mp3', 60, { start: 2, end: 10 });
		render(AudioFilePanel);
		await userEvent.fill(page.getByTestId('audio-region-start'), '-1');
		await userEvent.keyboard('{Enter}');
		expect(animApi.audioSource.setRegion).toHaveBeenLastCalledWith(0, 8);
	});

	it('an empty region field goes back to its value', async () => {
		songLoaded('brano.mp3', 5, { start: 1, end: 3 });
		render(AudioFilePanel);
		const start = page.getByTestId('audio-region-start');
		await userEvent.fill(start, '');
		await userEvent.keyboard('{Tab}');
		expect(animApi.audioSource.setRegion).not.toHaveBeenCalled();
		await expect.element(start).toHaveValue(1);
	});

	it('Repeat plays the region again and again', async () => {
		songLoaded('brano.mp3', 5, { start: 1, end: 3 });
		render(AudioFilePanel);
		await userEvent.click(page.getByRole('checkbox', { name: 'Repeat' }));
		expect(animApi.audioSource.setLoopRegion).toHaveBeenCalledWith(true);
	});

	it('the drop zone is a button that opens the file chooser, and takes a file dropped on it', async () => {
		const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
		render(AudioFilePanel);
		const zone = page.getByRole('button', { name: /drop audio file/i });
		(zone.element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(opened).toHaveBeenCalledOnce();
		opened.mockRestore();

		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(new File(['x'], 'brano.mp3', { type: 'audio/mpeg' }));
		zone
			.element()
			.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
		expect(animApi.loadAudioFile.mock.calls[0][0].name).toBe('brano.mp3');
	});

	it('the waveform is a slider of the position in the song', async () => {
		songLoaded('brano.mp3', 151, { start: 2, end: 90 });
		animApi.audioSource.getCurrentTime.mockReturnValue(12.6);
		render(AudioFilePanel);
		const position = page.getByRole('slider', { name: 'Position in the song' });
		await expect.element(position).toHaveAttribute('aria-valuetext', '0:12');
		await expect.element(position).toHaveAttribute('aria-valuenow', '12');
		await expect.element(position).toHaveAttribute('aria-valuemin', '2');
		await expect.element(position).toHaveAttribute('aria-valuemax', '90');
		(position.element() as HTMLElement).focus();
		for (const [keys, time] of [
			['{ArrowRight}', 13.6],
			['{ArrowLeft}', 11.6],
			['{ArrowUp}', 13.6],
			['{Shift>}{ArrowRight}{/Shift}', 22.6],
			['{Home}', 2],
			['{End}', 90]
		] as const) {
			await userEvent.keyboard(keys);
			expect(animApi.audioSource.seek, keys).toHaveBeenLastCalledWith(time);
		}
	});

	// ── canvas pointer interaction ─────────────────────────────────────────────
	function pd(node: Element, clientX: number, pointerId: number) {
		node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId, clientX }));
	}
	function pm(node: Element, clientX: number, pointerId: number) {
		node.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId, clientX }));
	}

	async function renderLoadedCanvas(region: { start: number; end: number }) {
		songLoaded('bettona.mp3', 10, region);
		render(AudioFilePanel);
		if (region.end === 10) await userEvent.click(advanced); // whole song: Advanced is closed
		await vi.waitFor(() => expect(canvas()).not.toBeNull());
		const node = document.querySelector('canvas') as HTMLCanvasElement;
		await vi.waitFor(() => expect(node.getBoundingClientRect().width).toBeGreaterThan(0));
		return node;
	}

	it('seek: middle click (not near a handle) seeks', async () => {
		const canvas = await renderLoadedCanvas({ start: 0, end: 0 });
		const r = canvas.getBoundingClientRect();
		pd(canvas, r.left + r.width / 2, 1);
		expect(animApi.audioSource.seek).toHaveBeenCalled();
	});

	it('drag: pressing the end handle and moving updates the region end', async () => {
		const canvas = await renderLoadedCanvas({ start: 0, end: 10 });
		const r = canvas.getBoundingClientRect();
		pd(canvas, r.right, 1); // grab end handle
		pm(canvas, r.left + r.width / 2, 1); // drag to middle ≈ t=5
		expect(animApi.audioSource.setRegion).toHaveBeenCalled();
		const [start, end] = animApi.audioSource.setRegion.mock.calls.at(-1)!;
		expect(start).toBe(0); // start preserved
		expect(end).toBeCloseTo(5, 1); // dragged toward middle
	});

	it('guard: a secondary pointer mid-drag is ignored', async () => {
		const canvas = await renderLoadedCanvas({ start: 0, end: 10 });
		const r = canvas.getBoundingClientRect();
		pd(canvas, r.right, 1); // pointer 1 grabs end handle
		pm(canvas, r.left + r.width / 2, 1);
		const afterPointer1 = animApi.audioSource.setRegion.mock.calls.length;
		pd(canvas, r.left, 2); // pointer 2 tries the start handle
		pm(canvas, r.left + r.width / 2, 2);
		const afterPointer2 = animApi.audioSource.setRegion.mock.calls.length;
		expect(afterPointer2).toBe(afterPointer1); // pointer 2 changed nothing
	});
});
