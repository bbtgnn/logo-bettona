# Faithful Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking. **Approved by the user on 2026-12-30** with the recommended decisions, except 6: the user opens Illustrator by hand.

**Goal:** What the preview shows is what every file contains, and exporting says what comes out, that it is being made, and what it is called.

**Architecture:** The kaleidoscope's two adapters (canvas and SVG) already share one layout: the background rule and the wider wedge go there, so preview, PNG, SVG and video change together. The presenter only makes the files; a new `export-still.ts`, the sibling of `export-video.ts`, waits, names, saves and tells.

**Tech Stack:** Svelte 5, paper.js, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/reports/2026-12-29-critica-ui-ux.md`, defects 7, 39, 43, 44, 53, 67, 77 (PR 4 of that list), plus 38, proposed here (decision 5).

**Found before writing this plan** (`main` = `2dac04e`; scripts in `.superpowers/sdd/2026-12-30-export-fedele/`; no code was changed):

| What                  | Found                                                                                                                                                                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preview, PNG and SVG  | Compared pixel by pixel in 8 layouts. **Singolo and Pattern are already the same** (0.15 % at most: smoothing). Only the Caleidoscopio differs, by 37 %: its background                                                                                        |
| 7, the cause          | The canvas paints the background, then the circular mask cuts it away with the rest. The SVG puts it outside the mask. The video paints it again behind everything. So preview and PNG are transparent outside the disc, SVG and video are coloured            |
| 39, the cause         | Two wedges that only touch are both half transparent along the edge. On a solid drawing: 1302 to 7461 see-through pixels at 600 px, up to 31 070 at 2480 px, in the SVG too. **With each wedge half a pixel wider on both sides: 0**, for 4, 8, 14, 24 sectors |
| 43                    | Empty mark: Singolo gives a PNG of the background only, and nothing at all for the SVG. Caleidoscopio gives two empty files. Never a message                                                                                                                   |
| 44                    | The Caleidoscopio writes `<use href>` (SVG 2); the Pattern, through paper.js, `<use xlink:href>` (SVG 1.1). **Illustrator 2027 is installed on this Mac**, so this can be tried and not guessed (decision 6)                                                   |
| 53, still images      | A3 at 600 dpi blocks the page 0.32 s (Singolo), 0.36 (Pattern), 0.89 (Caleidoscopio), of which 0.3 is only the PNG encoding, which can be done without blocking                                                                                                |
| 53, video             | "Registro il video… 100%" stays 0.45 s after the end, while the file is closed                                                                                                                                                                                 |
| **Not in the report** | The address of an SVG is revoked right after the click, while `export-video.ts` waits 10 s because "Safari reads a download after the click". Not verified in Safari. One function for all files removes the difference                                        |
| **Not in the report** | A canvas too large for the device (an A3 at 600 dpi is 70 megapixels) gives an empty PNG without any error. From the browsers' documented behaviour, not reproduced here. It needs a message (Review Focus 2)                                                  |

## Decisions (approved on 2026-12-30)

1. **The background always fills the whole tela,** in the Caleidoscopio too: preview, PNG, SVG, video. This is what the app already says ("tela e video mostrano sempre lo sfondo"). A transparent PNG or SVG is still made by turning "Includi sfondo" off. **What changes for you:** a Caleidoscopio PNG with the background included has coloured corners, no longer transparent ones. (Other way: the background only inside the disc, everywhere. A video cannot be transparent, so it would still differ.)
2. **File names: `marchio-singolo-1080x1350.png`.** The word "marchio", the layout, the size. For print: `marchio-pattern-a3-600dpi.png`, `marchio-pattern-a3.svg`, with `orizzontale` after the format when the sheet lies down. For video: `marchio-caleidoscopio-1080x1920.mp4`. In English `mark-single-…`. (Other ways: "bettona" as first word, wrong for any other mark; or a field to type a name, one more thing to fill in.)
3. **After each export a notice: "Esportato «name»".** While a PNG is being made its button says "Preparo…" and both buttons are off; at the end of a recording the header says "Salvo il video…". If a file cannot be made, a notice says so and stays until it is closed. (Other way: no notice, as the browser shows its own.)
4. **Empty mark: "Esporta PNG", "Esporta SVG" and "Esporta video" are off,** with the reason written under them: "Il marchio è vuoto: aggiungi un anello in Anelli." (Other way: buttons on, and the reason only after a click.)
5. **Defect 38 comes in from PR 7,** because it is about the same two lines of text: the section says which frame comes out, "Fotogramma a 1,2 s", with "Vai all'inizio". Only when the animation has keyframes and is not at its start. (Other way: it waits for PR 7.)
6. **The user opens Illustrator by hand;** the agent never starts it. The agent prepares the files and says what to look for. Until the user has answered, 44 is written in the safer format and called "not verified" in the PR and in the report; the work does not wait for the answer.

**Out of scope, on purpose:** "Proporzioni libere" (68), units (41) and the background's colour code (42): PR 7; the late song in Safari and the last frames of a WebM (`CONCERNS.md`); a transparent video; the look of the section, which PR 7 redraws with Impeccable after `DESIGN.md`.

## Global Constraints

- **Work in this folder,** on a new branch `feat/export-fedele` from `main`. The user's server on port 5173 shows the changes live; do not stop it.
- **No saved data changes,** nor its format. Singolo and Pattern files keep the same picture; only their names change.
- **One rule in one place:** what both adapters of the kaleidoscope need is computed in `kaleidoscopeLayout`, never in one of them.
- `src/lib/shadcn/` is not edited.
- Texts in Italian and English, same keys, none unused (`messages-parity.spec.ts`). Terms from `CONTEXT.md` (Tela, Background, layout names).
- Svelte code goes through `svelte-autofixer` until it has nothing to say.
- A defect found on the way: report it, the user decides. No `rm`. No agent without asking.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest or e2e. Server and client may run together. After `bun run check` regenerate the paraglide files with the app's strategy (`TESTING.md`), or 5173 goes to English.
- One commit for each defect, in English, with the `Co-Authored-By` line. PR text in Italian. The user opens and merges the PR.

## Review Focus

1. **"Includi sfondo" off with the Caleidoscopio:** PNG and SVG are transparent outside the disc and between the shapes, and the wider wedges leave no darker line where they overlap. (Task 1)
2. **A PNG too large for the device:** a notice says so and proposes a lower resolution; no empty file is saved, and the buttons work again. (Task 4)
3. **A second click, or SVG while the PNG is being made:** one file for each accepted click, never two at once. (Task 4)
4. **Leaving the section, or changing language, while a PNG is being made:** the file arrives or the failure is said; nothing stays locked. (Task 4)
5. **"Vai all'inizio" with a track that starts later:** a trimmed track gives no value before its start (`CONCERNS.md`), so the mark may not move. The line goes away all the same, because the frame is the first one. (Task 5)

---

### Task 1: One background and no lines in the Caleidoscopio (7, 39)

**Files:**

- Modify: `src/lib/geometry/kaleidoscope.ts`
- Test: `src/lib/geometry/kaleidoscope.spec.ts`; create `src/lib/geometry/kaleidoscope-picture.svelte.spec.ts` (real canvas); `src/lib/components/preview-presenter.export.svelte.spec.ts`

**Interfaces (produced):** `KaleidoscopeLayout` gains `wedgeApexX: number`, the x of the wedge's point before the sector's rotation: `-SEAM_OVERLAP / Math.sin(wedgeAngleRad / 2)`, with `const SEAM_OVERLAP = 0.5` (px on a canvas, units in the SVG). Moving the wedge back along its axis moves both its edges out by that much, parallel to themselves.

- [ ] **Step 0:** `git switch -c feat/export-fedele`; commit this plan: `docs: plan for the faithful export`
- [ ] **Step 1: Failing tests**
  - `kaleidoscope-picture.svelte.spec.ts`, `it.each([4, 8, 14, 24])('%i wedges leave no line between them')`: a solid black 600 px tile, `repeat: 1, tileSize: 3, globalRotation: 7`, no background, drawn at 600×600 with `renderKaleidoscopeToCanvas`, and the SVG of the same tile drawn at 600: no pixel within `size / 2 - 3` of the centre has alpha under 250.
  - Same file, 'the background reaches the corners, whatever the mask': `drawBackground: true, circularMask: true`, frame 400×600: the pixel at (2, 2) is the background colour, opaque; with `drawBackground: false` its alpha is 0.
  - `preview-presenter.export.svelte.spec.ts`, 'preview, PNG and SVG of a Caleidoscopio are the same picture', background `#3366cc`, mask on: `samePicture` (fixtures/pixels) of the visible canvas, the PNG and the SVG at the same width.
- [ ] **Step 2:** Run the three files on client and server. Expected: the line tests fail for every count, the corner test fails with alpha 0, the picture test fails.
- [ ] **Step 3: Implement.** In `renderKaleidoscopeToCanvas` the background is painted last, with `globalCompositeOperation = 'destination-over'`: behind what is drawn, after the mask. Wedge path from `(wedgeApexX, 0)` with the arc centred there; the same shift in the SVG's `kaleido-wedge` path.
- [ ] **Step 4:** Run again: all pass, and so do the video surface tests, which already expected the colour everywhere. Run `same.mjs`: Caleidoscopio under 0.2 % on all three pairs.
- [ ] **Step 5: Commit** `fix: the kaleidoscope has the same background everywhere, and no lines between its wedges`

### Task 2: An SVG that drawing programs open (44)

**Files:** Modify `src/lib/geometry/kaleidoscope.ts` (`generateKaleidoscopeSVG`). Test: `src/lib/geometry/kaleidoscope.spec.ts`.

- [ ] **Step 1:** Today's files for the user to open are ready: `now-kaleidoscope.svg` and `now-pattern.svg` in `.superpowers/sdd/2026-12-30-export-fedele/`, with `now-kaleidoscope-expected.png` to compare. If the user has said what Illustrator shows, write it in the ledger: it says whether 44 is real.
- [ ] **Step 2: Failing test** 'refers to the tile as SVG 1.1 does': the root has `xmlns:xlink="http://www.w3.org/1999/xlink"`, every `<use` has `xlink:href="#kaleido-tile"`, and none has a bare `href=`.
- [ ] **Step 3: Implement,** run: pass. The picture tests of Task 1 still pass.
- [ ] **Step 4:** Put the new file beside them as `new-kaleidoscope.svg`, with its PNG, and name it in the final message for the user to open. If the user has already found that the new file does not open well: `<g id="kaleido-tile">` in place of `<symbol>`, with the size as a `transform` on each `<use>`, and a second file to try.
- [ ] **Step 5: Commit** `fix: the kaleidoscope's SVG refers to its tile as older programs expect`

### Task 3: Names that say what is inside, and one way to save (67)

**Files:**

- Create: `src/lib/export/file-name.ts`, `src/lib/export/save-file.ts`, `src/lib/export/export-still.ts`
- Modify: `src/lib/components/preview-presenter.svelte.ts`, `src/lib/export/export-video.ts`, `ExportSection.svelte`, `messages/*.json`
- Test: create `file-name.svelte.spec.ts`; adapt `preview-presenter.export.svelte.spec.ts` (it reads the files in place of catching downloads), `ExportSection.svelte.spec.ts`, `export-video.svelte.spec.ts`

**Interfaces (produced):**

- `exportFileName(kind: 'png' | 'svg' | VideoFormat): string`
- `saveFile(file: Blob, name: string): void`, moved from `export-video.ts` with its 10 s.
- Presenter: `svgFile(opts: { includeBackground: boolean }): Blob | null` and `pngFile(opts: { includeBackground: boolean }): Promise<Blob | null>` in place of `exportSvg` and `exportPng`; null when there is nothing to draw or the canvas cannot be made. `pngFile` uses `canvas.toBlob`.
- `exportStill(kind: 'png' | 'svg'): Promise<void>`: reads `background.include`, makes the file, saves it with its name.

- [ ] **Step 1: Failing test** for `exportFileName`, in Italian, one row each:

| Tela                                          | Layout        | Kind | Name                                        |
| --------------------------------------------- | ------------- | ---- | ------------------------------------------- |
| screen, post verticale                        | Singolo       | png  | `marchio-singolo-1080x1350.png`             |
| screen, free 16:9                             | Pattern       | svg  | `marchio-pattern-1920x1080.svg`             |
| print A3, vertical, 600 dpi                   | Pattern       | png  | `marchio-pattern-a3-600dpi.png`             |
| print A4, horizontal, 300 dpi                 | Singolo       | png  | `marchio-singolo-a4-orizzontale-300dpi.png` |
| print A3, vertical                            | Caleidoscopio | svg  | `marchio-caleidoscopio-a3.svg`              |
| print A3, vertical (video: `telaVideoSize()`) | Caleidoscopio | mp4  | `marchio-caleidoscopio-1358x1920.mp4`       |

and one in English: `mark-kaleidoscope-1080x1080.webm`. The numbers of the last Italian row are the ones `telaVideoSize()` gives.

- [ ] **Step 2:** Run: fails, the module is missing. Implement; the layout's word is its label in the current language, in lower case. Pass.
- [ ] **Step 3:** Move saving and naming out of the presenter as in Interfaces; adapt the tests, each keeping what it proves. `tela.e2e.ts` and `video.e2e.ts` also check the name.
- [ ] **Step 4:** Client tests of the files touched, then e2e `tela background rings-selection curves layout video`: all pass.
- [ ] **Step 5: Commit** `feat: exported files are named after their layout and size`

### Task 4: Exporting says what it is doing (53)

**Files:** Modify `export-still.ts`, `export-status.svelte.ts`, `ExportSection.svelte`, `export-video.ts`, `RecordingStatus.svelte`, `messages/*.json`. Test: create `src/lib/export/export-still.svelte.spec.ts`; `ExportSection`, `RecordingStatus`, `export-video` specs; `tela.e2e.ts`.

**Interfaces:** `exportStatus.preparing: 'png' | 'svg' | null`. While it is not null both buttons are disabled and the one pressed says `export_preparing` ("Preparo…" / "Preparing…").

**Texts:** `export_done` "Esportato «{name}»" / "Exported “{name}”"; `export_still_failed` "Il file non è riuscito. Se il foglio è grande, prova con una risoluzione più bassa." / "The file could not be made. If the sheet is large, try a lower resolution."; `export_video_saving` "Salvo il video…" / "Saving the video…".

- [ ] **Step 1: Failing tests**
  - 'says it is preparing before the page is busy': `preparing` is `'png'` and a frame has been painted before `pngFile` is called.
  - 'says the name of the file it saved', for PNG, SVG and a video.
  - 'a file that cannot be made is said, and nothing is saved': `pngFile` resolves null, then rejects: a notice without a time limit, no download, `preparing` back to null (Review Focus 2). The next good export takes that notice away.
  - 'one file at a time': two calls together save one file (Review Focus 3).
  - 'the preview goes away meanwhile': the presenter is detached after the click: a file or the failure notice, and `preparing` is null (Review Focus 4).
  - `RecordingStatus`: at `progress: 1` it says "Saving the video…" and still has the button that stops it.
- [ ] **Step 2:** Run: fail. Implement: wait for one painted frame, then make the file; `finally` clears `preparing`. Pass.
- [ ] **Step 3:** e2e in `tela.e2e.ts`: an A3 at 600 dpi shows "Preparo…", then the notice with `marchio-singolo-a3-600dpi.png`. Measure again with `now.mjs`: the longest block is at most 0.1 s for Singolo and Pattern (it was 0.32 and 0.36); the Caleidoscopio loses the 0.3 s of the encoding.
- [ ] **Step 4: Commit** `feat: an export says when it is being made and what it saved`

### Task 5: The section says what comes out (77, 38, 43)

**Files:** Modify `ExportSection.svelte`, `ExportVideoSection.svelte`, `src/lib/state/animation.svelte.ts`, `messages/*.json`. Test: `ExportSection`, `ExportVideoSection` specs, `animation.svelte.spec.ts`, `empty-start.e2e.ts`.

**Interfaces (produced):** `stillFrameSec(): number | null` in `animation.svelte.ts`: the time of the frame that Composizione shows, null at the start of the timeline or when no track has keyframes (`keyframes.hasEnabledTracks()`).

**Texts:** `export_contents` "{layout} · sfondo {color}" / "{layout} · background {color}"; `export_contents_transparent` "{layout} · senza sfondo" / "{layout} · no background"; `export_frame` "Fotogramma a {seconds} s dell'animazione." / "Frame at {seconds} s of the animation."; `export_frame_start` "Vai all'inizio" / "Go to the start"; `export_empty` "Il marchio è vuoto: aggiungi un anello in Anelli." / "The mark is empty: add a ring in Rings." Seconds as in the video's summary: one or two decimals, written for the language.

- [ ] **Step 1: Failing tests**
  - 'says layout and background': "Pattern · background #3366CC"; with Include off, "Pattern · no background".
  - 'says which frame comes out, and goes back to the start': one track with two keyframes, playhead at 40 % of 3 s: "Frame at 1.2 s of the animation."; after the button the line is gone and `animationState.progress` is 0. Without tracks: no line. With a track trimmed to start at 1 s: the line is gone all the same (Review Focus 5).
  - 'an empty mark cannot be exported, and says why': no rings: SVG, PNG and video buttons disabled, the reason visible; one ring added: enabled, the reason gone.
- [ ] **Step 2:** Run: fail. Implement. Pass. Autofixer on both sections.
- [ ] **Step 3:** `empty-start.e2e.ts`: in Composizione and Animazione with an empty mark the reason is in sight; after "Marchio Bettona" the buttons work. At 320 px nothing of the section is cut (`screens.e2e.ts` covers it: run it).
- [ ] **Step 4: Commit** one for each defect: `feat: the export section says layout, background and frame`, `fix: an empty mark is not exported, and the app says why`

### Task 6: Documents

- [ ] `ARCHITECTURE.md` (who makes a file and who saves it; the background rule); `STRUCTURE.md` (three new files); `TESTING.md` (`kaleidoscope-picture.svelte.spec.ts` among the tests that guard a rule; new numbers); `CONTEXT.md`, Background: it fills the whole Tela in every layout. The report: "Corretti" gains 7, 38, 39, 43, 44, 53, 67, 77 (PR 4), with what Illustrator showed. Commit `docs: how files are made and named`

### Task 7: Gate and delivery

- [ ] **Step 1:** One after the other: `bun run check` (0 errors), then the paraglide files again; server and client together; e2e, which also builds. Before: 523 server, 1167 client, 193 e2e; now those plus the new ones, none skipped. No new lint error in the files touched.
- [ ] **Step 2:** On the built app: `same.mjs` (under 0.2 % on every row), one real export of each kind (PNG, SVG, MP4) in each layout, opened and looked at; the section at 390 and 1280 px.
- [ ] **Step 3:** Final whole-branch review by one fresh reviewer (opus), if the user agrees; then one pass of fixes.
- [ ] **Step 4:** Push `feat/export-fedele`; the run on GitHub is green with the expected numbers. Give the user the link and the PR text in Italian.

After the merge, in this order (the user's choice, 2026-12-30): `DESIGN.md` with Impeccable's `document`, then PR 5, 6 and 7, each with its own plan.
