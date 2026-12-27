# A1 · Sorgente audio unica, un solo Play Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Animazione starts with one "Sorgente audio" block (Demo, Microfono, File). The timeline's Play, Pausa, Stop and space bar also drive the song. A refused microphone and a reload say what to do.

**Architecture:**

- **`audio-source.ts`** (the Web Audio side) learns to survive Stop, to keep the working source until the new one is ready, and to play only the chosen region.
- **`animation.svelte.ts`** holds one rule, as an effect: the song plays while the timeline plays, the source is File and a song is loaded. Every way playback stops goes through `isPlaying`, so none can leave the music on. The file stays one module (ADR 0002).
- **UI:** a new `AudioSourceSection.svelte` holds the source; the two effect sections keep only their own parameters. `AudioFilePanel` loses its Play.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, Web Audio, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#4 Animazione — sidebar", §5 rules 2 and 5, §7). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → A1 (verification: "File + Play timeline → musica e marchio insieme; microfono negato → avviso").

**Measured before writing this plan** (today's app in Chromium, Bettona mark, Audio Bars on, a 6 s WAV, a fake microphone):

| Steps                      | Result today                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| File loaded, timeline Play | the song stays paused, the mark is still                                                            |
| File → Stop → Demo → File  | the source goes back to Demo by itself: the second `createMediaElementSource` on one element throws |
| Microphone, Stop, Play     | the panel still says Microfono, but its track has ended and the mark is still                       |
| Microphone, reload         | Demo, without a word                                                                                |
| Microphone refused         | Demo, without a word                                                                                |

Read in the code: the region repeats only while Audio Bars runs (`readBars` does it), has no effect without Loop, and starts as 0–0 after a load. A failed "Sostituisci" loses the song that was working, and shows no error.

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed.
- **Spec wording:** "Un solo Play (timeline), che avvia anche il file audio."
- **Rule 2:** leaving Animazione pauses, and nothing sounds elsewhere.
- **Rule 5:** the source is saved. It stays out of undo, as today (spec §8: "Escluse: caricamento file audio, permesso microfono").
- **The microphone is never routed to the speakers.**
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`.
- **Out of scope:** effect cards and new effect names (A2); timeline controls, Loop in the timeline, always visible duration (A4); video export, and locking the source while recording (A5); `.planning/codebase` (Z1).
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **One block, on top of Animazione:** three buttons (Demo, Microfono, File), the level for Microfono and File, then what the source needs. Audio Bars and Audio Zones lose their own copy.
2. **One Play:**
   - Play, Pausa and the space bar move timeline and song together;
   - Stop takes both back to the start;
   - the song panel has no Play; a line says that Play is in the timeline;
   - the timeline's playhead does not move the song: the waveform does, as today.
3. **The source no longer depends on the effects:** turning an effect off does not disconnect it. A song plays without audio effects too, for example under a morph. The microphone stays open until another source is chosen or the page closes.
4. **The end:**
   - with an audio effect on, the song decides: when it ends, it is as pressing Stop;
   - without audio effects, the timeline decides: at its end the music stops too.
5. **Regione = the piece that is heard:** Play starts at its start and ends at its end, or begins again with "Ripeti". A new song starts with the whole length. New "Inizio" field next to the duration. Waveform and region are under "Avanzate", which opens by itself when the region is not the whole song.
6. **Microphone refused:** the source before it stays, and the block says why: refused, not found, or not starting.
7. **After a reload the choice stays** (today it becomes Demo):
   - Microfono: "Il microfono va riattivato" with a button;
   - File: "Scegli di nuovo «brano.mp3»".
   - Until then the audio effects rest. The name of the file is saved, not the song.
8. **Saved data keeps its version:** there is one more field, the file name. An old save with source "off", which no control can choose, becomes Demo.

## Review Focus

1. **Late answer to the permission request.** Microfono, the request stays open, the person picks Demo, then allows: the microphone closes at once and the source stays Demo.
2. **A broken file over a good song.** "Sostituisci" with a file that does not decode: the old song keeps working, and the error shows.
3. **No music without a moving timeline.** Pausa, Stop, end, leaving the section, the pause of an undo notice, removing a ring during Play: the song is silent after each.
4. **The microphone goes away while in use** (unplugged, permission removed): the block shows "Il microfono va riattivato", without errors in the console.
5. **Play and Pausa in quick succession**, and Play with File chosen but no song: no unhandled error (`play()` rejects when `pause()` interrupts it).

---

### Task 1: An audio source that survives Stop

**Files:**

- Modify: `src/lib/state/animation-drivers/audio-source.ts`, `src/lib/state/animation-drivers/audio-source.spec.ts`

**Interfaces:**

- Produces (`AudioSource`, changed members only):
  - `setMode(mode: AudioSourceMode): Promise<boolean>` — true when applied; false when a later `setMode` call replaced it. For `mic` it gets the stream _before_ letting go of the source in use; if that fails it throws and the source in use stays
  - `stop(): void` — pauses and goes back to the region's start; the source stays connected
  - `play(): Promise<void>` — nothing without a song; from the region's start when the song ended or stands outside the region; an interrupted play is not an error
  - `loadFile(file: File): Promise<void>` — decodes first, then swaps: if it throws, the song in use is untouched. The region becomes the whole song, without repeat. A song that was playing goes on with the new one
  - `keepInRegion(): void` — for every frame of playback: at the region's end (or the song's) goes back to its start with repeat on, otherwise pauses and marks the song ended
  - `hasEnded(): boolean` — false again after `play`, `seek`, `stop`, `loadFile`
  - `seek(t)` is clamped to the region
- Produces: `type MicProblem = 'denied' | 'missing' | 'failed'`; `micProblem(error: unknown): MicProblem` — by `name`: `NotAllowedError`, `SecurityError` → denied; `NotFoundError`, `OverconstrainedError` → missing; everything else → failed
- `CreateAudioSourceDeps` gains `onMicEnded?: () => void`, called when the microphone's track ends by itself (not when we stop it)

- [ ] **Step 1: Write the failing tests** (existing mocks of the spec; `MockAudio` with `play`, `pause`, `currentTime`, `paused`, `ended`)

```ts
it('File → Demo → File keeps the same element node', async () => {
	const source = await withSong(5);
	await source.setMode('file');
	await source.setMode('off');
	await source.setMode('file');
	expect(ctx.createMediaElementSource).toHaveBeenCalledOnce();
	expect(fileNode.connect).toHaveBeenCalledTimes(2);
});

it('Stop keeps the microphone open', async () => {
	const source = make();
	await source.setMode('mic');
	source.stop();
	expect(track.stop).not.toHaveBeenCalled();
	expect(source.readBars()).toHaveLength(4);
});

it('a refused microphone leaves the source in use connected', async () => {
	const source = await withSong(5);
	await source.setMode('file');
	getUserMedia.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'));
	await expect(source.setMode('mic')).rejects.toThrow();
	expect(fileNode.disconnect).not.toHaveBeenCalled();
	expect(source.readBars()).toHaveLength(4);
});

it('a late permission does not replace a later choice', async () => {
	const answer = Promise.withResolvers<MediaStream>();
	getUserMedia.mockReturnValueOnce(answer.promise);
	const source = make();
	const mic = source.setMode('mic');
	await source.setMode('off');
	answer.resolve(stream);
	expect(await mic).toBe(false);
	expect(track.stop).toHaveBeenCalledOnce();
	expect(source.readBars()).toEqual([]);
});
```

- `'a file that does not decode leaves the song in use'`: after the rejection name, duration, peaks and `src` are the old ones.
- `'a new song has its whole length as region'`: `getRegion()` = `{ start: 0, end: 5 }`, `isLoopRegion()` false, also after a trimmed song.
- `'plays only the region'` (region 1–3): `play()` from 0 starts at 1; at 3 `keepInRegion()` pauses and `hasEnded()` is true; the next `play()` starts at 1 and `hasEnded()` is false; with repeat on, at 3 it goes to 1, plays, and `hasEnded()` stays false; `seek(4)` → 3, `seek(0)` → 1; `stop()` → paused at 1.
- `'a song at its own end counts as the end of the region'`: `ended` true, `currentTime` 4.99 of 5.
- `'an interrupted play is not an error'`: `play` rejecting with `AbortError` resolves; `NotAllowedError` too (the browser asks for a click first).
- `'says when the microphone goes away'`: `track.onended` calls `onMicEnded` once; `setMode('off')` does not.
- `micProblem` for the five names above, `new Error('x')` and `undefined`.
- The two `readBars` cases about the region move to `keepInRegion`.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/state/animation-drivers/audio-source.spec.ts`. Expected: the new cases FAIL.
- [ ] **Step 3: Implement as in Interfaces.** Keep one `MediaElementAudioSourceNode` per element for its whole life, and only connect or disconnect it: the browser allows one. Do not wait for `ctx.resume()` in `setMode`: without a click it never settles; `play` waits for it.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** — `git add src/lib/state/animation-drivers && git commit -m "feat(a1): the audio source survives Stop, a refused microphone and a broken file"`

### Task 2: One Play, and a source of its own

**Files:**

- Create: `src/lib/state/animation.audio.svelte.spec.ts`, `src/lib/state/fixtures/wav.ts`
- Modify: `src/lib/state/animation.svelte.ts`, `src/lib/state/animation-persistence.ts` and their specs (`animation.svelte.spec.ts`, `animation.persistence.svelte.spec.ts`, `animation-persistence.spec.ts`)

**Interfaces:**

- Consumes: Task 1.
- Produces:
  - `AnimationState.audioSource: 'demo' | 'mic' | 'file'` (no more `'off'`)
  - `AnimationState.audioFileName: string | null` — saved, outside undo
  - `AnimationState.audioReady: boolean` — not saved: the microphone is open, or a song is loaded; always true for Demo; false for the other two after a reload
  - `setAudioSource(mode): Promise<MicProblem | null>` — the state changes only once the source works; File is always accepted (`audioReady` = a song is loaded)
  - `loadAudioFile(file: File): Promise<void>` — throws when it does not decode, and changes nothing
  - `clearAudioFile(): void` — forgets song and name, and pauses the timeline (as "Togli" does today)
  - `fixtures/wav.ts`: `wavBytes(seconds: number): Uint8Array<ArrayBuffer>` — a mono 8 kHz tone, without `$lib` imports, so e2e files can use it too

- [ ] **Step 1: Write the failing tests** (`animation.audio.svelte.spec.ts`: static imports, `play`, `pause`, `stop` of `audioSource` spied)

```ts
const song = () => new File([wavBytes(1)], 'brano.wav', { type: 'audio/wav' });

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
```

- `'the song goes silent however playback ends'`, one case each: `pauseAnimation`, `leaveAnimation`, `stopAnimation`, the timeline's end (0.1 s, no audio effect), a ring removed during Play.
- `'with an audio effect the end of the song is a Stop'`: `hasEnded` mocked true with Audio Bars on → not playing, not paused, progress 0. `'without audio effects the timeline goes on'`: loop on, `hasEnded` true → still playing.
- `'the region is kept on every frame, whatever effect is on'`: `keepInRegion` called during Play with no effect and with Audio Zones only.
- `'turning off the last effect keeps the source'`: `setMode` and `stop` not called by `setLayerEnabled` nor by undo (replaces the two cases that ask for the opposite).
- `'a refused microphone keeps the source before it'`: `getUserMedia` rejecting `NotAllowedError` → `'denied'`, state still File, `audioReady` true.
- `'a microphone that goes away is not ready any more'`.
- `animation-persistence.spec.ts`: `mic` and `file` come back as they were with `audioReady` false; `off`, `'x'` and a missing value → `demo` with `audioReady` true; `audioFileName` kept when it is a string, else null; `serialize` has `audioFileName` and not `audioReady`; `history` has neither.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/state/animation`. Expected: the new cases FAIL.
- [ ] **Step 3: Implement.**
  - The song rule is an `$effect.root` next to the others: `$derived(isPlaying && audioSource === 'file' && audioReady)` → `audioSource.play()`, otherwise `audioSource.pause()`.
  - `stopInternal` and the end of the timeline call `audioSource.stop()`. `tick` calls `keepInRegion()`, and `stopAnimation()` when the song ended with an audio effect on.
  - The "last effect off" teardown goes away, in `setLayerEnabled` and in its effect.
  - `getExportAudioStream` gives a stream only when the source is not Demo and `audioReady`.
- [ ] **Step 4: Run** the same command, then `bun run check`. Expected: PASS. The type errors left are only in the two components of Task 3 that still use `'off'`; fix those two lines here.
- [ ] **Step 5: Commit** — `git add src/lib && git commit -m "feat(a1): the timeline plays the song; the source no longer depends on the effects"`

### Task 3: The "Sorgente audio" block

**Files:**

- Create: `src/lib/components/AudioSourceSection.svelte`, `src/lib/components/AudioSourceSection.svelte.spec.ts`
- Modify: `src/lib/components/AudioFilePanel.svelte` and its spec; `src/lib/components/AudioLayerSection.svelte` and its spec; `AudioBarsSection.svelte`, `AudioZonesSection.svelte` (no `inputHint`); `src/routes/(app)/animate/+page.svelte` and `page.svelte.spec.ts`; `src/lib/components/TimelinePanel.svelte`, `src/lib/animation/timeline-geometry.ts` and its spec; `PatternPanel.svelte`, `KaleidoscopePanel.svelte` (renamed key); `messages/it.json`, `messages/en.json`

**Interfaces:**

- Consumes: Task 2; `PanelDisclosure` (`{ label, testid, open?, children }`), `SidebarCollapsible`, `draggable`.
- Produces:
  - `formatMinutes(seconds: number): string` in `timeline-geometry.ts` — `151 → "2:31"` (today inside `TimelinePanel` as `formatElapsed`)
  - testids: `audio-source-demo|mic|file`, `audio-source-level`, `audio-source-problem`, `audio-mic-reactivate`, `audio-advanced-toggle`, `audio-region-start`, `audio-region-length`, `audio-region-repeat`; `#audio-file-input` stays
- Messages (rename `layout_advanced` → `common_advanced`; `animate_audio_loop` now "Ripeti" / "Repeat"; remove `animate_audio_loop_region` and every key left without use):

| Key                           | it                                                                                   | en                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `animate_mic_asking`          | Il browser chiede il permesso: scegli Consenti.                                      | Your browser is asking for permission: choose Allow.                                    |
| `animate_mic_denied`          | Il browser blocca il microfono. Consentilo nelle impostazioni del sito, poi riprova. | Your browser is blocking the microphone. Allow it in the site settings, then try again. |
| `animate_mic_missing`         | Nessun microfono trovato. Collegane uno e riprova.                                   | No microphone found. Connect one and try again.                                         |
| `animate_mic_failed`          | Il microfono non parte. Forse lo sta usando un'altra app.                            | The microphone does not start. Another app may be using it.                             |
| `animate_mic_inactive`        | Il microfono va riattivato.                                                          | The microphone needs to be turned on again.                                             |
| `animate_mic_reactivate`      | Riattiva il microfono                                                                | Turn the microphone on                                                                  |
| `animate_audio_choose_again`  | Scegli di nuovo «{name}»: dopo una ricarica la pagina non può riaprirlo da sola.     | Choose “{name}” again: after a reload the page cannot reopen it by itself.              |
| `animate_audio_play_hint`     | Si sente con Riproduci, nella timeline.                                              | Press Play in the timeline to hear it.                                                  |
| `animate_audio_needs_effect`  | Il marchio reagisce quando accendi un effetto audio, qui sotto.                      | The mark reacts when you turn on an audio effect, below.                                |
| `animate_audio_region_start`  | Inizio (s)                                                                           | Start (s)                                                                               |
| `animate_audio_region_length` | Durata (s)                                                                           | Length (s)                                                                              |

- [ ] **Step 1: Write the failing tests**
- `AudioSourceSection.svelte.spec.ts` (real store, `getUserMedia` stubbed):
  - the buttons are Demo, Microphone, File in this order, in a group called "Audio source"; Demo has `aria-pressed` true;
  - no level for Demo; with an open microphone the level (role `meter`) is there and moves with `readLevel`;
  - while the permission is asked: "Your browser is asking…", Demo still pressed; picking Demo removes the line;
  - `NotAllowedError`, `NotFoundError`, `Error` → the three messages, with role `alert`, and Demo still pressed; the next choice removes the message;
  - source `mic` not ready → "needs to be turned on again" and a button that calls `getUserMedia`; then the line is gone;
  - with a ready microphone and no audio effect → the "reacts when" line; with Audio Bars on it is gone;
  - labels in Italian.
- `AudioFilePanel.svelte.spec.ts` (keeps its mocks and the drag cases):
  - no Play and no Pause button; the play hint is there with a song;
  - after a reload (`audioFileName` 'brano.mp3', not ready) → 'Choose “brano.mp3” again' above the drop zone;
  - loaded row: `brano.mp3 · 2:31`, Replace, Remove;
  - a failed Replace shows the decode error and keeps the row;
  - the same file can be chosen again after Remove (the input is emptied after each choice);
  - Advanced is closed with the whole song, open at mount with region 1–3; Start 1 and Length 2 call `setRegion(1, 3)`; Repeat calls `setLoopRegion(true)`.
- `AudioLayerSection.svelte.spec.ts`: no source control and no file panel inside an effect.
- `page.svelte.spec.ts`: "Audio source" is the first section, and it is there once.
- `timeline-geometry.spec.ts`: `formatMinutes` of 0, 9.9, 60, 151 → `0:00`, `0:09`, `1:00`, `2:31`.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/components/Audio src/lib/animation "src/routes/(app)/animate"`. Expected: the new cases FAIL.
- [ ] **Step 3: Implement.** Buttons as in "Modo" (`size="sm"`, `flex-1`). The question to the browser and its answer are local to the section; everything else comes from the store. Run `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` on every component touched until clean.
- [ ] **Step 4: Run** `bunx vitest --run src/lib/components src/lib/animation src/lib/messages-parity.spec.ts "src/routes/(app)"`, then `bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** — `git add src messages && git commit -m "feat(a1): one audio source block on top of Animazione"`

### Task 4: End-to-end

**Files:**

- Create: `src/routes/(app)/audio.e2e.ts`

The song's element is not in the page: an init script wraps `window.Audio` and keeps the elements it makes, so that the tests can read `paused` and `currentTime`. The fake microphone needs `launchOptions.args` `--use-fake-device-for-media-stream` and the `microphone` permission.

- [ ] **Step 1: Write the e2e cases**

1. **`'the timeline plays song and mark together'`**: File, a 3 s WAV, Audio Bars on, Play → the song runs and the canvas changes; space → song paused, canvas still; Play, then Anelli → song paused; Animazione, Stop → `currentTime` 0; Play → the song runs again.
2. **`'the source survives Stop and a change'`**: File → Stop → Demo → File: File pressed, Play → the song runs. Microfono → Play, Stop, Play: the canvas changes.
3. **`'when the song ends everything stops'`**: a 0.5 s WAV, Audio Zones on, Play → the button says "Riproduci" again and the song is at 0; with "Ripeti" it still runs after 1.5 s.
4. **`'a refused microphone says so'`** (no permission): Demo stays pressed and the message shows.
5. **`'after a reload the source asks to be turned on again'`**: Microfono, reload → Microfono pressed, "Riattiva il microfono", click → level. File, reload → "Scegli di nuovo «brano.wav»".

- [ ] **Step 2: Run** `bunx playwright test "routes/\(app\)/audio\.e2e"`. Expected: PASS.
- [ ] **Step 3: Full gate** — `bun run check`, then `bunx vitest --run`, then `bunx playwright test --fully-parallel` (never at the same time as the unit tests). Expected: 0 errors, everything green.
- [ ] **Step 4: Browser check** — IT and EN: the block in its states (Demo, microphone asking / refused / open / to turn on again, File empty / to choose again / loaded, Avanzate open), a song with Audio Zones, a video exported with the song (the file has an audio track); console clean.
- [ ] **Step 5: Commit** — `git add "src/routes/(app)/audio.e2e.ts" && git commit -m "test(a1): e2e for the audio source and the single Play"`
