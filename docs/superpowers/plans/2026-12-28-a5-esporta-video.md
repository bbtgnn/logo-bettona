# A5 · Esporta video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One click gives a video of the whole animation, from its first instant, at the size of the tela, as MP4 or WebM.

**Architecture:**

- **The video no longer films the visible canvas.** The presenter draws a second canvas, off screen, at the video's size: what is on screen (Retina, 600 px, zoom) stops mattering.
- **The animation plays one turn for the video** (`playTurn`, in `animation.svelte.ts`, ADR 0002): from the start to the end of the turn, whatever Loop, the song or the playhead say. Each tick hands its instant to whoever records.
- **Three separate parts, one that joins them:** the recorder knows canvases and files, the presenter knows how to draw, the animation knows time; `export-video.ts` is the only one that knows all three.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, MediaRecorder + `captureStream(0)` / `requestFrame()`, paper.js, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#4 Animazione — sidebar", §8: "Video alla misura della tela (oggi 600 px); con Stampa: proporzioni del foglio, lato lungo 1920 px. WebM; MP4 solo dove il browser lo registra"). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → A5 (verification: "1080×1920, 8 s, 30 fps → file 1080×1920 di 8 s").

**Measured before writing this plan** (Chrome 159 and Playwright's Chromium 145, same code as `main`; tela 1080 × 1920, duration 1.5 s):

| Case                                    | Result today                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------- |
| Export while stopped                    | a file with **one frame**, 0.001 s long                                                      |
| Export while playing                    | starts from wherever the playhead is (0:00:18), not from the start                           |
| Size of the file, Retina screen         | 676 × 1200; with the kaleidoscope 338 × 600                                                  |
| Andata-ritorno                          | 1.47 s: only half of the turn                                                                |
| Kaleidoscope, outside its circle        | transparent: black in an MP4                                                                 |
| Drawing one frame at 1080 × 1920        | mark and Pattern under 1 ms; kaleidoscope 4–6 ms in Chrome, 13–25 ms without a graphics card |
| Kaleidoscope source at 1080 px, not 600 | same time                                                                                    |
| MP4 (H.264 + AAC)                       | recorded by both browsers; macOS opens it, picture and sound                                 |
| MP4, odd width (A5 sheet: 1353 px)      | the file is 1352 px wide                                                                     |
| Length written in the file              | right in both formats                                                                        |
| MP4 with audio, recording at once       | **frames 1–8 are lost** (0.27 s): the encoder starts late                                    |
| Same, first frame then 0.4 s of pause   | no frame lost, MP4 and WebM, with and without audio                                          |
| Waiting for the recorder's `start`      | WebM with audio never sends it in 1.5 s, and the wait ends up in the file as a still picture |
| Recorder paused half way                | the pause is not in the file                                                                 |

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed.
- **Spec wording:** "Esporta video", "WebM", "MP4". The block is the last one of the Animazione sidebar.
- **Saved projects look and play as before.** One new saved field, `videoFormat`, no new version of the saved format.
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`. A key this PR leaves unused is deleted; keys that were already unused stay for Z1.
- **Svelte files** go through `svelte-autofixer` until it reports nothing.
- **Out of scope:** recording faster than real time, GIF, transparent video, trimming the video; `handleCompositionChanged` and `.planning/codebase` (Z1).
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **The video always starts from the first instant and lasts one whole turn.** With Andata-ritorno it goes and comes back, so it lasts twice the timeline: the block says so. Played in a loop it has no jump.
2. **MP4 is the first choice, where the browser records it; WebM otherwise.** The wireframe shows WebM in the menu, but MP4 is what QuickTime, Keynote and Instagram open. The choice is saved. MP4 is offered only as H.264 + AAC: other kinds of MP4 do not open everywhere.
3. **Size:** Schermo e social = the exact pixels of the tela. Stampa = the sheet's proportions, long side 1920, short side rounded to an even number (A4 → 1358 × 1920), because MP4 only takes even sizes.
4. **The audio of the timeline is in the video:** the song, or the microphone; with Demo there is none. The block says which one before recording. A song shorter than the video ends, and the mark goes on to the end; a longer one is cut.
5. **Recording takes as long as the video.** The spec asks for the browser's own recorder, which works in real time. The song is heard meanwhile.
6. **Leaving the tab pauses the recording,** and coming back resumes it: the video has no hole. Today it would record a frozen picture.
7. **"Interrompi" stops and saves nothing.**
8. **While recording, timeline and sidebar are locked** (effects, audio source, Space): today a change of source cuts the video's audio, and a pause ends up in the file.
9. **Afterwards the timeline is stopped, with the playhead where it was.**
10. **With nothing that moves the export does not start and says what to do,** with the same words as Riproduci.
11. **The video has no transparency:** outside the kaleidoscope's circle there is the background colour.
12. **The kaleidoscope is drawn from a source as big as the output,** in the PNG too: today it is enlarged from 600 px, and an A4 PNG at 300 DPI is soft.

## Review Focus

1. **The tab is hidden, or the window covered, at any moment:** in the first 0.4 s, half way, just before the end; twice. The file keeps the right length, and the export always ends.
2. **Something fails:** the recorder does not start, stops by itself, a drawing throws. The notice shows, nothing is saved, no control stays locked, the timeline works.
3. **A song of another length than the video,** with and without "Ripeti", and with a region: sound and mark start together, and the length is the video's.
4. **Something arrives while recording:** Cmd+Z, "Annulla" in an older notice, another tab that changes tela, layout or rings. The size of the file never changes half way.
5. **Heavy or odd cases:** 60 fps, a long duration, the smallest Pattern, 24 sectors, A5 and Letter sheets. If the computer cannot keep up frames are missing, but speed and length are right.

---

### Task 1: The file: size, formats, recorder

**Files:**

- Create: `src/lib/export/video-recorder.ts`, `src/lib/export/video-recorder.svelte.spec.ts`
- Modify: `src/lib/state/tela.svelte.ts`, `src/lib/state/animation.svelte.ts` (type, setter), `src/lib/state/animation-persistence.ts`
- Test: `tela.svelte.spec.ts`, `animation-persistence.spec.ts`

**Interfaces:**

- `telaVideoSize(): { width: number; height: number }` in `tela.svelte.ts`; both sides even.
- In `video-recorder.ts`:
  - `type VideoFormat = 'mp4' | 'webm'`; `VIDEO_FORMATS: VideoFormat[]` in that order.
  - `supportedVideoFormats(): VideoFormat[]` — empty without `MediaRecorder` or `captureStream`. MP4 is `video/mp4;codecs=avc1,mp4a.40.2`; WebM tries `vp9,opus`, `vp8,opus`, then the plain type.
  - `videoBitrate(size: { width: number; height: number }, fps: number): number` — 0.15 bits per pixel per frame (1080 × 1920 at 30 fps → 9,331,200).
  - `recordCanvas(options: { canvas: HTMLCanvasElement; format: VideoFormat; fps: number; audio: MediaStream | null }): Promise<VideoRecorder>`, with `type VideoRecorder = { capture(): void; pause(): void; resume(): void; finish(): Promise<Blob>; cancel(): void }`. It resolves when the encoder is warm: starts, takes the frame the canvas has, waits for the next animation frame, pauses 400 ms, resumes. `capture()` records what the canvas shows now. `finish()` rejects if the recorder failed or stopped by itself. Both ends stop the video track, not the audio's.
- `AnimationState.videoFormat: VideoFormat`, default `'mp4'`, saved, undoable like the other settings; `setVideoFormat(format: VideoFormat): void`.

- [ ] **Step 1: Failing tests**
  - `telaVideoSize`: story → 1080 × 1920; free 5:4 → 1920 × 1536; A4 portrait → 1358 × 1920; A5 portrait → 1354 × 1920; Letter landscape → 1920 × 1484; the DPI changes nothing.
  - Saved data without `videoFormat`, or with `'gif'` → `'mp4'`; `'webm'` stays; it is in what is serialized.
  - `supportedVideoFormats` with `MediaRecorder` stubbed: all types → both; only WebM → `['webm']`; an MP4 without H.264 → not offered; no `MediaRecorder`, or no `captureStream` → `[]`.
  - `recordCanvas`, with the real recorder, for each supported format, with and without an oscillator as audio: 15 frames, each with a bar at 10 px × its number, one every 33 ms. The file has the canvas size, frames 0–4 are all there in order, and it lasts 0.5 s ± 0.1.
  - Half way `pause()`, 300 ms, `resume()` → same length. `cancel()` → nothing else happens, and the audio track is still `live`. The recorder stopped from outside → `finish()` rejects.
- [ ] **Step 2: Run them** (`bunx vitest --run --project server src/lib/state/animation-persistence` and `--project client src/lib/export src/lib/state/tela`) → FAIL.
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run them** → PASS.
- [ ] **Step 5: Commit** `feat(a5): a recorder that loses no frame, at the size of the tela`

### Task 2: One turn, from the start

**Files:**

- Modify: `src/lib/state/animation.svelte.ts`
- Test: `animation.svelte.spec.ts` (`the clock`), `animation.audio.svelte.spec.ts`

**Interfaces:**

- `turnSec(): number` — seconds of a whole turn: the duration, twice with Andata-ritorno.
- `playTurn(onFrame: (elapsedMs: number) => void): Promise<boolean>` — goes to the first instant (mark, and song at its region's start), plays, and calls `onFrame` in every tick after the state of that instant is applied, only while `elapsedMs` is inside the turn. `true` when the turn is over, `false` when `stopAnimation` ended it before. Either way playback is then stopped, with the playhead where it was before the call, outside undo. A pause does not end it: `togglePlay` goes on from there.

- [ ] **Step 1: Failing tests**
  - Duration 1 s, playhead at 0.6 and paused: the first `onFrame` has progress 0; then 0.5 at 0.5 s; at 1 s it resolves `true`, no `onFrame` has elapsed ≥ 1000, `isPlaying` is false and the playhead is back at 0.6 with the value its keyframes have there.
  - Loop on or off, an audio effect on or off: always one turn. Andata-ritorno: 2 s, and 0.5 again at 1.5 s; `turnSec()` 2.
  - `pauseAnimation()` at 0.4 s, 5 s later `togglePlay()` → goes on from 0.4; the total is still 1 s.
  - `stopAnimation()` half way → `false`.
  - With a song of 0.5 s and Onda audio on, duration 1 s: the song ends, the turn goes on to 1 s. The song starts from the region's start even if it was half way.
  - No undo step is added.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement** in the one `tick`, before the wrap and before the checks that end playback; `stopInternal` answers `false`.
- [ ] **Step 4: Run them** → PASS, with the whole of `src/lib/state/animation*`.
- [ ] **Step 5: Commit** `feat(a5): play one whole turn from the start`

### Task 3: Drawing at the video's size

**Files:**

- Modify: `src/lib/components/preview-presenter.svelte.ts`
- Test: `preview-presenter.export.svelte.spec.ts`

**Interfaces:**

- The presenter gains `videoSurface(size: { width: number; height: number }): { canvas: HTMLCanvasElement; draw(): void; dispose(): void }`. `draw()` paints the Animazione view as it is now, over an opaque background of the composition's colour. The canvas never changes size and ignores the screen's pixel ratio; `dispose()` frees its paper scopes.
- The kaleidoscope's source gets its own size, `Math.min(4096, Math.max(600, shorter side of the output))`, with the padding in proportion (32 on 600). It is used by video and PNG; the visible canvas and the SVG keep 600, on a surface of their own, so an export never changes what is on screen.
- `exportAnimation`, `exportProgress` and `animationExportSupported` stay until Task 4.

- [ ] **Step 1: Failing tests**
  - Singolo, Pattern and Caleidoscopio at 1080 × 1350, `devicePixelRatio` 2: the canvas is 1080 × 1350 and, reduced to the size of the visible canvas, is the same picture (mean difference per channel under 4 of 255).
  - Caleidoscopio with the circular mask: the corner pixel is the background colour, opaque; also with the background "Includi" off.
  - Two `draw()` with a different blend → two pictures; the visible canvas is byte for byte the same before and after.
  - Kaleidoscope PNG on an A4 at 300 DPI: the edge between two colours is at most 3 px wide on a chosen line (today the source is enlarged 2.5 times; the red run says how wide that is).
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run them** → PASS, with every `preview-presenter*` spec.
- [ ] **Step 5: Commit** `feat(a5): draw the animation off screen at any size`

### Task 4: The block "Esporta video"

**Files:**

- Create: `src/lib/export/export-video.ts`, `src/lib/components/ExportVideoSection.svelte`, and their `*.svelte.spec.ts`
- Modify: `src/routes/(app)/animate/+page.svelte`, `TimelinePanel.svelte`, `PreviewCanvas.svelte`, `preview-presenter.svelte.ts`, `src/lib/state/export-status.svelte.ts`, `messages/*.json`
- Delete: `src/lib/export/canvas-export.ts` and its spec; the presenter's three old members and their spec

**Interfaces:**

- `exportStatus: { rendering: boolean; progress: number }`, progress from 0 to 1.
- In `export-video.ts`:
  - `chosenVideoFormat(): VideoFormat | null` — the saved one if the browser records it, else the first it records, else `null`.
  - `exportVideo(): Promise<void>` — does nothing while one is running. Size, fps and format are read once, at the start. Records `Math.round(turnSec() * fps)` frames at most: the frame of an instant is `Math.floor(((elapsedMs + 4) * fps) / 1000)`, drawn once, when it changes (the 4 ms absorb the screen's jitter). Saves `animation.mp4` or `animation.webm`. Any error → notice `export_video_failed`, nothing saved. In every case the status goes back to not rendering, and the audio tap and the surface are freed.
  - `cancelVideoExport(): void` — also during the first 0.4 s.
  - Page hidden → recorder and playback paused; visible → both go on. Checked also right after the recorder is ready.
- `ExportVideoSection`: summary, line about the return trip, line about the audio, format menu (hidden with one format), button, hint. With nothing that moves: the timeline's message in a `role="status"`. While recording: progress bar and "Interrompi", which takes the focus; at the end the focus goes back to the button. Test ids: `export-video`, `export-video-summary`, `export-video-audio`, `export-video-format`, `export-video-cancel`.
- While recording, the rest of the sidebar's content and the timeline are `inert` and faded, and the timeline's Space does nothing, so that Space on "Interrompi" presses it. The dividers between the blocks stay.

- [ ] **Step 1: Failing tests**
  - Section: 8 s, 30 fps, post 4:5 → "8,0 s · 30 fps · 1080 × 1350 px" in Italian, "8.0 s" in English; Andata-ritorno → 16,0 and its line; 0.25 s → "0,25 s". Audio line for Demo, microphone, song with its name, song still to be chosen (no audio).
  - Format menu: follows and changes `videoFormat`; with WebM only it is not there; with none the button is off and the reason shows.
  - `exportVideo`, real recorder, duration 0.5 s: one download with the right name and size; a second call meanwhile adds none; progress goes from 0 to 1; afterwards playhead and controls are as before.
  - Nothing that moves → no recording, the message shows, and goes away once something moves.
  - Cancel in the first 0.4 s, and half way → no download, not rendering, timeline stopped.
  - Hidden half way for 400 ms, and hidden before the recorder is ready → the export ends with a file of the right length.
  - `MediaRecorder` that throws, `draw` that throws at the third frame → notice, no download, not rendering.
  - Tela changed half way from outside → the file keeps the first size.
  - `TimelinePanel`: while rendering it is `inert`, and Space neither pauses nor is taken from the focused button.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement**

| Key                           | it                                                                                  | en                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `export_video`                | Esporta video                                                                       | Export video                                                              |
| `export_video_summary`        | {seconds} s · {fps} fps · {width} × {height} px                                     | {seconds} s · {fps} fps · {width} × {height} px                           |
| `export_video_there_and_back` | Andata e ritorno: dura il doppio della timeline.                                    | There and back: it lasts twice the timeline.                              |
| `export_video_with_song`      | Con l'audio di «{name}».                                                            | With the audio of “{name}”.                                               |
| `export_video_with_mic`       | Con l'audio del microfono.                                                          | With the audio of the microphone.                                         |
| `export_video_silent`         | Senza audio.                                                                        | No sound.                                                                 |
| `export_video_format`         | Formato                                                                             | Format                                                                    |
| `export_video_hint`           | Registra dall'inizio, in tempo reale. Se cambi scheda si ferma e aspetta che torni. | Records from the start, in real time. If you switch tab it waits for you. |
| `export_video_progress`       | Registro il video… {pct}%                                                           | Recording the video… {pct}%                                               |
| `export_video_cancel`         | Interrompi                                                                          | Cancel                                                                    |
| `export_video_failed`         | Il video non è riuscito. Riprova, o scegli un altro formato.                        | The video did not work. Try again, or choose another format.              |
| `export_video_unsupported`    | Questo browser non registra video. Prova con Chrome, Edge o Firefox.                | This browser does not record video. Try Chrome, Edge or Firefox.          |

Delete `preview_export_animation`, `preview_rendering_progress`, `preview_rendering`, `preview_export_unsupported`.

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the changed components.
- [ ] **Step 5: Commit** `feat(a5): export the video from the sidebar`

### Task 5: In the browser, then the gate

**Files:**

- Create: `src/routes/(app)/video.e2e.ts`
- Modify: `src/routes/(app)/views.e2e.ts` ("a recording cannot be interrupted by changing section")

- [ ] **Step 1: e2e tests** — each reads the downloaded file in a `<video>`; those for MP4 are skipped where the menu does not offer it.
  - Bettona, story 1080 × 1920, 2 s, 30 fps, screen at pixel ratio 2, timeline stopped at 60 %: MP4 and WebM are 1080 × 1920, 2 s ± 0.1, with at least 50 different frames of 60; the first one is the mark at rest; afterwards the playhead is at 60 %.
  - Andata-ritorno, 1 s: the file lasts 2 s ± 0.1 and its last frame is close to the first.
  - Caleidoscopio: right size, corner of the background colour.
  - A5 sheet: 1354 × 1920.
  - A song of 1 s, Onda audio on, 2 s: the file has sound, lasts 2 s ± 0.1.
  - "Interrompi": no download, Riproduci works. Space and a click on the timeline do nothing while recording.
  - After a reload the chosen format is still there.
- [ ] **Step 2: Gate.** `bun run check` → 0 errors; `bunx vitest --run --project server` and `--project client` in parallel → all pass; then `bunx vite build` and the whole e2e → all pass.
- [ ] **Step 3: Browser check, IT and EN,** in real Chrome: the block, the locked state, the roadmap's case (1080 × 1920, 8 s, 30 fps → `avmediainfo` says 1080 × 1920, 8 s ± 0.1, sound and picture), Pattern and Caleidoscopio at 60 fps with the count of missing frames.
- [ ] **Step 4: Commit** `test(a5): the video end to end`
