import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	animationState,
	audioSource,
	loadAudioFile,
	setAnimationAlternate,
	setAnimationDurationSec,
	setAnimationFps,
	setAudioSource,
	setLayerEnabled,
	setVideoFormat
} from '$lib/state/animation';
import { exportStatus } from '$lib/state/export-status.svelte';
import { composition } from '$lib/state/composition';
import { project, ring } from '$lib/state/fixtures/curve-project';
import { switchLocale } from '$lib/state/locale.svelte';
import { setDestination, setPrintFormat, setScreenFormat } from '$lib/state/tela.svelte';

// The recording has its own spec: here it lasts as long as the test wants.
let end: () => void;
const { exportVideo, cancelVideoExport } = vi.hoisted(() => ({
	exportVideo: vi.fn(),
	cancelVideoExport: vi.fn()
}));
vi.mock('$lib/export/export-video', async (original) => ({
	...(await original<typeof import('$lib/export/export-video')>()),
	exportVideo,
	cancelVideoExport
}));

import AppHeader from './AppHeader.svelte';
import ExportVideoSection from './ExportVideoSection.svelte';

const text = (testid: string) => page.getByTestId(testid);
const button = () => page.getByTestId('export-video');

beforeEach(() => {
	switchLocale('it');
	project([ring('a', 'builtin-1')]);
	exportVideo.mockReset().mockImplementation(() => {
		exportStatus.rendering = true;
		exportStatus.progress = 0;
		return new Promise<void>((resolve) => {
			end = () => {
				exportStatus.rendering = false;
				resolve();
			};
		});
	});
	cancelVideoExport.mockReset().mockImplementation(() => end());
	setDestination('screen');
	setScreenFormat('post-portrait');
	setAnimationDurationSec(8);
	setAnimationFps(30);
	setVideoFormat('mp4');
	setLayerEnabled('audioBars', true); // something moves
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	exportStatus.rendering = false;
	setLayerEnabled('audioBars', false);
	setAnimationAlternate(false);
	setDestination('screen');
	setScreenFormat('post-square');
	Object.assign(animationState, { audioSource: 'demo', audioReady: true, audioFileName: null });
	switchLocale('en');
});

describe('ExportVideoSection', () => {
	it('says what will come out', async () => {
		const { rerender } = await render(ExportVideoSection);
		const summary = text('export-video-summary');
		await expect.element(summary).toHaveTextContent('8,0 s · 30 fps · 1080 × 1350 px');
		await expect.element(page.getByText('Andata e ritorno')).not.toBeInTheDocument();

		setAnimationAlternate(true);
		setDestination('print');
		setPrintFormat('a5');
		await expect.element(summary).toHaveTextContent('16,0 s · 30 fps · 1354 × 1920 px');
		await expect.element(page.getByText('Andata e ritorno')).toBeInTheDocument();

		setAnimationAlternate(false);
		setAnimationDurationSec(0.25);
		await expect.element(summary).toHaveTextContent('0,25 s');
		await rerender({});
	});

	it('writes the seconds in the current language', async () => {
		switchLocale('en');
		render(ExportVideoSection);
		await expect.element(text('export-video-summary')).toHaveTextContent('8.0 s · 30 fps');
	});

	it.each([
		['demo', true, null, 'Senza audio.'],
		['mic', true, null, "Con l'audio del microfono."],
		['mic', false, null, 'Senza audio.'],
		['file', true, 'brano.mp3', "Con l'audio di «brano.mp3»."],
		['file', false, 'brano.mp3', 'Senza audio.']
	] as const)('says which audio: %s, ready: %s', async (audioSource, audioReady, name, said) => {
		Object.assign(animationState, { audioSource, audioReady, audioFileName: name });
		render(ExportVideoSection);
		await expect.element(text('export-video-audio')).toHaveTextContent(said);
	});

	it('waits for a song that is being loaded', async () => {
		const decoded = Promise.withResolvers<void>();
		vi.spyOn(audioSource, 'loadFile').mockReturnValue(decoded.promise);
		Object.assign(animationState, { audioSource: 'file', audioReady: false });
		render(ExportVideoSection);
		await expect.element(button()).toBeEnabled();
		const loading = loadAudioFile(new File([], 'brano.mp3'));
		await expect.element(button()).toBeDisabled();
		await expect.element(text('export-video-audio')).toHaveTextContent('Caricamento…');
		decoded.resolve();
		await loading;
		await expect.element(button()).toBeEnabled();
	});

	it('waits for the answer about the microphone, unless something else is chosen', async () => {
		const answer = Promise.withResolvers<boolean>();
		vi.spyOn(audioSource, 'setMode').mockImplementation(async (mode) =>
			mode === 'mic' ? answer.promise : true
		);
		render(ExportVideoSection);
		const asked = setAudioSource('mic');
		await expect.element(button()).toBeDisabled();
		await expect.element(text('export-video-audio')).toHaveTextContent('scegli Consenti');
		await setAudioSource('demo');
		await expect.element(button()).toBeEnabled();
		answer.resolve(false);
		await asked;
		await expect.element(text('export-video-audio')).toHaveTextContent('Senza audio.');
	});

	it('lets choose the format, where there is a choice', async () => {
		vi.stubGlobal('MediaRecorder', { isTypeSupported: () => true });
		const first = await render(ExportVideoSection);
		const format = page.getByLabelText('Formato');
		await expect.element(format).toHaveValue('mp4');
		await userEvent.selectOptions(format, 'webm');
		expect(animationState.videoFormat).toBe('webm');
		await first.unmount();

		vi.stubGlobal('MediaRecorder', { isTypeSupported: (t: string) => t.includes('webm') });
		render(ExportVideoSection);
		await expect.element(button()).toBeEnabled();
		await expect.element(page.getByLabelText('Formato')).not.toBeInTheDocument();
	});

	it('says so where the browser records nothing', async () => {
		vi.stubGlobal('MediaRecorder', undefined);
		render(ExportVideoSection);
		await expect.element(button()).toBeDisabled();
		await expect.element(page.getByText('Questo browser non registra video.')).toBeInTheDocument();
	});

	it('with nothing that moves says what to do, until something does', async () => {
		setLayerEnabled('audioBars', false);
		render(ExportVideoSection);
		const status = page.getByRole('status');
		await expect.element(status).toHaveTextContent('');
		await button().click();
		expect(exportVideo).not.toHaveBeenCalled();
		await expect.element(status).toHaveTextContent('Niente da animare');
		setLayerEnabled('audioBars', true);
		await expect.element(status).toHaveTextContent('');
	});

	it('an empty mark cannot be exported, and it says why', async () => {
		composition.rings = [];
		render(ExportVideoSection);
		const status = page.getByRole('status');
		await expect
			.element(status)
			.toHaveTextContent('Il marchio è vuoto: aggiungi un anello in Marchio.');
		await expect.element(button()).toBeDisabled();
		composition.rings = [ring('a', 'builtin-1')];
		await expect.element(button()).toBeEnabled();
		await expect.element(status).toHaveTextContent('');
	});

	it('leaves to the header how far it is', async () => {
		render(ExportVideoSection);
		await button().click();
		await expect.element(button()).toBeDisabled();
		expect(page.getByRole('progressbar').query()).toBeNull();
		expect(text('export-video-cancel').query()).toBeNull();
	});

	it('with its panel closed, the end leaves the focus on the button of the panel', async () => {
		render(AppHeader, { props: { panelOpen: false, ontoggle: () => {} } });
		const { container } = await render(ExportVideoSection);
		await button().click();
		await expect.element(text('export-video-cancel')).toHaveFocus();
		container.inert = true;
		end();
		await expect.element(text('panel-toggle')).toHaveFocus();
	});

	it.each(['the end', 'Interrompi'])(
		'from the keyboard: the focus follows, up to %s',
		async (how) => {
			render(AppHeader, { props: { panelOpen: true, ontoggle: () => {} } });
			render(ExportVideoSection);
			(button().element() as HTMLElement).focus();
			await userEvent.keyboard('{Enter}');
			expect(exportVideo).toHaveBeenCalledOnce();
			const cancel = text('export-video-cancel');
			await expect.element(cancel).toHaveFocus();
			await expect.element(button()).toBeDisabled();
			exportStatus.progress = 0.45;
			await expect.element(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '45');
			await expect.element(page.getByText('Registro il video… 45%')).toBeInTheDocument();

			if (how === 'the end') end();
			else await userEvent.keyboard('{Enter}');
			flushSync();
			expect(cancelVideoExport).toHaveBeenCalledTimes(how === 'the end' ? 0 : 1);
			await expect.element(cancel).not.toBeInTheDocument();
			await expect.element(button()).toHaveFocus();
		}
	);
});
