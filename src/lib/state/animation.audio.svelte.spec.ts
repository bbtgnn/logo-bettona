import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	audioSource,
	clearAudioFile,
	getExportAudioStream,
	leaveAnimation,
	loadAudioFile,
	pauseAnimation,
	playProblem,
	playTurn,
	removeRing,
	removeSong,
	scrubTo,
	setAnimationAlternate,
	setAnimationDurationSec,
	setAnimationLoop,
	setAudioSource,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from './animation.svelte';
import { composition, newRing } from './composition';
import { wavBytes } from './fixtures/wav';
import { history } from './history.svelte';
import { deleteWithUndo } from './undo-toast';

const song = (name = 'brano.wav') => new File([wavBytes(1)], name, { type: 'audio/wav' });
const frames = (count: number) =>
	vi.waitFor(async () => {
		for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame);
	});

let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;
let stop: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	play = vi.spyOn(audioSource, 'play').mockResolvedValue();
	pause = vi.spyOn(audioSource, 'pause');
	stop = vi.spyOn(audioSource, 'stop');
});

afterEach(async () => {
	vi.restoreAllMocks();
	stopAnimation();
	clearAudioFile();
	await setAudioSource('demo');
	setLayerEnabled('audioBars', false);
	setLayerEnabled('audioZones', false);
	setAnimationDurationSec(3);
	setAnimationLoop(false);
	setAnimationAlternate(false);
	composition.rings = [];
	flushSync();
});

async function playingSong() {
	await setAudioSource('file');
	await loadAudioFile(song());
	togglePlay();
	flushSync();
	expect(play).toHaveBeenCalledOnce();
	pause.mockClear();
	stop.mockClear();
}

it('a loaded song is something to play, also with nothing that moves', async () => {
	await setAudioSource('file');
	expect(playProblem()).toBe('nothing');
	await loadAudioFile(song());
	expect(playProblem()).toBeNull();
});

describe('a turn for a video', () => {
	beforeEach(async () => {
		setAnimationDurationSec(0.4);
		await setAudioSource('file');
		await loadAudioFile(song());
		setLayerEnabled('audioBars', true);
	});

	it('starts mark and song from their first instant', async () => {
		audioSource.setRegion(0.2, 0.9);
		audioSource.seek(0.7);
		const at: number[] = [];
		play.mockImplementation(async () => void at.push(audioSource.getCurrentTime()));
		const over = playTurn(() => {});
		flushSync();
		expect(at).toEqual([expect.closeTo(0.2, 2)]);
		expect(await over).toBe(true);
	});

	it('goes on to its end after the song has ended', async () => {
		vi.spyOn(audioSource, 'hasEnded').mockReturnValue(true);
		let last = 0;
		expect(await playTurn((ms) => (last = ms))).toBe(true);
		expect(last).toBeGreaterThan(300);
	});

	it('is no undo step', async () => {
		flushSync();
		history.commit();
		await playTurn(() => {});
		flushSync();
		expect(history.commit()).toBeNull();
	});
});

describe('one Play', () => {
	it('Play, Pausa and Stop drive the song', async () => {
		await setAudioSource('file');
		await loadAudioFile(song());
		togglePlay();
		flushSync();
		expect(play).toHaveBeenCalledOnce();
		togglePlay();
		flushSync();
		expect(pause).toHaveBeenCalled();
		stopAnimation();
		expect(stop).toHaveBeenCalled();
	});

	it('Demo and an empty File never play a song', async () => {
		togglePlay();
		flushSync();
		await setAudioSource('file');
		flushSync();
		expect(play).not.toHaveBeenCalled();
	});

	it('a song loaded, or chosen again, during Play starts at once', async () => {
		await setAudioSource('file');
		togglePlay();
		await loadAudioFile(song());
		flushSync();
		expect(play).toHaveBeenCalledOnce();
		await setAudioSource('demo');
		flushSync();
		expect(pause).toHaveBeenCalled();
		await setAudioSource('file');
		flushSync();
		expect(play).toHaveBeenCalledTimes(2);
	});

	it.each(['playing', 'paused'])(
		'a new duration starts mark and song over together (%s)',
		async (playback) => {
			await playingSong();
			audioSource.setRegion(0.2, 0.9);
			audioSource.seek(0.6);
			if (playback === 'paused') togglePlay();
			setAnimationDurationSec(5);
			expect(animationState.progress).toBe(0);
			expect(audioSource.getCurrentTime()).toBeCloseTo(0.2, 3);
			expect(animationState.isPlaying).toBe(playback === 'playing');
		}
	);

	it('Loop, the return trip and the playhead leave the song alone', async () => {
		await playingSong();
		const seek = vi.spyOn(audioSource, 'seek');
		setAnimationLoop(true);
		setAnimationAlternate(true);
		scrubTo(0.5);
		setAnimationLoop(false);
		flushSync();
		expect(seek).not.toHaveBeenCalled();
		expect(pause).not.toHaveBeenCalled();
		expect(stop).not.toHaveBeenCalled();
		expect(animationState.isPlaying).toBe(true);
	});

	it('Play starts from the point chosen on the waveform', async () => {
		await setAudioSource('file');
		await loadAudioFile(song());
		audioSource.seek(0.5);
		togglePlay();
		flushSync();
		expect(audioSource.getCurrentTime()).toBeCloseTo(0.5, 3);
	});

	it('a song that cannot play is no unhandled error', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		await setAudioSource('file');
		await loadAudioFile(song());
		const failure = new DOMException('format', 'NotSupportedError');
		play.mockRejectedValueOnce(failure);
		togglePlay();
		flushSync();
		await vi.waitFor(() => expect(log).toHaveBeenCalledWith(failure));
	});
});

describe('the song goes silent however playback ends', () => {
	it('Pausa', async () => {
		await playingSong();
		pauseAnimation();
		flushSync();
		expect(pause).toHaveBeenCalled();
	});

	it('leaving the section', async () => {
		await playingSong();
		leaveAnimation();
		flushSync();
		expect(pause).toHaveBeenCalled();
		expect(animationState.isPaused).toBe(true);
	});

	it('Stop', async () => {
		await playingSong();
		stopAnimation();
		flushSync();
		expect(stop).toHaveBeenCalled();
	});

	it('the end of the timeline, which takes the song back to its start', async () => {
		setAnimationDurationSec(0.1);
		await playingSong();
		await vi.waitFor(() => expect(animationState.isPlaying).toBe(false));
		expect(stop).toHaveBeenCalled();
	});

	it('a ring deleted from its notice', async () => {
		composition.rings = [newRing('builtin-0'), newRing('builtin-1')];
		await playingSong();
		deleteWithUndo('x', () => removeRing(0));
		expect(composition.rings).toHaveLength(1);
		expect(pause).toHaveBeenCalled();
	});

	it('the song removed', async () => {
		await playingSong();
		clearAudioFile();
		flushSync();
		expect(pause).toHaveBeenCalled();
		expect(animationState).toMatchObject({
			isPaused: true,
			audioSource: 'file',
			audioReady: false,
			audioFileName: null
		});
	});
});

describe('a removed song', () => {
	beforeEach(async () => {
		await setAudioSource('file');
		await loadAudioFile(song());
		audioSource.setRegion(0.25, 0.75);
		audioSource.setLoopRegion(true);
	});

	it('comes back with its part and Repeat', async () => {
		const { restore, canRestore } = removeSong();
		expect(animationState).toMatchObject({ audioReady: false, audioFileName: null });
		expect(canRestore()).toBe(true);
		await restore();
		expect(animationState).toMatchObject({ audioReady: true, audioFileName: 'brano.wav' });
		expect(audioSource.getRegion()).toEqual({ start: 0.25, end: 0.75 });
		expect(audioSource.isLoopRegion()).toBe(true);
		expect(canRestore()).toBe(false);
	});

	it('is the last one, also when the source changed while it was loading', async () => {
		const loading = loadAudioFile(song('nuova.wav'));
		await setAudioSource('demo');
		await loading;
		expect(animationState.audioFileName).toBe('nuova.wav');
		await removeSong().restore();
		expect(animationState.audioFileName).toBe('nuova.wav');
	});

	it('does not take the place of another one, loaded or on its way', async () => {
		const { restore, canRestore } = removeSong();
		const other = loadAudioFile(song('altra.wav'));
		expect(canRestore()).toBe(false);
		await restore();
		await other;
		expect(canRestore()).toBe(false);
		await restore();
		expect(animationState.audioFileName).toBe('altra.wav');
		expect(audioSource.getRegion()).toEqual({ start: 0, end: 1 });
		expect(audioSource.isLoopRegion()).toBe(false);
	});

	it('does not take the place of one on its way, also when the source changed meanwhile', async () => {
		const { restore, canRestore } = removeSong();
		const other = loadAudioFile(song('altra.wav'));
		await setAudioSource('demo');
		expect(canRestore()).toBe(false);
		await restore();
		await other;
		expect(animationState.audioFileName).toBe('altra.wav');
	});

	it('can come back after another one that could not be read', async () => {
		const { restore, canRestore } = removeSong();
		await expect(loadAudioFile(new File(['x'], 'rotta.wav'))).rejects.toThrow();
		expect(canRestore()).toBe(true);
		await restore();
		expect(animationState.audioFileName).toBe('brano.wav');
	});

	it('leaves its place to a song chosen while it comes back', async () => {
		const back = removeSong().restore();
		await loadAudioFile(song('altra.wav'));
		await back;
		expect(animationState.audioFileName).toBe('altra.wav');
		expect(audioSource.isLoopRegion()).toBe(false);
	});
});

describe('the end of the song', () => {
	it('with an audio effect it is a Stop', async () => {
		setLayerEnabled('audioBars', true);
		await playingSong();
		await frames(3);
		expect(animationState.isPlaying).toBe(true);
		vi.spyOn(audioSource, 'hasEnded').mockReturnValue(true);
		await vi.waitFor(() => expect(animationState.isPlaying).toBe(false));
		expect(animationState).toMatchObject({ isPaused: false, progress: 0, elapsedMs: 0 });
	});

	it('without audio effects the timeline goes on', async () => {
		setAnimationLoop(true);
		await playingSong();
		vi.spyOn(audioSource, 'hasEnded').mockReturnValue(true);
		await frames(5);
		expect(animationState.isPlaying).toBe(true);
	});

	it('a song that ended before Demo was chosen does not stop the Demo', async () => {
		await playingSong();
		vi.spyOn(audioSource, 'hasEnded').mockReturnValue(true);
		await setAudioSource('demo');
		setLayerEnabled('audioBars', true);
		await frames(5);
		expect(animationState.isPlaying).toBe(true);
	});

	it('the region is kept on every frame, whatever effect is on', async () => {
		setAnimationLoop(true);
		const keep = vi.spyOn(audioSource, 'keepInRegion');
		await playingSong();
		await vi.waitFor(() => expect(keep.mock.calls.length).toBeGreaterThan(2));
		keep.mockClear();
		setLayerEnabled('audioZones', true);
		await vi.waitFor(() => expect(keep.mock.calls.length).toBeGreaterThan(2));
	});
});

describe('the source', () => {
	const track = { stop: vi.fn(), onended: null as (() => void) | null };

	function allowMicrophone() {
		// A real, silent stream: the audio graph refuses anything else.
		const ctx = new AudioContext();
		const { stream } = ctx.createMediaStreamDestination();
		vi.spyOn(stream, 'getTracks').mockReturnValue([track as unknown as MediaStreamTrack]);
		return vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockResolvedValue(stream);
	}

	const refuse = (name: string) =>
		vi
			.spyOn(navigator.mediaDevices, 'getUserMedia')
			.mockRejectedValue(new DOMException('no', name));

	it('turning off the last effect keeps it', () => {
		const setMode = vi.spyOn(audioSource, 'setMode');
		flushSync();
		history.commit();
		setLayerEnabled('audioBars', true);
		flushSync();
		history.commit();
		history.undo();
		flushSync();
		expect(animationState.layers.audioBars).toBe(false);
		setLayerEnabled('audioBars', true);
		flushSync();
		setLayerEnabled('audioBars', false);
		flushSync();
		expect(setMode).not.toHaveBeenCalled();
		expect(stop).not.toHaveBeenCalled();
	});

	it('a refused microphone keeps the source before it', async () => {
		await setAudioSource('file');
		await loadAudioFile(song());
		refuse('NotAllowedError');
		expect(await setAudioSource('mic')).toBe('denied');
		expect(animationState).toMatchObject({ audioSource: 'file', audioReady: true });
	});

	it('changes only once the microphone is open', async () => {
		const open = allowMicrophone();
		const answer = Promise.withResolvers<MediaStream>();
		const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		open.mockReturnValueOnce(answer.promise);
		const asked = setAudioSource('mic');
		await frames(1);
		expect(animationState.audioSource).toBe('demo');
		answer.resolve(stream);
		expect(await asked).toBeNull();
		expect(animationState).toMatchObject({ audioSource: 'mic', audioReady: true });
	});

	it('a permission given after another choice changes nothing', async () => {
		const open = allowMicrophone();
		const answer = Promise.withResolvers<MediaStream>();
		const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		open.mockReturnValueOnce(answer.promise);
		const asked = setAudioSource('mic');
		await setAudioSource('file');
		answer.resolve(stream);
		expect(await asked).toBeNull();
		expect(animationState).toMatchObject({ audioSource: 'file', audioReady: false });
	});

	it('a microphone that goes away is not ready any more', async () => {
		allowMicrophone();
		await setAudioSource('mic');
		track.onended?.();
		expect(animationState).toMatchObject({ audioSource: 'mic', audioReady: false });
	});

	it('a song that does not decode changes nothing', async () => {
		await setAudioSource('file');
		await loadAudioFile(song());
		await expect(loadAudioFile(new File(['x'], 'rotto.mp3'))).rejects.toThrow();
		expect(animationState).toMatchObject({ audioReady: true, audioFileName: 'brano.wav' });
		expect(audioSource.getFileName()).toBe('brano.wav');
	});

	it('a song chosen again after a reload is connected', async () => {
		// As restored by a reload: the choice is there, the audio graph is not.
		Object.assign(animationState, {
			audioSource: 'file',
			audioReady: false,
			audioFileName: 'brano.wav'
		});
		const setMode = vi.spyOn(audioSource, 'setMode');
		await loadAudioFile(song());
		expect(setMode).toHaveBeenCalledWith('file');
		expect(animationState.audioReady).toBe(true);
		setMode.mockClear();
		await loadAudioFile(song('altro.wav'));
		expect(setMode).not.toHaveBeenCalled();
		expect(animationState.audioFileName).toBe('altro.wav');
	});

	it('gives a video its audio only from a source that works', async () => {
		expect(getExportAudioStream()).toBeNull();
		await setAudioSource('file');
		expect(getExportAudioStream()).toBeNull();
		await loadAudioFile(song());
		const audio = getExportAudioStream();
		expect(audio?.stream.getAudioTracks()).toHaveLength(1);
		audio?.dispose();
	});

	it('is saved with the name of the song, outside undo', async () => {
		flushSync();
		history.commit();
		await setAudioSource('file');
		await loadAudioFile(song());
		flushSync();
		expect(history.commit()).toBeNull();
		const saved = JSON.parse(localStorage.getItem('bettona-animation') ?? 'null');
		expect(saved.data).toMatchObject({ audioSource: 'file', audioFileName: 'brano.wav' });
		expect(saved.data).not.toHaveProperty('audioReady');
	});
});
