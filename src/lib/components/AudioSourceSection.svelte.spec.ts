import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AudioSourceSection from './AudioSourceSection.svelte';
import {
	animationState,
	audioSource,
	clearAudioFile,
	loadAudioFile,
	setAudioSource,
	setLayerEnabled
} from '$lib/state/animation';
import { wavBytes } from '$lib/state/fixtures/wav';
import { switchLocale } from '$lib/state/locale.svelte';

const demo = page.getByTestId('audio-source-demo');
const mic = page.getByTestId('audio-source-mic');
const file = page.getByTestId('audio-source-file');
const level = page.getByTestId('audio-source-level');
const problem = page.getByTestId('audio-source-problem');
const reactivate = page.getByTestId('audio-mic-reactivate');
const asking = page.getByText('Your browser is asking for permission: choose Allow.');

let getUserMedia: MockInstance<MediaDevices['getUserMedia']>;
let stream: MediaStream;

beforeEach(() => {
	switchLocale('en');
	// A real, silent stream: the audio graph refuses anything else.
	stream = new AudioContext().createMediaStreamDestination().stream;
	getUserMedia = vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockResolvedValue(stream);
});

afterEach(async () => {
	vi.restoreAllMocks();
	clearAudioFile();
	await setAudioSource('demo');
	setLayerEnabled('audioBars', false);
	switchLocale('en');
});

describe('AudioSourceSection', () => {
	it('offers Demo, Microphone and File, with Demo chosen', async () => {
		render(AudioSourceSection);
		const group = page.getByRole('group', { name: 'Audio source' });
		await expect.element(group).toBeInTheDocument();
		const buttons = [...group.element().querySelectorAll('button')];
		expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Demo', 'Microphone', 'File']);
		await expect.element(demo).toHaveAttribute('aria-pressed', 'true');
		await expect.element(mic).toHaveAttribute('aria-pressed', 'false');
		expect(level.query()).toBeNull();
	});

	it('shows how loud the open microphone is', async () => {
		const readLevel = vi.spyOn(audioSource, 'readLevel').mockReturnValue(0.2);
		render(AudioSourceSection);
		await userEvent.click(mic);
		await expect.element(mic).toHaveAttribute('aria-pressed', 'true');
		const meter = page.getByRole('meter', { name: 'Audio input level' });
		await expect.element(meter).toHaveAttribute('aria-valuenow', '20');
		readLevel.mockReturnValue(0.7);
		await expect.element(meter).toHaveAttribute('aria-valuenow', '70');
		await userEvent.click(demo);
		await expect.element(level).not.toBeInTheDocument();
	});

	it('explains the question of the browser while it waits, and drops it for another choice', async () => {
		const answer = Promise.withResolvers<MediaStream>();
		getUserMedia.mockReturnValueOnce(answer.promise);
		render(AudioSourceSection);
		await userEvent.click(mic);
		await expect.element(asking).toBeInTheDocument();
		await expect.element(demo).toHaveAttribute('aria-pressed', 'true');

		await userEvent.click(demo);
		await expect.element(asking).not.toBeInTheDocument();
		answer.resolve(stream);
		await vi.waitFor(() => expect(stream.getTracks()[0].readyState).toBe('ended'));
		await expect.element(demo).toHaveAttribute('aria-pressed', 'true');
	});

	it('Demo closes the open question also after the section was left and shown again', async () => {
		const answer = Promise.withResolvers<MediaStream>();
		getUserMedia.mockReturnValueOnce(answer.promise);
		const { unmount } = render(AudioSourceSection);
		await userEvent.click(mic);
		await expect.element(asking).toBeInTheDocument();
		await unmount();
		render(AudioSourceSection);
		await userEvent.click(demo);
		answer.resolve(stream);
		await vi.waitFor(() => expect(stream.getTracks()[0].readyState).toBe('ended'));
		expect(animationState.audioSource).toBe('demo');
	});

	it.each([
		[new DOMException('no', 'NotAllowedError'), /Your browser is blocking the microphone/],
		[new DOMException('no', 'NotFoundError'), /No microphone found/],
		[new Error('no'), /The microphone does not start/]
	])('says why the microphone did not open: %s', async (error, text) => {
		getUserMedia.mockRejectedValueOnce(error);
		render(AudioSourceSection);
		await userEvent.click(mic);
		await expect.element(page.getByRole('alert')).toHaveTextContent(text);
		await expect.element(demo).toHaveAttribute('aria-pressed', 'true');
		await expect.element(asking).not.toBeInTheDocument();
		await userEvent.click(demo);
		await expect.element(problem).not.toBeInTheDocument();
	});

	it('a late refusal says nothing about the source chosen meanwhile', async () => {
		const answer = Promise.withResolvers<MediaStream>();
		getUserMedia.mockReturnValueOnce(answer.promise);
		render(AudioSourceSection);
		await userEvent.click(mic);
		await userEvent.click(file);
		await expect.element(file).toHaveAttribute('aria-pressed', 'true');
		answer.reject(new DOMException('no', 'NotAllowedError'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(problem.query()).toBeNull();
	});

	it('asks to turn the microphone on again when it is chosen but not open', async () => {
		Object.assign(animationState, { audioSource: 'mic', audioReady: false });
		render(AudioSourceSection);
		const inactive = page.getByText('The microphone needs to be turned on again.');
		await expect.element(inactive).toBeInTheDocument();
		await expect.element(mic).toHaveAttribute('aria-pressed', 'true');
		expect(level.query()).toBeNull();

		getUserMedia.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'));
		await userEvent.click(reactivate);
		await expect.element(problem).toBeInTheDocument();
		await userEvent.click(reactivate);
		expect(getUserMedia).toHaveBeenCalledTimes(2);
		await expect.element(level).toBeInTheDocument();
		await expect.element(inactive).not.toBeInTheDocument();
		await expect.element(reactivate).not.toBeInTheDocument();
		await expect.element(problem).not.toBeInTheDocument();
	});

	it('says that the mark needs an audio effect to react', async () => {
		render(AudioSourceSection);
		const hint = page.getByText(/The mark reacts when you turn on an audio effect/);
		expect(hint.query()).toBeNull();
		await userEvent.click(mic);
		await expect.element(hint).toBeInTheDocument();
		setLayerEnabled('audioBars', true);
		await expect.element(hint).not.toBeInTheDocument();
	});

	it('shows the song of File, with its level once there is one', async () => {
		render(AudioSourceSection);
		expect(document.querySelector('#audio-file-input')).toBeNull();
		await userEvent.click(file);
		await expect.element(page.getByText(/drop audio file/i)).toBeInTheDocument();
		expect(level.query()).toBeNull();
		await loadAudioFile(new File([wavBytes(1)], 'brano.wav', { type: 'audio/wav' }));
		await expect.element(level).toBeInTheDocument();
	});

	it('pressing the source in use again leaves it as it is', async () => {
		render(AudioSourceSection);
		await userEvent.click(mic);
		await expect.element(level).toBeInTheDocument();
		await userEvent.click(mic);
		expect(getUserMedia).toHaveBeenCalledOnce();
	});

	it('speaks Italian', async () => {
		switchLocale('it');
		render(AudioSourceSection);
		const group = page.getByRole('group', { name: 'Sorgente audio' });
		await expect.element(group).toHaveTextContent(/Demo\s*Microfono\s*File/);
	});
});
