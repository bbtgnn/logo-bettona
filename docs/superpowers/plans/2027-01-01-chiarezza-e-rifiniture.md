# Clarity and Finish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking. **Approved by the user on 2027-01-01** with the twelve recommended decisions and the final review by one `opus` agent for each of the two PRs.

**Goal:** The app says what it did, what it did not do and why; every tool of one kind looks and works the same; what is left of the 81 defects and of "Open Drift" is closed.

**Architecture:** No new mechanism. Notices go through `withUndoNotice` and `showToast`, sliders through `SliderField`, sections through `SidebarCollapsible`; the work is mostly to bring into them what still does by itself. Part A changes what the app says and does, Part B how it looks.

**Tech Stack:** Svelte 5, Tailwind 4, bits-ui, paper.js, paraglide, phosphor-svelte, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/reports/2026-12-29-critica-ui-ux.md`, defects 19, 22–24, 34, 35, 37, 40–42, 45–47, 68–74, 78, 80, 81 (PR 7 of that list; 38, 75 and 76 are done) and choice A; "Open Drift" and the rules it cites in `DESIGN.md`; `CONTEXT.md` for the words.

**Found before writing this plan** (`fix/quattro-rifiniture`, Chromium only; `probe.mjs` and `more.mjs` in `.superpowers/sdd/2027-01-01-chiarezza/`, pictures in `pics/`; no code was changed):

| What   | Found                                                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19     | No notice after applying a curve to ring 2                                                                                                                                                                                |
| 22     | The three icons of a custom curve have a name for screen readers and no tooltip                                                                                                                                           |
| 23     | Read in `bend.ts`: the top of the editor is the outside of the ring, left to right is clockwise                                                                                                                           |
| 24     | With one custom curve the row is at 662 px of 900. Nothing scrolls to it, so in a low window or with more curves it is out of sight                                                                                       |
| 34, 35 | At 1280 × 600 the preview of the third column begins at x = 1288, out of the window; from the keyboard there is none. The last row ends at 637 px and the sheet does not scroll. The grid touches both edges of the sheet |
| 37     | With Rotazione tessera at 90, Avanzate is closed after a change of section                                                                                                                                                |
| 45     | With Onda audio on, the morph rows say nothing. The card above does                                                                                                                                                       |
| 46     | No notice; **and the focus falls on the page's body** (defect 56 again). The song is not in the history, so Undo cannot bring it back: it needs its file again                                                            |
| 47     | "Esporta video" is at 1334 px of 900. In Composizione the title "Esporta" is at 874: its buttons are out of sight too                                                                                                     |
| 71     | "abc" and "99" are corrected in silence. **Not in the report: "1,5" goes back to 0:00:00, because only the point is read, and Italian writes a comma**                                                                    |
| 74     | 999 → 999; 0 → 1; radius −5 → 0.1; height 50 → 1, all without a word. One change with 1000 copies takes 74 ms, with 5000 353 ms, and the value is saved                                                                   |
| 80     | The panel still takes 0.2 s. The ring of About plays by itself in any case                                                                                                                                                |
| 81     | The `paraglide` script has no `--strategy`. With it, the strategy is that of `vite.config.ts`                                                                                                                             |

## Decisions (approved on 2027-01-01)

1. **Two PRs, one plan.** PR 7 "Chiarezza" is Part A (what it says and does), PR 7b "Rifiniture" is Part B (how it looks: judged by eye, in every section). (Other way: one PR of 18 tasks.)
2. **"Carica da libreria" becomes one step.** A press chooses a curve; the ring it would make is always at the foot of the sheet, with Applica, as in the sheet of the arrival shape. Today: press, second page, Applica. (Other way: keep the two pages and only give the preview a fixed place.)
3. **The export buttons stay at the foot of the panel,** in Animazione and in Composizione, while the rest scrolls. They take about 50 px, 60 with a finger. (Other way: only in Animazione, as the report says.)
4. **New words.** "Stacca" → **"Rendi indipendente"**; "! morph" → **"perde la forma di arrivo"**; "Proporzioni libere" → **"Altre proporzioni"**, still seven (a free W × H is a new function, list D); "About" → **"Info"** in Italian; "palette" → **"tavolozza"**; 🇮🇹 ita / 🇬🇧 eng → **Italiano / English**. Morph, Loop, Pattern, Hold and fps stay: they are the words of the trade.
5. **The time stays `0:03:00`** (minutes, seconds, frames, as in After Effects). While you type, "min:s:f" takes the place of the total beside it; a comma is accepted; what cannot be read, or is past the end, gets a notice. (Other way: `3,00 s` everywhere: clearer, but frames can no longer be typed.)
6. **A typed value that is not kept gets a notice:** "Copie: 0 non è possibile, ora è 1". **Copies stop at 360.** A saved mark with more keeps them until you change the number. (Other way: no limit, only the notice.)
7. **The curve editor says "esterno" above and "interno" below,** and draws the copy on each side in light grey, so the joint is in sight. Nothing there can be taken. In the 16 px at the sides only the beginning of the copies shows; the editor stays as large as it is.
8. **Back to the mark's value is a chain link** (`LinkSimple`), no longer the arrow of Undo: the ring is tied to the mark again. (Other way: a word; "Ripristina" is already Redo.)
9. **Griglia and Aggancia become checkboxes,** as every other on/off of the app. The pill goes, and `switch/` with it, since nothing else uses it. (Other way: the same switch with 4 px corners.)
10. **Every slider is the same,** with its number to type, in Animazione and Caleidoscopio too. There the field does not go past the ends of the slider: an animated value must stay within them.
11. **While a colour is being chosen the other rings do not fade** (choice A of the report): the blue outline stays. Colours are judged together. (Other way: as today.)
12. **At the end `critique` and `audit` run again,** with the scores beside those of 2026-12-29. What they find is a list for you, not work for this PR.

**Approved apart:** the final review by one `opus` agent, once for each PR, as for PR 6.

**Out of scope, on purpose:** list D (add and remove points, larger editor with zoom, Ripristina per panel, free W × H, apply with one press); import of `<use>`; the 260 px of the timeline on very large screens; the graph at 800%; a finger on the empty canvas of the editor; the notice of a newer version that scrolls away in Tracciati; the song of Safari, Firefox.

## Global Constraints

- **Work in this folder,** Part A on `feat/chiarezza` from `main` once `fix/quattro-rifiniture` is merged, Part B on `feat/rifiniture` from `main` once Part A is. The user's server on port 5173 shows the changes live; do not stop it.
- **Saved data and exported files do not change,** nor their formats. Values on the page may be written differently (a unit), never stored differently.
- WCAG 2.2 AA. Text at least 12 px. Targets 24 × 24 px with a mouse, 44 × 44 with a finger. Every rule of `DESIGN.md`.
- Texts in Italian and English, same keys, none unused (`messages-parity.spec.ts`). Terms from `CONTEXT.md`. A short name that repeats on a page has its owner added for screen readers, as today (`· Anello 1`).
- Svelte code goes through `svelte-autofixer` until it has nothing to say. Read Impeccable's `craft-floor.md` before the first UI edit; use its `clarify` in Part A, `layout` and `polish` in Part B.
- A defect found on the way: report it, the user decides. No `rm`. No agent without asking.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest or e2e. Server and client may run together.
- One commit for each defect, in English, with the `Co-Authored-By` line. PR text in Italian. The user opens and merges the PR.

**Commands** (`T` = `bash .superpowers/sdd/2026-12-30-tastiera-lettori/t.sh`, `E` = `bash .superpowers/sdd/2026-12-29-schermi/e2e.sh`): `RED=1 T "<server files>" "<client files>"` to see a test fail, without `RED=1` to see it pass; `E <file> -g "<name>"` for one e2e. In every task "red" means: run it, and it fails for the reason the step gives.

## Review Focus

1. **The same curve is applied again to the ring that has it:** nothing changed, so no notice and no Undo step. (A2)
2. **A song is removed and another chosen before Undo is pressed:** Undo is no longer offered, and never puts the old song over the new one. (A2)
3. **A colour is pasted with spaces, without `#` or with three digits:** accepted; something else leaves the colour as it was, with a sentence, and never an empty field. (A6)
4. **Tab reaches a control that lies under the export buttons at the foot,** at 320 × 568: it is scrolled into sight above them. (A8)
5. **A number is typed for an animated slider, past its end:** the keyframe takes the end, as in the timeline, and the notice says so. (B1)

---

## Part A: PR 7 "Chiarezza"

### Task A1: One language strategy for `dev` and `check` (81)

**Files:** Modify `package.json` (`paraglide`). Create `src/lib/i18n-strategy.spec.ts` (server).

- [ ] **Step 1: Failing test** `check and dev compile the texts with the same strategy`: the words after `--strategy` in the `paraglide` script of `package.json` equal the list in `strategy: [...]` of `vite.config.ts`, both read as text. Red: the script has none.
- [ ] **Step 2:** add `--strategy custom-safeLocalStorage preferredLanguage baseLocale` to the script. Green. Then `bun run check` and `grep -A4 "export const strategy" src/lib/paraglide/runtime.js`: the three names, in that order.
- [ ] **Step 3: Commit** `fix: let check compile the texts as dev does`

### Task A2: What is applied or removed gets its notice (19, 46)

**Files:** Modify `src/lib/state/curve-actions.ts`, `src/lib/state/animation.svelte.ts`, `src/lib/components/{MorphCard,AudioFilePanel}.svelte`, `src/routes/paths/+page.svelte`, messages. Test: `src/lib/state/curve-actions.svelte.spec.ts`, `MorphCard.svelte.spec.ts`, `AudioFilePanel.svelte.spec.ts`.

**Interfaces — Produces:**

- `applyCurveToRing(index: number, curveId: string, openRing?: (index: number) => void): RingCurveError | null`; with `openRing` the notice also has "Vai ad Anelli", as `useCurveInNewRing`.
- `removeSong(): { restore: () => Promise<void>; canRestore: () => boolean }` in `animation.svelte.ts`: calls `clearAudioFile()`; remembers the `File` given to `loadAudioFile`, the region and Ripeti; `restore` loads it again and puts both back; `canRestore` is false once another song is loaded or loading, or this one is back.

| Key                     | it                            | en                            |
| ----------------------- | ----------------------------- | ----------------------------- |
| `toast_curve_applied`   | {ring} ora usa «{curve}»      | {ring} now uses “{curve}”     |
| `toast_arrival_deleted` | Forma di arrivo tolta: {ring} | Arrival shape removed: {ring} |
| `toast_song_removed`    | Canzone tolta: «{name}»       | Song removed: “{name}”        |

- [ ] **Step 1: Failing tests:** `applying a curve to a ring says so, and Undo takes it back`; `when it takes the arrival shape away the notice says both` (the two sentences joined by ". "); `the same curve again says nothing and is not a step` (Review Focus 1: no toast, `history.canUndo` unchanged); `removing an arrival shape says so; Undo brings back the shape and its track`; `and the focus goes to "Forma di arrivo" of the same ring`; `removing the song says so; Undo loads it again with its part and Ripeti`; `Undo of the song is not offered once another is chosen` (Review Focus 2).
- [ ] **Step 2:** red: no toast, focus on `BODY`.
- [ ] **Step 3: Implement.** The arrival shape through `deleteWithUndo` around `removeRingMorph`, the focus through `focusSoon` to `morph-create-{i}`. The song through `showToast` with an action of its own: the history does not know songs.
- [ ] **Step 4:** green, both files whole. **Step 5: Commit** three times: `fix: say that a curve was applied to a ring`, `fix: let a removed arrival shape be undone from its notice`, `fix: let a removed song be brought back`

### Task A3: The library in one step, with its preview in sight (34, 35)

**Files:** Modify `src/lib/components/LibraryPickerSheet.svelte`, messages (remove what the second page used if nothing else does). Test: its spec, `src/routes/(app)/screens.e2e.ts`.

**Interfaces — Consumes:** the layout of `ArrivalPickerSheet.svelte` (radios in a grid, list that scrolls with `px-4`, foot with a line above). Props do not change.

- [ ] **Step 1: Failing tests.** Spec: `a press chooses, Apply applies` (one page: `library-picker-confirm` is there at once, off until the choice differs from `currentId`); `the preview shows the curve under the pointer, else the one with the focus, else the chosen one`; `without any, the curve in use`. E2e at 1280 × 600 and 390 × 844: `the library scrolls to its last curve, and its preview is inside the window`: last entry scrolled into view has its bottom above the top of the foot; the box of `path-preview` is within the viewport; the grid is 16 px from both edges of the sheet.
- [ ] **Step 2:** red: no confirm button, preview at x = 1288, no scroll.
- [ ] **Step 3: Implement.** `role="radiogroup"` of labels with a hidden radio, as in the arrival sheet; the foot holds `RingPreview` (`data-testid="path-preview"`, 160 px, 120 under 700 px of height), the name of the curve, Indietro (closes) and Applica. On a phone the sheet is as wide as the window, as `ApplyToRingSheet`.
- [ ] **Step 4:** green. **Step 5: Commit** `fix: choose a curve of the library in one step, with the preview in sight`

### Task A4: Tracciati explains itself (22, 23, 24, 78)

**Files:** Modify `src/lib/components/{CustomCurveItem,CurveEditor}.svelte`, `src/routes/paths/+page.svelte`, `src/lib/components/return-focus.ts` if the scroll belongs there, messages. Test: specs of the two components, `src/routes/paths/path-manager.e2e.ts`.

| Key                             | it                                       | en                             |
| ------------------------------- | ---------------------------------------- | ------------------------------ |
| `curve_editor_outside`          | esterno                                  | outside                        |
| `curve_editor_inside`           | interno                                  | inside                         |
| `tracciati_grid_constrain_hint` | Tieni premuto Maiusc per vincolare a 45° | Hold Shift to constrain to 45° |

- [ ] **Step 1: Failing tests:** `each icon of a curve has a tooltip with what it does` (`title` = Rinomina, Duplica, Elimina); `the editor says which side is outside` (both words on the page, "esterno" above "interno"; part of the description of the canvas); `the copies beside the curve are drawn and cannot be taken`: with the starting curve of "Crea curva", pixels of the neighbour's colour at the left and right of the frame, and a press there chooses no point; `a new or imported curve is brought into sight` (e2e, 1280 × 600 with 12 custom curves: the new row is inside `sidebar-content`); `the 45° hint is beside Aggancia, without opening Avanzate; with a finger it is not there`.
- [ ] **Step 2:** red for each.
- [ ] **Step 3: Implement.** Neighbours: two copies of the path moved by the width of its bounds (`paperPath.bounds.width`, what `bend` divides by), in Edge (`CANVAS_COLORS`), 1 px, under the curve; redrawn in `syncHandleItems`' place at every move, or the joint lags behind the drag. Words: `text-xs` Pencil on the frame's top and bottom edge, out of reach of the pointer. Scroll: `scrollIntoView({ block: 'nearest' })` on `[data-curve-name]` after `tick()`, for Crea and Importa; on a phone the panel closes and nothing scrolls.
- [ ] **Step 4:** green; look at the editor at 1440 and 320 px with Curva 2, 7 and a curve narrower than its frame. **Step 5: Commit** four times, one for each defect.

### Task A5: Values with their unit; what is not kept is said (41, 74)

**Files:** Modify `src/lib/components/SliderField.svelte`, `{PatternPanel,SinglePanel}.svelte`, `src/lib/state/composition.ts`, messages. Test: `SliderField.svelte.spec.ts`, `composition.copies-global.spec.ts`, `composition.copies-override.spec.ts` (server), `PatternPanel.svelte.spec.ts`.

**Interfaces — Produces:** `SliderField` takes `unit?: '%' | '°'`: written inside the field at the right, in Pencil, tied to it with `aria-describedby`, and said by the slider in `aria-valuetext` ("45 %"). `MAX_COPIES = 360` in `composition.ts`, kept by `setCopies` and `setRingCopiesOverride`, not by the loading of saved data.

| Key                | it                                             | en                                                 |
| ------------------ | ---------------------------------------------- | -------------------------------------------------- |
| `toast_value_kept` | {label}: {asked} non è possibile, ora è {kept} | {label}: {asked} is not possible, it is now {kept} |

- [ ] **Step 1: Failing tests:** `the unit is in the field and in what the slider says`; `a typed value that is not kept is told`: Copie, 0 → toast "Copies: 0 is not possible, it is now 1"; `less than a step away it is not` (33.4 in a field of whole percents; 8.5 copies); `an arrow at the end of the range says nothing`; `copies stop at 360; a saved mark with 999 keeps them`. In Pattern: size, spacing, row shift and offsets `%`, the two rotations `°`; in Singolo all `%`.
- [ ] **Step 2:** red. **Step 3: Implement:** in `commit`, after the `tick()`, only for what was typed: `Math.abs(asked - value) >= step`. Numbers in the notice as the current language writes them.
- [ ] **Step 4:** green. **Step 5: Commit** `fix: write the unit beside percentages and degrees`, `fix: say when a typed value is not kept, and stop copies at 360`

### Task A6: Composizione (37, 42, 68)

**Files:** Create `src/lib/components/HexField.svelte` and spec. Modify `KaleidoscopePanel.svelte`, `BackgroundSection.svelte`, `InheritableColor.svelte`, `CanvasSection.svelte`, `src/lib/color/apply.ts`, messages.

**Interfaces — Produces:**

- `parseHex(text: string): string | null` in `color/apply.ts`: trims, adds `#`, accepts 3 or 6 digits, returns six in lower case.
- `HexField`: props `value: string`, `label: string`, `onchange: (color: string) => void`, `testid: string`. Text field, 7 characters wide, upper case; commits on Enter and on leaving, Escape takes back; something else than a colour puts the old one back and shows `colors_invalid`'s sentence under it until the next edit.

- [ ] **Step 1: Failing tests:** `parseHex`: `' 264653 '` → `#264653`, `'#abc'` → `#aabbcc`, `'red'`, `''`, `'#12'` → null (Review Focus 3); `a pasted colour paints the background`; `what is not a colour leaves it, and says why`; `the colour of a ring can be typed too, and is then an Exception`; `Avanzate is open when a value in it is not at its start, is animated, or the circular mask is on`; `"Altre proporzioni" is the name of the list and of the choice`.
- [ ] **Step 2:** red. **Step 3: Implement;** Avanzate as `advancedInUse` of `AudioBarsCard.svelte`, against `DEFAULT_KALEIDOSCOPE`. `tela_free` → "Altre proporzioni" / "Other proportions".
- [ ] **Step 4:** green. **Step 5: Commit** three times, one for each defect.

### Task A7: The timeline says what it does with time (45, 71, 72)

**Files:** Modify `src/lib/state/animation.svelte.ts` (`HiddenReason`, `hiddenReason`), `src/lib/components/animatable-group-text.ts`, `{AnimateParamMenu,TimelinePanel,TimelineTrack}.svelte`, `src/lib/animation/timeline-geometry.ts`, messages. Test: the specs beside them.

**Interfaces — Produces:** `HiddenReason` gains `'morph-held'`, given when `morphStatus() === 'suspended'`.

| Key                          | it                                                                          | en                                                                    |
| ---------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `timeline_hidden_morph_held` | sospeso: un effetto audio è acceso                                          | on hold: an audio effect is on                                        |
| `timeline_time_format`       | min:s:f                                                                     | min:s:f                                                               |
| `timeline_time_invalid`      | «{text}» non è un tempo. Scrivi minuti:secondi:fotogrammi, o i secondi: 1,5 | “{text}” is not a time. Write minutes:seconds:frames, or seconds: 1.5 |
| `timeline_time_past_end`     | La timeline finisce a {time}.                                               | The timeline ends at {time}.                                          |
| `timeline_trim_in_hint`      | Inizio taglio: prima di qui la traccia non muove niente                     | Trim start: before this the track moves nothing                       |
| `timeline_trim_out_hint`     | Fine taglio: dopo qui la traccia non muove niente                           | Trim end: after this the track moves nothing                          |

- [ ] **Step 1: Failing tests:** `with an audio effect on, the morph rows say that they are on hold; Combina comunque wakes them`; `a kaleidoscope that does not follow the audio leaves them awake`; `the morph can still be added from the menu while on hold`; `parseTimecode('1,5', 30)` → 1.5; `what cannot be read gets a notice and the time stays`; `past the end it goes to the end, and says so`; `while typing, the format takes the place of the total and the bar keeps its width`; `each trim has a tooltip`.
- [ ] **Step 2:** red. **Step 3: Implement.** In the menu a group is off for every reason but `morph-held`.
- [ ] **Step 4:** green. **Step 5: Commit** three times, one for each defect.

### Task A8: The export is always in sight (47)

**Files:** Create `src/lib/components/PanelFoot.svelte`. Modify `{ExportVideoSection,ExportSection,AppShell}.svelte`. Test: `src/routes/(app)/screens.e2e.ts`, specs of the two sections.

**Interfaces — Produces:** `PanelFoot`, one snippet `children`: `sticky bottom-0` on Table Edge with a Hairline above and `data-panel-foot`. It must be a child of the panel's own list, not of a section: a sticky box does not leave its parent.

- [ ] **Step 1: Failing e2e,** at 1440 × 900, 1280 × 600 and 320 × 568, in both sections: `the export buttons are in sight at the top of the panel and at its end`; `also with the Esporta section closed`; `a control reached with Tab is never under them` (Review Focus 4: for every control of the panel, focused in turn, its box does not meet that of the foot).
- [ ] **Step 2:** red: 1334 px of 900. **Step 3: Implement.** In the foot: the buttons, and the line that says why they are off or refuse (`role="status"`). In the section: summary, format, notes. The scroller of `AppShell` gets `scroll-padding-bottom` as high as the foot when there is one (`has-[[data-panel-foot]]`). The points editor covers it, as it covers the rest.
- [ ] **Step 4:** green; look at 320 × 568: at least two thirds of the panel are left. **Step 5: Commit** `fix: keep the export buttons in sight`

### Task A9: Words (69, 70)

**Files:** Modify messages, `src/lib/shadcn/ui/sheet/sheet-content.svelte`, `{LanguageSwitcher,ApplyToRingSheet}.svelte`, every spec that reads the old words. Test: `ApplyToRingSheet.svelte.spec.ts`, `LanguageSwitcher.svelte.spec.ts`, `src/routes/(app)/names.e2e.ts`.

| Key                                    | it                                                              | en                                                        |
| -------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------- |
| `common_close` (new, for the sheets)   | Chiudi                                                          | Close                                                     |
| `header_language`                      | Lingua                                                          | Language                                                  |
| `header_about`, and the title of About | Info                                                            | About                                                     |
| `curve_detach`                         | Rendi indipendente                                              | Make independent                                          |
| `curve_detach_hint`                    | «Rendi indipendente» crea una copia usata solo da questo anello | “Make independent” makes a copy only this ring uses       |
| `toast_rings_linked`                   | …che la usano. «Rendi indipendente» crea una copia.             | …that uses it. “Make independent” makes a copy.           |
| `apply_morph_warning`                  | perde la forma di arrivo                                        | loses its arrival shape                                   |
| `apply_morph_warning_hint`             | La curva ha un altro numero di punti. Si può annullare.         | The curve has a different number of points. You can undo. |
| `composition_background_use_palette`   | Usa lo sfondo della tavolozza                                   | Use the palette's background                              |

- [ ] **Step 1: Failing tests:** `no English on the page in Italian`: in the four sections, with each sheet open, no accessible name is "Close", "About", "lan" or "Stacca"; `the languages are written in full, each in its own` (`<option lang="it">Italiano`, no flag); `the warning of a lost arrival shape is a sentence on its row`.
- [ ] **Step 2:** red. **Step 3: Implement.** The warning goes on a line of its own under the name of the ring, in Error Red, no longer in a column of 56 px. One spelling in English: American (`center`, `colors` in About too). `CONTEXT.md` keeps its terms.
- [ ] **Step 4:** green; header and ring card at 320 px: nothing cut, no scroll sideways. **Step 5: Commit** twice, one for each defect.

### Task A10: Documents, gate, delivery

- [ ] **Step 1:** report: the defects of Part A in "Corretti"; `CONCERNS.md` (sheet edited by hand, in the list of the library), `TESTING.md` (counts), `DESIGN.md` (foot of the panel, unit in a field, notice of a value not kept), then `sidecar.mjs`.
- [ ] **Step 2:** `bun run check` → 0 errors, 0 warnings; `T all all` → all pass; `caffeinate -is bunx playwright test --workers=8` → all pass. Pictures of the four sections at 1440, 820, 390 and 320 px, looked at one by one.
- [ ] **Step 3:** final review by one `opus` agent if approved: diff from `main`, this plan, Review Focus 1–4. Critical and important findings are fixed with a test first; the rest is a list for the user.
- [ ] **Step 4:** push `feat/chiarezza`; compare link and Italian text for the PR. Stop: the user opens and merges it.

---

## Part B: PR 7b "Rifiniture"

### Task B1: One slider everywhere (40)

**Files:** Modify `src/lib/components/{AnimatableSlider,RingOverrideConfigItem,SliderField}.svelte`, `src/lib/state/{animatable-params,kaleidoscope-params}.ts`, `src/routes/layout.css` (the rules of `[type='range']` go). Test: their specs; `effects`, `timeline`, `layout` and `look` e2e.

**Interfaces:**

- Consumes: `SliderField` with `unit` (A5), `allowedValue(param, value)`.
- Produces: `SliderField` takes `before?: Snippet` (the stopwatch, before the name), `after?: Snippet` (the note under the slider), `name?: string` (the accessible name, when the label on the page is shorter: "Onda audio · Intensità") and `describedby?: string`. `AnimatableParam.unit?: '°'`, for the three rotations, in the timeline's Valore too.

- [ ] **Step 1: Failing tests:** `no slider of the browser is left` (e2e, the four sections with everything open: no `input[type=range]`); `an effect's value can be typed`; `a number past the end of an animated slider becomes a keyframe at the end, and is told` (Review Focus 5); `a slider of Animazione keeps the focus and makes one Undo step for a held arrow`; `the slider of an animated param follows the playhead while it plays` and reports nothing by itself.
- [ ] **Step 2:** red. **Step 3: Implement:** `onchange={(v) => changeParam(param, allowedValue(param, v))}`. The number leaves the name: "Intensità", no longer "Intensità (0.3)". Specs that `fill` a range now fill the field and press Enter.
- [ ] **Step 4:** green; measure a playback of the Bettona mark with the panel open before and after: no more than 10% more time for each frame, or the field is updated only when its text changes. **Step 5: Commit** `fix: use one slider everywhere, with its number`

### Task B2: The navigation is a line, not a block

**Files:** Modify `SidebarNav.svelte`, `layout.css` (`sidebar-nav-pill` → `sidebar-nav-line`). Test: `SidebarNav.svelte.spec.ts`, `look.e2e.ts`.

- [ ] **Step 1: Failing e2e** `the section you are in has a line under it and no block`: active link Deep Ink, weight 600, no background, no shadow; one 2 px line in Ink at its bottom; the others Pencil; the `nav` has no border or ground. The existing tests on widths (it and en, 320 px) stay green.
- [ ] **Step 2:** red. **Step 3: Implement;** the line has the view-transition name. **Step 4:** green; look at the slide between Tracciati and Anelli (two layouts) and at 320 px. **Step 5: Commit** `style: mark the section you are in with a line`

### Task B3: Every icon is an icon (73, and the ⏱ of 72)

**Files:** Modify `InheritableControl`, `InheritableColor`, `AnimatableSlider`, `TimelineTrack`, `TimelinePanel`, `AnimateParamMenu`, `MorphCard`, `ArrivalPickerSheet`, `EmptyMark` (`.svelte`), messages. Test: `look.e2e.ts`, specs that read "+ …".

| Today             | Phosphor                  |     | Today                                 | Phosphor        |
| ----------------- | ------------------------- | --- | ------------------------------------- | --------------- |
| ↺ of an Exception | `LinkSimple`              |     | × of a track                          | `X`             |
| ⏱                 | `Timer`                   |     | − + of the zoom                       | `Minus`, `Plus` |
| ▸ of Timeline     | `CaretRight`, `CaretDown` |     | + of a track, and "+ " in three texts | `Plus`          |

- [ ] **Step 1: Failing tests:** `no character stands for an icon`: in the four sections, in both languages, no button or its text has ⏱ ↺ ▸ × − + → or a flag, except the "×3" that counts uses; `the icon of Undo is only Undo's` (the path of its SVG appears once on the page); `the stopwatch shows its edge when off` (Edge line, 3:1) `and says what a press does` (title: "Anima questo parametro" / "Togli l'animazione", new key `editor_unanimate_this_param`).
- [ ] **Step 2:** red. **Step 3: Implement.** The stopwatch is an Outline button, Ink when on. "→ PNG 1080 × 1080 px" loses its arrow. "usa + Anima parametro" becomes "usa «Anima parametro»". Arrows that mean "go to" inside a sentence ("Composizione → Sfondo") stay words: "in Composizione, Sfondo".
- [ ] **Step 4:** green. **Step 5: Commit** `fix: give back-to-the-mark an icon of its own`, `style: draw every icon from one set`

### Task B4: Corners, weights, frame

**Files:** Modify `CurveEditor.svelte` (checkboxes), `PreviewCanvas.svelte`, `src/routes/paths/+page.svelte`, `CurveEditorPanel.svelte`, `ApplyToRingSheet.svelte`, `ArrivalPickerSheet.svelte`. Delete `src/lib/shadcn/ui/switch/` with `git rm` (decision 9). Test: `look.e2e.ts`, `CurveEditor.svelte.spec.ts`, `path-manager.e2e.ts`.

- [ ] **Step 1: Failing tests:** `in Anelli the mark has no frame; in Composizione and Animazione a line says where the Tela ends`; `nothing is rounder than 4 px, but a round choice and the points of a curve`; `600 is only the section you are in and an Exception`; `Griglia and Aggancia are checkboxes, pressed on their words too`; `the two groups of Tracciati open and close as every other section, and remember it`.
- [ ] **Step 2:** red. **Step 3: Implement.** `PreviewCanvas`: the line only when `view !== 'mark'`; the mark must not move between sections by more than its 1 px. Tracciati: the two groups become `SidebarCollapsible`, in the `divide-y` list of the other sections; `SidebarCollapsible` gets `contentTestid?: string` for their lists. The e2e of the switches (`each switch … to the last pixel`) becomes one on the checkboxes.
- [ ] **Step 4:** green. **Step 5: Commit** one for each row of "Open Drift" it closes.

### Task B5: Nothing moves for who asks for stillness (80)

**Files:** Modify `layout.css`, `AboutHeroRing.svelte`. Test: `look.e2e.ts`, `AboutHeroRing.svelte.spec.ts`.

- [ ] **Step 1: Failing tests** with `reducedMotion: 'reduce'`: `panel, sheets and menus are at once in their place` (every computed `transition-duration` and `animation-duration` at most 0.01 s); `a sheet still closes and gives the focus back` (bits-ui waits for the end of the animation); `the ring of About stands still`; `the mark still plays when Play is pressed`.
- [ ] **Step 2:** red. **Step 3: Implement:** in the media query that is there, `*, ::before, ::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; }`; About reads `matchMedia` and listens for its change. **Step 4:** green. **Step 5: Commit** `fix: keep still for who asks for reduced motion`

### Task B6: Colours are judged together (choice A)

**Files:** Modify `src/lib/state/selection.svelte.ts`, `src/lib/geometry/mark-highlight.ts` (`DIMMED_OPACITY`), `src/lib/components/preview-presenter.svelte.ts`, `InheritableColor.svelte`, `MonochromePaletteEditor.svelte`. Test: `preview-presenter.selection.svelte.spec.ts`.

**Interfaces — Produces:** `choosingColor(on: boolean): void` in `selection.svelte.ts`, called on focus and blur of a colour field of a ring or of a palette; while on, the ring in evidence keeps its outline and the others opacity 1.

- [ ] **Step 1: Failing tests:** `while a colour field is in use the other rings do not fade, and the outline stays`; `they fade again when it is left`; `also when the field goes away with its card`. **Step 2:** red. **Step 3: Implement. Step 4:** green. **Step 5: Commit** `feat: show every ring in full while a colour is chosen`

### Task B7: Polish, documents, gate, delivery

- [ ] **Step 1:** Impeccable `layout`, then `polish`, on pictures of the four sections, the sheets and the points editor at 1440, 820, 390 and 320 px. Only corrections to rules already in `DESIGN.md`; a new idea goes to the user's list.
- [ ] **Step 2:** `DESIGN.md`: "Open Drift" is empty and goes; Exceptions, icons and foot of the panel as they are now; `sidecar.mjs`. Report: everything in "Corretti", choice A decided. `CONCERNS.md`: `sheet` and no `switch` among the parts edited by hand. `TESTING.md`: counts.
- [ ] **Step 3:** the whole gate, as in A10, and the final review if approved, with Review Focus 5. Push `feat/rifiniture`; link and text. Stop.

### Task B8: The same exam again, once B is merged

- [ ] **Step 1:** Impeccable `critique` on the four sections and `audit` on the app, built as published, at the same sizes as on 2026-12-29 and without reading the old scores first. Ask the user before it, if the skill wants agents of its own.
- [ ] **Step 2:** `docs/reports/<date>-critica-ui-ux.md`: scores beside the old ones (Tracciati 18, Composizione 21, Anelli 22, Animazione 25 of 40; audit 12 of 20), what was found and is not in this plan, list D again with a recommendation. The user decides what comes next.
