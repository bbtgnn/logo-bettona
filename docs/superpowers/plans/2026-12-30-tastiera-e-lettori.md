# Keyboard and Screen Readers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking. **Approved by the user on 2026-12-30** with the twelve recommended decisions and the final review by one `opus` agent for each of the two PRs.

**Goal:** Everything the app does with the mouse can be done from the keyboard, with the focus always in sight and never lost; a screen reader hears what each thing is; nothing is too small to read or to press.

**Architecture:** One line for the focus, in `layout.css`, instead of one in each component. One small helper reads the arrows for every handle, and each handle moves through the function its drag already uses. The points of a curve, drawn on a canvas, get real buttons over the drawing for the keyboard; the pointer goes on using the canvas.

**Tech Stack:** Svelte 5, Tailwind 4, bits-ui, paper.js, paraglide, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/reports/2026-12-29-critica-ui-ux.md`, defects 12–16, 31–33, 36, 52, 54, 56–60 (PR 6 of that list; 55 and 61 are done); the PR 6 rows of "Open Drift" and the rules Focus, Reach and 12 Pixel Floor in `DESIGN.md`; the row "Accessibility" of `.planning/codebase/CONCERNS.md`; what PR 3 and PR 5 put off.

**Found before writing this plan** (`main` = `19fe0a1`; scripts in `.superpowers/sdd/2026-12-30-tastiera-lettori/`; no code was changed; measured in Chromium only, no screen reader):

| What                           | Found                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Not in the report: sliders** | **An arrow moves a slider by one step, then the focus is lost.** Five presses on Copie: 8 → 9. All the sliders of Marchio, rings, layout, keyframe value and grid density. Cause: `slider.svelte:49` keys the thumb by an object that is new at each value, so the thumb is made again. The browser's own sliders (Animazione, Caleidoscopio) are fine |
| 12, 13, 14, 15, 52             | All reproduced: ring handle, song, keyframes, points, playhead, trims and graph points do nothing from the keyboard                                                                                                                                                                                                                                    |
| 16                             | `lang` is `en` after choosing Italian and reloading                                                                                                                                                                                                                                                                                                    |
| 31                             | Enter on the bin is cured; the bin is still a button inside a button                                                                                                                                                                                                                                                                                   |
| 32, 33                         | Space does nothing; both palettes are called "Elimina tavolozza"; three colour fields without a name                                                                                                                                                                                                                                                   |
| 36                             | With the points editor open, Tab goes through 49 covered controls. Escape closes the editor also while the panel is hidden                                                                                                                                                                                                                             |
| 54                             | Seven ways to draw the focus; the most common is 1 px at half strength. In a menu, the item in use is grey 0.97 on white: about 1.1:1. A 2 px line, tried in the page, is cut by its box in 18 places: section titles, the two buttons of Schema, the ends of the timeline                                                                             |
| 56                             | Focus on the page's body after: ↺, Stacca, renaming (Enter and Esc), deleting a curve, a ring or a palette, "Duplica per modificare", and Annulla or × of a notice                                                                                                                                                                                     |
| 57                             | Worse than written: Anelli and Animazione **keep the title of the section before** ("Composizione — logo-bettona" while in Animazione). No heading in three sections out of four, no name on any canvas                                                                                                                                                |
| 58                             | With the Bettona mark: 11 "Keyframe", 5 "Aggiungi keyframe", 5 + 5 trims, 4 "Trascina per riordinare", 4 "Azioni anello", 11 "Duplica per modificare". "Tracce / Grafico" do not say which is on                                                                                                                                                       |
| 59                             | Under 24 px with a mouse: Animazione 53 of 94, Anelli 16 of 55, Composizione 8 of 30, Tracciati 4 of 44. Under 44 px on a phone: 90, 52, 26, 37                                                                                                                                                                                                        |
| 60                             | 48 texts in 28 components. At 12 px all fits, except the names of the sections in a 320 px panel and "Rotazione globale" in the timeline                                                                                                                                                                                                               |
| Held arrow                     | In a number field it makes two Undo steps: the first repeat comes after 500 ms, a step closes after 400                                                                                                                                                                                                                                                |

## Decisions (approved on 2026-12-30)

1. **Two PRs, one plan.** PR 6 "Tastiera e lettori di schermo" is Part A (how things behave); PR 6b "Misure" is Part B (59 and 60: how large things are). Part B touches almost every component and is judged by eye; mixed with Part A neither can be reviewed well. (Other way: one PR, about twice PR 5. The tasks do not change.)
2. **The slider defect comes in, as the first task.** One line, and without it the most used tool stays shut to the keyboard. (Other way: a PR of its own, today, before this one.)
3. **The arrows move what is in use; Shift is ten times.** Keyframe, playhead, trim: ← → one frame, Home and End for playhead and trims. In the graph also ↑ ↓: one step of the parameter. Enter or Space chooses a keyframe, Delete deletes it. A held arrow is one Undo step. (Other way: 0.1 s instead of one frame: faster, but never exact.)
4. **Rings move from the handle and from the menu.** ↑ ↓ on the handle; "Sposta verso l'interno" and "Sposta verso l'esterno" in the menu, off at the ends. The menu also serves fingers. (Other way: only the menu.)
5. **Each point of a curve is a button over the drawing, and the chosen one shows X and Y.** Arrows move it by 1% of the frame, or to the next grid line with Aggancia on. X and Y are the curve's own units, as in its SVG file, so "Adatta al riquadro" does not change them. (Other way: percent of the frame: rounder, but the numbers change when the frame does.)
6. **One focus line everywhere: 2 px in Deep Ink, 2 px away; inside the edge where a box would cut it,** menus too. **What changes for you:** a text field shows it also when clicked with the mouse, because browsers treat fields so. Buttons do not. (Other way: fields keep a darker edge only.)
7. **After an action the focus goes to the nearest thing that is still there** (table in Task 7), and never to the page's body.
8. **A notice waits while the pointer or the focus is on it** (76, from PR 7). Today it goes away after 6 seconds, also from under the focus: that is defect 56 again. (Other way: leave it to PR 7.)
9. **With a finger, controls grow to 44 px; handles keep their drawing and get a larger area.** Tried on a phone, the panel gets longer: Tracciati +10%, Anelli +25%, Composizione +28%, Animazione +53%. Where areas meet, **the nearest handle wins**. With a mouse nothing grows, except the few things under 24 px. (Other way: invisible areas everywhere: same length, but between two buttons 4 px apart they overlap by 12 px and the wrong one answers.)
10. **12 px for all texts.** In the section bar each name takes the room it needs, instead of four equal parts; the names in the timeline get a 12rem column instead of 10 (10 on a phone, on two lines). (Other way: shorter names, such as "Layout" for Composizione: it changes a word of `CONTEXT.md`.)
11. **Three explanations become words on the page:** what "Stacca" does, why "Usa sfondo della palette" is off, that the arrival shape will be lost. The other `title`s only repeat a name cut short, or a value: they stay. (Other way: a "?" button beside each, one more thing to press everywhere.)
12. **You try VoiceOver, before merging PR 6.** I cannot hear it. You get a list of ten things to do and what should be heard, as with Illustrator. (Other way: merge, and write "never tried with a screen reader" in `CONCERNS.md`.)

**Approved apart:** the final review by one `opus` agent, once for each PR.

**Out of scope, on purpose:** the shape of the browser's sliders, the black block of the navigation, pills, icons (73), reduced motion (80): PR 7. Tooltips on the icons of a curve (22): PR 7; their names for screen readers come in here. Points can be moved, not added or removed (list D of the report). No roving Tab in the timeline: with many keyframes Tab has many stops.

## Global Constraints

- **Work in this folder,** Part A on `feat/tastiera-e-lettori` from `main`, Part B on `feat/misure` from `main` after Part A is merged. The user's server on port 5173 shows the changes live; do not stop it.
- **Saved data and exported files do not change,** nor their formats.
- **What the mouse does today stays the same,** in Part A to the pixel. The keyboard calls the same functions as the drag, never a copy of them.
- WCAG 2.2 AA is the floor. Focus: 2 px, 3:1. Targets: 24 × 24 px with a mouse, 44 × 44 with a finger. Text: 12 px.
- Texts in Italian and English, same keys, none unused (`messages-parity.spec.ts`). Terms from `CONTEXT.md`.
- Svelte code goes through `svelte-autofixer` until it has nothing to say. Read Impeccable's `craft-floor.md` before the first UI edit; use its `harden` in Part A and `adapt` in Part B.
- SvelteKit takes the focus away at the end of a change of section: an e2e that sets the focus after navigating tries again until the element has it.
- A defect found on the way: report it, the user decides. No `rm`. No agent without asking.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest or e2e. Server and client may run together. After `check` regenerate the paraglide files (`check.sh` does).
- One commit for each defect, in English, with the `Co-Authored-By` line. PR text in Italian. The user opens and merges the PR.

## Review Focus

1. **A keyframe moved past another one with the arrows:** the page puts its element in another place, which drops the focus; it must stay on the same keyframe. (Task 10)
2. **The first arrow on a base curve, in a ring's points editor:** the ring gets its copy; the focus stays on the same point, and one Undo takes back both. (Task 12)
3. **An arrow at the end of the road** (first ring, frame 0, edge of the frame): nothing moves, the focus stays, no Undo step is made. (Tasks 6, 10, 12)
4. **Undo from the keyboard that removes what has the focus,** such as the ring just duplicated, or a ring whose points editor is open. (Task 7)
5. **Two keyframes closer than a finger, and a keyframe on a trim handle** (every new track has one at 0 and one at the end): each can still be taken. (Task 17)

---

# Part A: Keyboard and screen readers (PR 6)

### Task 1: Sliders that follow the arrows (new), a held arrow is one step

**Files:**

- Modify: `src/lib/shadcn/ui/slider/slider.svelte:49`, `src/lib/state/history.svelte.ts`
- Test: `SliderField.svelte.spec.ts`, `history.svelte.spec.ts`; create `src/routes/(app)/keyboard.e2e.ts`

**Interfaces:** Produces `keyboard.e2e.ts` with `openBettona(page)` and `inUse(page): Promise<string>` (test id or name of the focused element, `'BODY'` for none), used by every task of Part A.

- [ ] **Step 0:** `git switch -c feat/tastiera-e-lettori`; copy `t.sh` and `check.sh` from `.superpowers/sdd/2026-12-30-colori-e-anelli/` to this plan's folder and change the path of the logs; commit this plan with its approval noted.
- [ ] **Step 1: Write the failing tests:**
  - `five arrows move a slider five steps`: Copie from 8, → five times → `onchange` last called with 13, and the thumb is still `document.activeElement`
  - `a held arrow is one step`: arrow `keydown`, a change, 500 ms, more changes with `repeat`, `keyup`, 400 ms → one step
  - the e2e `five quick presses of ↑ on Copie are one step` stays green: `keyup` does not close the step, it starts the 400 ms again
- [ ] **Step 2:** `bash .superpowers/sdd/2026-12-30-tastiera-lettori/t.sh "" "src/lib/components/SliderField.svelte.spec.ts src/lib/state/history.svelte.spec.ts"` → the first two FAIL (9; two steps).
- [ ] **Step 3: Implement:** key `(thumb.index)`. In the history an arrow key held down counts like a pressed pointer; the window's `blur` lets go of both.
- [ ] **Step 4:** PASS. **Step 5: Commit** in two: `fix: keep the focus on a slider moved with the arrows`; `fix: make a held arrow one step of Undo`.

### Task 2: The page says what it is (16, 57)

**Files:**

- Modify: `src/lib/state/locale.svelte.ts`, `src/routes/(app)/{+layout,editor/+page,animate/+page}.svelte`, `src/routes/paths/+page.svelte`, `SidebarCollapsible.svelte`, `PreviewCanvas.svelte`, `MarkPreview.svelte`, `CurveEditor.svelte`, `messages/{it,en}.json`
- Test: `locale.svelte.spec.ts`, `keyboard.e2e.ts`

**Interfaces:** Texts `editor_page_title` "Anelli — logo-bettona" / "Rings — logo-bettona", `animate_page_title` "Animazione — logo-bettona" / "Animation — logo-bettona", `preview_label` "Anteprima del marchio" / "Preview of the mark", `curve_drawing` "Disegno della curva" / "Drawing of the curve".

- [ ] **Step 1: Write the failing tests:** after choosing Italian and reloading, `html[lang]` is `it`, and `en` after going back to English. Going Tracciati → Anelli → Composizione → Animazione, the title is each time that of the section. Each section has one `h1` with its name; every title of the panel (Marchio, Anelli, Colori, …) is an `h2` that holds its button. No canvas in sight without `role="img"` and a name.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** The language is written when `locale.svelte.ts` loads, beside `switchLocale`. The `h1` is `sr-only`, in `main`: in the panel it would go away with it.
- [ ] **Step 4:** PASS. **Step 5: Commit** in two: `fix: declare the language of the page from the start`; `fix: give every section its title and headings`.

### Task 3: One line for the focus (54)

**Files:**

- Modify: `src/routes/layout.css`; `src/lib/shadcn/ui/{button/button,input/input,slider/slider,switch/switch}.svelte`; the items in `src/lib/shadcn/ui/dropdown-menu/*.svelte`; `SidebarCollapsible`, `ColorsSection`, `MorphCard`, `ArrivalPickerSheet`, `ApplyToRingSheet`, `RingEditor`
- Test: `src/routes/(app)/look.e2e.ts`

**Interfaces:** Produces the utility `focus-inside` (`outline-offset: -2px` while `:focus-visible`), for what lies against the edge of a box that cuts.

- [ ] **Step 1: Write the failing tests** in `look.e2e.ts`: `the focus is a 2 px line, wherever Tab goes`: in the four sections, with a card open, every stop has a solid 2 px outline in `--foreground`, whole inside every ancestor that cuts. `the item in use in a menu has the line too`. `texts on the grey row can be read`: in a ring's card under the pointer every text is at least 4.5:1.
- [ ] **Step 2:** `bash .superpowers/sdd/2026-12-29-schermi/e2e.sh "src/routes/(app)/look.e2e.ts"` → FAIL.
- [ ] **Step 3: Implement:** the line in `@layer base`, over the forms plugin with `html` as for its colours; the `outline-none` and `focus-visible:ring-*` of the library components go away; section titles, the buttons of Schema and menu items are `focus-inside`. The timeline's scroller gets 4 px of padding instead: its handles are too small for a line inside. While the row is grey, its Pencil texts are Deep Ink.
- [ ] **Step 4:** PASS, in `colors` and `screens` too. Look at the four sections and a menu with the focus on, at 1440 and 390 px. A title that takes the focus only from code (`tabindex="-1"`) stays without a line.
- [ ] **Step 5: Commit** in two: `fix: show the focus with one clear line`; `fix: darken the grey texts of a ring row under the pointer`.

### Task 4: Palettes are buttons with a name (31, 32, 33)

**Files:** Modify `FullPaletteEditor.svelte`, `MonochromePaletteEditor.svelte`, messages; test both specs, `colors.e2e.ts`.

**Interfaces:** Texts `colors_palette_name` "Tavolozza {n}, {count} colori" / "Palette {n}, {count} colours"; `colors_delete_palette_n` "Elimina tavolozza {n}" / "Delete palette {n}" in place of `colors_delete_palette`; `colors_field` "Colori della tavolozza" / "Colours of the palette".

- [ ] **Step 1: Write the failing tests,** for both schemes: Space chooses a palette, and so does Enter; the row's button is called "Tavolozza 2, 4 colori" with `aria-pressed`, holds no other button, and the bin beside it is "Elimina tavolozza 2"; the field is called "Colori della tavolozza"; the three colours are found by "Primaria", "Secondaria", "Sfondo". `palette-row-{i}` and `palette-delete-{i}` stay.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement:** the box is a plain `div`, in it a `button` with the swatches and, beside it, the bin; `stopPropagation` and `e.target === e.currentTarget` are no longer needed.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix: make palettes real buttons with a name`.

### Task 5: Names that tell things apart (58)

**Files:** Modify `TimelineTrack`, `TimelinePanel`, `RingEditor`, `RingCurveInfo`, `CustomCurveItem`, `src/routes/paths/+page.svelte`, `src/routes/(app)/editor/+page.svelte`, messages; test `TimelineTrack.svelte.spec.ts`, `RingEditor.svelte.spec.ts`, `keyboard.e2e.ts`; update the names in `TimelinePanel.svelte.spec.ts:613`, `timeline.e2e.ts:80,193`, `history.e2e.ts:192`.

**Interfaces:**

- One form for all, that of the Morph card: action · thing. "Aggiungi keyframe · Anello 1 · Miscela", "Inizio taglio · …", "Azioni anello · Anello 2", "Cambia · Anello 1", "Duplica per modificare · Curva 3", "Rinomina · Petali".
- Texts: `timeline_keyframe_at` "Keyframe a {time} · {label}" / "Keyframe at {time} · {label}", with time as in `kf-time`; `editor_ring_drag` becomes "Sposta: trascina o usa le frecce" / "Move: drag, or use the arrows"; `tracciati_rename` "Rinomina" / "Rename" for the pencil (`tracciati_curve_name` stays for the field).

- [ ] **Step 1: Write the failing tests:** e2e `no two controls have the same name`: in the four sections, with two cards open and three tracks, the names of buttons, links, sliders and fields inside the same named group are all different. A chosen keyframe has `aria-pressed="true"`. "Tracce" and "Grafico" have `aria-pressed`. The cards are in an element with `role="list"`, and an open card is a `group` called as its ring.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement.** **Step 4:** PASS.
- [ ] **Step 5: Commit** `fix: give repeated controls a name of their own`.

### Task 6: Rings move without the mouse (12)

**Files:**

- Create: `src/lib/actions/arrow-keys.ts`, `src/lib/actions/arrow-keys.spec.ts`
- Modify: `RingEditor.svelte`, `src/routes/(app)/editor/+page.svelte`, messages
- Test: `RingEditor.svelte.spec.ts`, `keyboard.e2e.ts`

**Interfaces, produced:**

- `arrowOf(e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>): { dx: -1 | 0 | 1; dy: -1 | 0 | 1; times: 1 | 10 } | null`: `dy` is 1 for ↑, `times` is 10 with Shift; null for other keys and with Alt, Ctrl or Cmd. Used by Tasks 9–12.
- `RingEditor` gets `onmove?: (to: number) => void` and `last: boolean`; the page calls `reorderRings`.
- Texts: `editor_ring_inwards` "Sposta verso l'interno" / "Move inwards"; `editor_ring_outwards` "Sposta verso l'esterno" / "Move outwards"; `editor_ring_moved` "{name}: ora è il numero {n} di {total}, dall'interno" / "{name}: now number {n} of {total}, from the inside".

- [ ] **Step 1: Write the failing tests:** `arrowOf` for each arrow, with Shift, with Cmd, and for `a`. E2e: ↓ on the handle of the first ring → it is second, the focus is on its handle, a `role="status"` says so with the name of its curve, one Undo puts it back; ↓ again → third. ↑ on the first ring → nothing moves, no Undo step (Review Focus 3). Menu of the second ring → "Sposta verso l'interno" → first, focus on its menu button; on the first ring that item is off, on the last the other one.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement:** moving takes the focus away: give it back after `tick()`. Each move is a step of its own (`history.commit()` before).
- [ ] **Step 4:** PASS; dragging with the mouse as before (`history.e2e.ts`). **Step 5: Commit** `feat: move rings from the keyboard and from their menu`.

### Task 7: The focus is never lost (56, 76)

**Files:** Modify `src/lib/components/return-focus.ts`, `CustomCurveItem`, `src/routes/paths/+page.svelte`, `RingEditor`, `RingCurveInfo`, `InheritableControl`, `InheritableColor`, `FullPaletteEditor`, `MonochromePaletteEditor`, `MarkSection`, `Toaster.svelte`, `src/lib/state/toasts.svelte.ts`; test create `return-focus.svelte.spec.ts`, `toasts` spec, `keyboard.e2e.ts`.

**Interfaces, produced:**

- `focusSoon(...places: (() => HTMLElement | null | undefined)[]): Promise<void>` in `return-focus.ts`: after `tick()`, the first place that exists, is in sight and is not `inert`; the last resort is the button of the panel in the header.
- `holdToasts(): void` and `releaseToasts(): void` in `toasts.svelte.ts`: no notice goes away between the two; after, each has its whole time again.

| After                                                | The focus goes to                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| ↺ of a value or a colour                             | the field of that value                                                   |
| Stacca                                               | the button before it: Modifica, or Cambia                                 |
| Rename, with Enter or Esc                            | the pencil                                                                |
| Delete a curve                                       | the next one, or the one before, or "Crea curva"                          |
| Duplicate a curve, "Duplica per modificare"          | the name of the copy in the list; on a phone the panel's button, as today |
| Delete a ring                                        | the title of the next one, or of the one before, or "Aggiungi anello"     |
| Duplicate a ring, "Eccezioni: n"                     | the title of the card that opened                                         |
| Delete a palette                                     | the palette in use                                                        |
| Annulla, or × of a notice                            | where it was before going into the notice, or the last resort             |
| Undo from the keyboard that removes what has it      | the last resort                                                           |
| Undo that removes a ring with its points editor open | the title of the first ring, or "Aggiungi anello"                         |

- [ ] **Step 1: Write the failing tests:** one e2e for each row of the table, from the keyboard, with `inUse` (Review Focus 4 is the last two). `a notice stays while the pointer or the focus is on it`: 6 seconds with fake timers → still there; let go → gone after 6 more.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement.** The menu gives the focus back to its own button when it closes: for "Duplica anello" and "Elimina anello" stop that (`onCloseAutoFocus`). For Undo, look in `UndoRedoControls` whether the focus fell on the body.
- [ ] **Step 4:** PASS. **Step 5: Commit** in two: `fix: move the focus to what is near when its place goes away`; `fix: keep a notice while it is in use`.

### Task 8: What is covered cannot be reached (36, Escape)

**Files:** Create `src/lib/actions/cover-others.ts`; modify `CurveEditorPanel.svelte`; test `CurveEditorPanel.svelte.spec.ts`, `keyboard.e2e.ts`.

**Interfaces:** `coverOthers: Attachment<HTMLElement>`: from the element up to `#app-panel`, the other children of each ancestor become `inert`; when it goes away, only those that it made so are free again.

- [ ] **Step 1: Write the failing tests:** with the editor open, in Anelli and in Animazione, Tab from its title goes through the editor and then out of the panel, never to one of the covered controls; closed, all can be reached again and the button that opened it has the focus. Escape with the panel hidden leaves the editor open; with the panel in sight it closes it.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement.** The button that opened the editor is covered until the editor is gone: call `onclose()` first, then give the focus back with `focusSoon`. Escape is ignored inside an `inert` ancestor.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix: leave out the controls under the points editor`.

### Task 9: A song from the keyboard (13)

**Files:** Modify `AudioFilePanel.svelte`, messages; test `AudioFilePanel.svelte.spec.ts`, `audio.e2e.ts`.

**Interfaces:** Text `animate_audio_position` "Posizione nella canzone" / "Position in the song".

- [ ] **Step 1: Write the failing tests:** the drop zone is a `button`, reached with Tab, and Enter opens the file chooser (`page.waitForEvent('filechooser')`); dropping a file on it still works; with the song loaded the focus is on "Sostituisci", after "Rimuovi" on the drop zone. The waveform is a `slider` called "Posizione nella canzone" whose value reads "0:12"; → goes on by 1 s, Shift+→ by 10 s, Home to the start.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement** with `arrowOf`, `audioSource.seek`, `focusSoon`. The two edges of the region have their fields already.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix: load and search a song from the keyboard`.

### Task 10: The timeline from the keyboard (14, 52)

**Files:** Modify `src/lib/animation/timeline-geometry.ts`, `TimelineTrack.svelte`, `TimelinePanel.svelte`; test `timeline-geometry.spec.ts`, `TimelineTrack.svelte.spec.ts`, `timeline.e2e.ts`.

**Interfaces, produced:** `moveByFrames(progress: number, frames: number, durationSec: number, fps: number): number`: the frame that many away; from between two frames, the first step goes to the next one in that direction; kept in 0..1.

- [ ] **Step 1: Write the failing tests:**
  - `moveByFrames(0.5, 1, 3, 30)` → 46/90; `(0.505, 1, 3, 30)` → 46/90; `(0.505, -1, 3, 30)` → 45/90; `(0, -10, 3, 30)` → 0
  - Enter and Space on a keyframe choose it, and Space does not start Play; → moves it by a frame and chooses it; Shift+→ by ten; Delete deletes the one in use, also if another was chosen, and the focus goes to the next one, or to its "+"
  - `a keyframe moved past another keeps the focus` (Review Focus 1); at 0, ← changes nothing and makes no Undo step
  - playhead: a `slider` whose value reads as the time field does ("0:01:15"); ← → a frame, Home, End; no Undo step
  - trims: reached with Tab, the same keys, value read as "1.5s"; the start never passes the end
- [ ] **Step 2:** run → FAIL. **Step 3: Implement** through `keyframes.moveKeyframe`, `setTrackInPoint`, `setTrackOutPoint`, `scrubTo`, each followed by `refreshPreview()` where the drag does it.
- [ ] **Step 4:** PASS. **Step 5: Commit** in two: `feat: choose, move and delete keyframes from the keyboard`; `feat: move playhead and trims from the keyboard`.

### Task 11: The graph from the keyboard (52)

**Files:** Modify `KeyframeGraphEditor.svelte`, messages; test `KeyframeGraphEditor.svelte.spec.ts`.

**Interfaces:** Texts `timeline_graph_point` "Keyframe a {time}, valore {value}" / "Keyframe at {time}, value {value}"; `timeline_graph_handle` "Maniglia del keyframe a {time}" / "Handle of the keyframe at {time}"; `timeline_graph_help` also says "o usa le frecce" / "or use the arrows".

- [ ] **Step 1: Write the failing tests:** points and handles are reached with Tab in order of time, each handle after its point; ← → a frame, ↑ ↓ one `param.step`, Shift ten times, within `min` and `max` and through `allowedValue`; Enter chooses; Delete as in Task 10; a handle moves by the same steps through `handleTowards`; the one in use has a line around it 2 px thick.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement.** Shapes of an SVG: `role="button"` and `tabindex="0"`, and the line is a shape drawn around them, because browsers do not agree on `outline` there.
- [ ] **Step 4:** PASS. **Step 5: Commit** `feat: shape the graph from the keyboard`.

### Task 12: The points of a curve from the keyboard (15)

**Files:**

- Create: `src/lib/geometry/curve-points.ts`, `curve-points.svelte.spec.ts`, `src/lib/components/CurvePointFields.svelte`
- Modify: `CurveEditor.svelte`, messages
- Test: `CurveEditor.svelte.spec.ts`, `CurveEditorPanel.svelte.spec.ts`, `curves.e2e.ts`

**Interfaces, produced:**

- `type PointRef = { segment: number; part: 'anchor' | 'in' | 'out' }`
- `curvePoints(path: paper.Path): (PointRef & Pt)[]`: along the curve, for each segment the point, then its handles that are not zero
- `movePoint(path: paper.Path, ref: PointRef, to: Pt, smooth: boolean): void`: in the curve's plane; a point takes its handles along; on a smooth point the opposite handle turns and keeps its length. The three drags of `CurveEditor` call it instead of their own code.
- `CurvePointFields`: `{ name: string; x: number; y: number; onchange: (to: Pt) => void }`
- Texts: `curve_point` "Punto {n}" / "Point {n}"; `curve_handle_in` "Maniglia in entrata del punto {n}" / "Incoming handle of point {n}"; `curve_handle_out` "Maniglia in uscita del punto {n}" / "Outgoing handle of point {n}"; `curve_point_none` "Scegli un punto per leggerne X e Y" / "Choose a point to read its X and Y".

- [ ] **Step 1: Write the failing tests:**
  - `curvePoints` and `movePoint` on a three-point curve, on a closed one, on a smooth point
  - in the editor Tab goes through "Punto 1", "Maniglia in uscita del punto 1", … ; → moves by 1% of the frame's side, Shift+→ by 10%; with Aggancia on, to the next grid line; never out of the frame (Review Focus 3)
  - the chosen point, with a press or with the focus, shows X and Y with one decimal; typing X and Enter moves it; a press alone still writes nothing
  - `the first arrow on a base curve keeps the point in use` (Review Focus 2), and one Undo gives the ring the base curve again
  - a read-only editor has neither buttons nor fields
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** First move the code of the drags to `movePoint`, with the old specs green. Then the buttons: over the canvas in percent of its side, 24 px, `pointer-events: none`, keyed by segment and part so that a redraw keeps the one in use. The fields have their room also when nothing is chosen: nothing below moves.
- [ ] **Step 4:** PASS. Look at Tracciati and at the ring's editor, at 1440 and 390 px.
- [ ] **Step 5: Commit** in two: `refactor: move the points of a curve in one place`; `feat: move the points of a curve with the arrows or by typing`.

### Task 13: Documents, gate and delivery of PR 6

- [ ] Report: 12–16, 31–33, 36, 52, 54, 56–58, 76 in the "Corretti" line, and the slider defect as found later. `DESIGN.md`: the row of 54 out of "Open Drift"; in "Focus" the line inside the edge; in "Notice" that it waits. Then prettier and `node .superpowers/sdd/2026-12-30-design-md/sidecar.mjs`. `CONCERNS.md`: from "Accessibility" take away the focus after Undo; add "a screen reader: tried only with …" as it stands. `TESTING.md`: `keyboard.e2e.ts` among the tests that guard a rule. Commit `docs: record the keyboard and screen reader fixes of PR 6`.
- [ ] Run the scripts of this plan's folder again (`keys.mjs`, `focusmark.mjs`, `scan.mjs`): no `BODY`, one kind of line, no repeated or missing name.
- [ ] `check.sh` → 0 errors; then server + client (`t.sh all all`); then the full e2e (`bunx playwright test --workers=8 --reporter=line`). Before: 537 server, 1251 client, 209 e2e. Expected: all green, none fewer.
- [ ] Final review by one `opus` agent, approved by the user; one pass of fixes, each with a test that failed first.
- [ ] Push. Give the compare link, the PR text in Italian, the decisions taken alone with their cost, the defects put off, and **the list for VoiceOver** (decision 12): ten actions, and what should be heard at each.

---

# Part B: Sizes (PR 6b)

### Task 14: Nothing under 12 px (60)

**Files:** Modify the 28 components that `git grep -lE "text-\[1[01]px\]" -- src/lib/components` lists, `TimelinePanel`, `docs/adr/0004-no-timeline-coordinate-system-module.md` (one line: the gutter); test `look.e2e.ts`, `screens.e2e.ts`.

- [ ] **Step 0:** `main` with PR 6 in it, `git switch -c feat/misure`.
- [ ] **Step 1: Write the failing test** `no text is under 12 px`: in the four sections, cards and "Avanzate" open, a menu and the three side panels, at 1440, 800, 390 and 320 px. In `screens.e2e.ts` the names of the sections, whole and apart from each other, at 320 px.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement:** `text-xs` everywhere. Section bar: tabs as wide as their name (`flex-auto`), and the black block goes inside the tab in use, with its `view-transition-name`: its place is no longer computed. Gutter of the timeline `w-48 phone:w-40` in the four places that share it (`TimelinePanel` twice, `TimelineTrack`, `KeyframeGraphEditor`); on a phone the parameter's name may take two lines.
- [ ] **Step 4:** PASS. Look at everything at the four widths. **Step 5: Commit** `style: write nothing under 12 px`.

### Task 15: Explanations in words (60)

**Files:** Modify `RingCurveInfo.svelte`, `BackgroundSection.svelte`, `ApplyToRingSheet.svelte`; test their specs.

- [ ] **Step 1: Write the failing tests:** each text is on the page and describes its control (`aria-describedby`): `curve_detach_hint` under the buttons, only where "Stacca" can be pressed; `composition_background_no_palette` under the button, only while it is off; `apply_morph_warning_hint` once under the list, only when a ring in it would lose its arrival shape.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement;** the three `title`s go. **Step 4:** PASS, at 320 px too. **Step 5: Commit** `fix: write on the page what was only in a tooltip`.

### Task 16: Controls large enough (59, "Eccezioni" of PR 5)

**Files:** Modify `layout.css`, `button.svelte`, `input.svelte`, `dropdown-menu/*.svelte`, `PanelDisclosure`, `SidebarCollapsible`, `RingEditor`, `AnimatableSlider`, `AppHeader`, `CanvasSection`, `CurveEditor`, `TimelinePanel`, the palettes, `src/routes/paths/+page.svelte`; test `look.e2e.ts`.

**Interfaces:** Produces the variant `touch:` in `layout.css`: `@media (pointer: coarse)`.

- [ ] **Step 1: Write the failing tests:** `a mouse finds 24 px` at 1440 × 900 and `a finger finds 44 px` at 390 × 844 with `isMobile` and `hasTouch`, in the four sections: from the centre of each control, 11 px (or 21) up, down, left and right, `document.elementFromPoint` gives the control, what is in it, or its label. Handles of timeline, graph and curve are left out: Task 17.
- [ ] **Step 2:** run → FAIL in every section. Fewer than in the table above, which counts the drawing alone and the handles too.
- [ ] **Step 3: Implement.** Mouse: `min-h-6` for "Avanzate", "Proporzioni libere", "About", ring titles, handles, bins, stopwatches, the browser's sliders. Finger: buttons, fields, lists, tabs and rows `touch:min-h-11`, icons alone also `touch:min-w-11`; the thumb of a slider has an area of 44 px; the header has less padding, to stay on one line at 320 px.
- [ ] **Step 4:** PASS; `screens.e2e.ts` green: if a number in it changes because the panel is longer, say so in the commit. Compare the length of the panel with decision 9. **Step 5: Commit** `fix: make controls large enough for a mouse and for a finger`.

### Task 17: The nearest handle wins (59)

**Files:**

- Create: `src/lib/animation/reach.ts`, `reach.spec.ts`
- Modify: `TimelineTrack.svelte`, `TimelinePanel.svelte`, `KeyframeGraphEditor.svelte`, `CurveEditor.svelte`
- Test: their specs, `timeline.e2e.ts`, `curves.e2e.ts`

**Interfaces, produced:**

- `reaches(places: number[], width: number, reach: number): { before: number; after: number }[]`: along a line, how many pixels each handle answers on each side: `reach`, or half the way to its neighbour if that is less. `places` are shares of `width`, in order.
- `nearest<T extends Pt>(points: readonly T[], at: Pt, reach: number): T | null`: in a plane; between two at the same distance, the last one.
- `REACH = { mouse: 12, touch: 22 }`; the pointer's own `pointerType` decides, not the size of the screen.

- [ ] **Step 1: Write the failing tests:**
  - `reaches([0, 0.1, 1], 200, 22)` → after 10 and before 10 between the first two, 22 elsewhere; `nearest` with none in reach, with two, with two in the same place
  - e2e with touch (Review Focus 5): two keyframes 20 px apart, a tap 8 px from each on its far side chooses that one; a keyframe at 0 and its trim: the trim is taken from the outside of the row, the keyframe from its middle; a point and its handle 15 px apart in the curve editor
  - a press on empty ground still chooses nothing; what is taken off its centre does not jump
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** Track: the area of a keyframe is a transparent `::before` as wide as its reach; the trims lie 12 px outside the row, so the space around the lane goes from 8 and 12 px to 24 in the four places that share it (ADR 0004); rows are 44 px high with a finger. Graph and curve: one press on the whole drawing, and `nearest` says what it takes; a handle left on its own point still wins.
- [ ] **Step 4:** PASS, old specs of drags too. Look at the timeline at 1440 and 390 px. **Step 5: Commit** `fix: let the nearest handle answer, from further away`.

### Task 18: Documents, gate and delivery of PR 6b

- [ ] Report: 59 and 60 in the "Corretti" line. `DESIGN.md`: the rows of 59 and 60 out of "Open Drift", the names column in "Timeline", 44 px in "Buttons" and "Fields"; prettier and `sidecar.mjs`. `CONCERNS.md`: the row "Accessibility" as it stands then. Commit `docs: record the sizes of PR 6b`.
- [ ] Impeccable's `adapt` on the four sections at 1440 × 900, 820 × 1180 and 390 × 844: only what this PR touched.
- [ ] The gate of Task 13, final review by one `opus` agent, approved by the user, push, link and text in Italian. To say in the PR: never tried on a real phone.
