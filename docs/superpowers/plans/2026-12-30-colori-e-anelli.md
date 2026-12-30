# Colours and Rings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking. **Approved by the user on 2026-12-30** with the ten recommended decisions and the final review by one `opus` agent.

**Goal:** In Anelli and Tracciati every action shows what it did and to which ring; and the controls take the look decided in `DESIGN.md`: 4 px corners, black, four signal colours.

**Architecture:** The look changes in the tokens of `layout.css`, plus the four library components the app uses, so no screen is restyled by hand. What belongs to a ring (its open card) is keyed by the ring's id, no longer by its position. The rest are small changes where each value is already read or set.

**Tech Stack:** Svelte 5, Tailwind 4, paper.js, paraglide, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/reports/2026-12-29-critica-ui-ux.md`, defects 9, 10, 11, 25–30 (PR 5 of that list), and the PR 5 rows of "Open Drift" in `DESIGN.md`; plus 55 and 75, proposed here (decision 7).

**Found before writing this plan** (`main` = `8efa061`; scripts and the before/after page in `.superpowers/sdd/2026-12-30-colori-e-anelli/`; no code was changed; measured in Chromium only):

| What                  | Found                                                                                                                                                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9                     | Reproduced with the Bettona mark: "Curva 2" is used by the white inner ring, and the preview shows a hole. **Anelli does the same** when a white ring is selected: same function, `highlightRings`                         |
| 10                    | "Curva 1" says "usata da: Anello 1", but it is its arrival shape: the ring drawn in evidence has another shape                                                                                                             |
| 11                    | Spaces, semicolons, missing `#`, a word, an empty field: each one gives `#000000, #ffffff`. "#ff0000, blu, #00ff00" loses "blu" without saying it                                                                          |
| 25                    | Two presses of ↑: the field says 10, the mark stays at 8. An arrow sends an `input` event without `inputType`, typing sends one with it: they can be told apart. The song and duration fields already apply arrows at once |
| 27                    | Card of Anello 2 open, ring moved to fourth place: the selection follows it, the open card is the one now in second place                                                                                                  |
| 28                    | Five rings, nothing open, nothing selected, no notice                                                                                                                                                                      |
| 29                    | Anello 1 deleted: "Anello 1" is now the ring that was Anello 2                                                                                                                                                             |
| 30                    | Four palettes become three, all the rings change colour, no notice                                                                                                                                                         |
| Corners               | `rounded-none` is written in four library components in use (button, input, slider, dropdown menu); everything else follows `--radius`, 0.625rem today                                                                     |
| Blue                  | It comes from `@tailwindcss/forms` (checkboxes, radios, focus of the lists) and from the browser (sliders of Animazione)                                                                                                   |
| Darker signals        | On white and on the timeline rows: blue `#0084d1` 4.02 and 3.89, amber `#e17100` 3.20 and 3.09, green `#00a63e` 3.22 and 3.11. An edge at oklch(0.64 0 0) is 3.36 on white, 3.08 on Pressed Paper                          |
| **Not in the report** | With the section "Anelli" closed, a click on a ring in the mark opens its card where nobody sees it. Decision 4 needs the same cure                                                                                        |

## Decisions (approved on 2026-12-30)

1. **The ring in evidence gets a 2 px outline in Selection Blue; the others fade as today.** Both in Tracciati and in Anelli, for hover too. (Other way: only in Tracciati, and a white ring selected in Anelli still disappears.)
2. **Tracciati says and shows the arrival.** Header: "usata da: Anello 2 · forma di arrivo di: Anello 1". In the preview the rings that arrive at the curve are drawn with it, and a line says so: "Con la forma di arrivo: Anello 1". (Other way: only the words.)
3. **A palette is all or nothing.** Commas, semicolons, spaces and new lines separate; `264653` counts as `#264653`. If one word is not a colour nothing changes: the text stays in the field and a red line says which word it is. An empty field goes back to the saved colours. (Other way: keep the good colours and name the discarded ones.)
4. **"Eccezioni: 1" beside Copie, Spaziatura and Altezza of the Marchio,** only when there are any. A click opens the cards of those rings and selects the first. Not "1 anello fa eccezione", as the report says: too long beside the field on a narrow panel. A click on a ring in the mark opens the closed section too. (Other way: the full sentence on a line of its own, four lines more.)
5. **The curve's name beside a ring without a name: "Anello 2 Curva 4",** in the rows of Anelli; the notice says "Anello 1 · Curva 2 eliminato". The number stays the position, which says where the ring is in the mark. (Other way: a fixed number, so Anello 5 can stand between 1 and 2, and the saved data of the mark change.)
6. **Which cards are open is saved by ring, no longer by position.** Only this small record changes (`composition-ui`, version 2), not the mark. **What changes for you:** the first time, all the cards are closed. (Other way: move the marks at every reorder; Undo would still open the wrong card.)
7. **Defects 55 and 75 come in from PR 6 and 7:** edges of buttons, fields, lists, sliders and swatches dark enough to be seen (3:1), and blue, amber and green in a darker shade. The tokens are written in this PR anyway: otherwise the look changes twice, and the black checkboxes start with an edge that can hardly be seen. (Other way: A on the before/after page, edges as today until PR 6.)
8. **The four library components are edited** (`button`, `input`, `slider`, `dropdown-menu`). shadcn copies them into the project for this, and `slider` was already changed. Installing them again would bring the square corners back: `CONCERNS.md` says so. (Other way: overrides in `layout.css`, which fight with the components.)
9. **The sliders of Animazione become black but keep the browser's shape.** Drawing them like those of Anelli goes with PR 7, which redraws those cards. (Other way: now, with the tests of four cards and three e2e files to change.)
10. **The Tela gets its square corners now,** because the one radius would give it 4 px. Its frame in Anelli still waits for PR 7.

**Out of scope, on purpose:** the reset icon (73), the navigation's black block, 600 headings and 10–11 px texts (60): PR 6 and 7; focus as an outline (54), except its colour where it was blue; 999 copies (74); the notice for a curve given to an existing ring (19).

## Global Constraints

- **Work in this folder,** on a new branch `feat/colori-e-anelli` from `main`. The user's server on port 5173 shows the changes live; do not stop it.
- **The mark's saved data do not change,** nor their format. `composition-ui` goes to version 2 (decision 6), nothing else.
- **No colour of the interface written outside `layout.css` and `canvas-colors.ts`.** Radius: only the token.
- The highlight never reaches an exported file.
- Texts in Italian and English, same keys, none unused (`messages-parity.spec.ts`). Terms from `CONTEXT.md` (Exception, Arrival curve).
- Svelte code goes through `svelte-autofixer` until it has nothing to say. Read Impeccable's `craft-floor.md` before the first UI edit.
- A defect found on the way: report it, the user decides. No `rm`. No agent without asking.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest or e2e. Server and client may run together. After `bun run check` regenerate the paraglide files with the app's strategy (`TESTING.md`), or 5173 goes to English.
- One commit for each defect, in English, with the `Co-Authored-By` line. PR text in Italian. The user opens and merges the PR.

## Review Focus

1. **An arrow past a limit:** ↓ at 1 copy asks for 0 and the mark keeps 1; the field must say 1, not 0. (Task 6)
2. **Another palette chosen while the field holds a wrong text:** text and message go away; they are never applied to, or shown for, the other palette. (Task 5)
3. **Undo of a reorder, or of a deletion:** the open card is still that of the same ring, and a ring that comes back is as it was left. (Task 7)
4. **A curve that is the starting shape of one ring and the arrival of another, or both of the same one:** the header says each use, the first ring is drawn as it is, the second with the arrival. (Task 4)
5. **A ring in evidence when an image is exported:** PNG and SVG have no outline and nothing faded. (Task 3)

---

### Task 1: One look for the controls (Four Pixel, Ink, 55 edges, 75)

**Files:**

- Modify: `src/routes/layout.css`, `src/lib/shadcn/ui/{button/button,input/input,slider/slider}.svelte`, `src/lib/shadcn/ui/dropdown-menu/*.svelte`, `src/lib/components/{Toaster,PreviewCanvas,RingEditor,FullPaletteEditor,MonochromePaletteEditor}.svelte`
- Test: create `src/routes/(app)/look.e2e.ts`

**Interfaces:** Produces the tokens `--radius: 0.25rem` (every `--radius-*` equals it) and `--input: oklch(0.64 0 0)`, the edge of a control; `--border` stays the Hairline.

- [ ] **Step 0:** `git switch -c feat/colori-e-anelli`, commit this plan with its approval noted.
- [ ] **Step 1: Write the failing tests** in `look.e2e.ts`, Bettona mark loaded, on computed styles:
  - `every control has 4 px corners` in the four sections: `[data-slot=button], [data-slot=input], [data-slot=slider-thumb], select, [type=checkbox]` → `4px`; same for an open ring menu and for a notice; the Tela → `0px`
  - `no control is blue`: a checked checkbox and radio have background `oklch(0.205 0 0)`; `accent-color` of a range is the same; the focus ring of a `select` has no hue
  - `the edge of a control can be seen`: border of outline button, field, list, unchecked checkbox, slider thumb and track, swatch of a white ring → at least 3:1 on the ground behind it
- [ ] **Step 2:** `bash .superpowers/sdd/2026-12-29-schermi/e2e.sh "src/routes/(app)/look.e2e.ts"` → all three FAIL (0 px, blue, 1.26:1).
- [ ] **Step 3: Tokens and base rules** in `layout.css`: the two tokens; `accent-color: var(--primary)` on `:root`; in `@layer base`, checkbox and radio `color: var(--primary)`, checkbox `border-radius: var(--radius)`, checkbox, radio and `select` `border-color: var(--input)`, their focus `--tw-ring-color` and `border-color` `var(--foreground)`.
- [ ] **Step 4: Components:** `rounded-none` → `rounded` in the four library components; button `outline` `border-border` → `border-input`; slider thumb `border-ring` → `border-foreground`, empty track a 2 px line in `bg-input` with the filled part 4 px high, in the same 4 px of room. `Toaster` gets `rounded`; the swatches `border-input`; `PreviewCanvas` loses `rounded-lg`.
- [ ] **Step 5:** the same command → PASS. Look at the four sections at 1440×900, 820×1180 and 390×844, and at the menus and side panels: nothing cut, no edge drawn twice, the mark still the darkest thing.
- [ ] **Step 6: Commit** in two: `style: give every control 4 px corners and black, not blue` and `fix: draw the edges of controls dark enough to be seen` (55, 75).

### Task 2: Four signal colours, in one place (Four Signals, 55 signals)

**Files:**

- Create: `src/lib/color/canvas-colors.ts`, `src/lib/color/canvas-colors.svelte.spec.ts`
- Modify: `src/routes/layout.css`, `CurveEditor.svelte`, `AudioFilePanel.svelte`, `AudioSourceSection.svelte`, `KeyframeGraphEditor.svelte`, `TimelineTrack.svelte`, `src/lib/geometry/mark-highlight.ts`; specs of `TimelineTrack` and `TimelinePanel` (they name `ring-sky-400`)

**Interfaces:**

- Tokens: `--signal-selection: oklch(0.588 0.158 241.966)`, `--signal-trim: oklch(0.666 0.179 58.318)`, `--signal-level: oklch(0.627 0.194 149.214)`, as Tailwind colours `signal-selection`, `signal-trim`, `signal-level`.
- Produces: `CANVAS_COLORS = { ink: '#0a0a0a', pencil: '#737373', line: '#a1a1a1', grid: '#d4d4d4', selection: '#0084d1' } as const`, for drawings that cannot read CSS (paper.js, canvas).

- [ ] **Step 1: Write the failing test** `the colours of the canvases are those of the page`: with `layout.css` loaded, each value painted on one pixel equals its token (`--foreground`, `--muted-foreground`, `--signal-selection`) within 1 per channel. And in the `TimelineTrack` and `TimelinePanel` specs `ring-sky-400` → `ring-signal-selection`.
- [ ] **Step 2:** run the three specs → FAIL.
- [ ] **Step 3: Implement.** Curve editor: handles `ink` (small and full, while points stay larger and white), their lines and the frame `line`, grid `grid`. Song: stretch and its edges `selection` (15 % and full), wave `line`, playhead `ink`. Timeline: `sky-400` → `signal-selection`, `amber-400/70` → `signal-trim`, the time label in `text-foreground` (4.92:1; white would be 4.02). Level bar `signal-level`. Candidate ring `pencil`.
- [ ] **Step 4:** the specs PASS; `git grep -nE "(sky|amber|green|indigo|rose)-[0-9]{3}|#3b82f6|#f43f5e|99,102,241" -- src` finds nothing. Look at the curve editor, a loaded song and a selected keyframe.
- [ ] **Step 5: Commit** `style: keep colour for the four signals, dark enough to be seen`.

### Task 3: The ring in evidence has an outline (9)

**Files:** Modify `src/lib/geometry/mark-highlight.ts`; test `mark-highlight.svelte.spec.ts`, `preview-presenter.export.svelte.spec.ts`.

**Interfaces:** Consumes `CANVAS_COLORS.selection`. `highlightRings` and `highlightRing` keep their signatures.

- [ ] **Step 1: Write the failing tests:** `the rings in evidence have an outline, the others fade`: the highlighted item has `strokeColor` `#0084d1`, `strokeWidth` 2 and `opacity` 1; the others opacity 0.25 and no stroke. `a white ring in evidence can be told from a white page`: drawn on white, some pixels on its edge have a hue. `a selected ring leaves no trace in the files` (Review Focus 5): with a ring selected, SVG and PNG equal those made without a selection.
- [ ] **Step 2:** run both specs → the first two FAIL; the third PASSES today and must stay so.
- [ ] **Step 3: Implement:** stroke as for the candidate, in view pixels (`strokeScaling = false`).
- [ ] **Step 4:** PASS. Look at Tracciati and Anelli with a white ring and a black one, and on a phone.
- [ ] **Step 5: Commit** `fix: outline the ring in evidence, so a white one does not disappear`.

### Task 4: Starting shape or arrival shape (10)

**Files:** Modify `src/lib/state/curve-links.ts`, `src/lib/state/mark-scene.ts`, `src/routes/paths/+page.svelte`, `messages/{it,en}.json`; test `curve-links` spec, `mark-scene.svelte.spec.ts`, `routes/paths/page.svelte.spec.ts`.

**Interfaces:**

- Produces: `ringsByUse(curveId: string): { shape: number[]; arrival: number[] }`, in ring order; `ringsUsingCurve` stays.
- Texts: `tracciati_arrival_of` "forma di arrivo di: {rings}" / "arrival shape of: {rings}"; `tracciati_arrival_shown` "Con la forma di arrivo: {rings}" / "With the arrival shape: {rings}".

- [ ] **Step 1: Write the failing tests:**
  - `ringsByUse`: start of ring 0 and arrival of ring 1 → `{ shape: [0], arrival: [1] }`; both of ring 0 → `{ shape: [0], arrival: [0] }`; unused → two empty lists
  - `markScene`: a ring that only arrives at the curve has `morphT` 1; one that starts from it, or does both, keeps its own; both are highlighted (Review Focus 4)
  - page: header "Curva 1 · curva di base · forma di arrivo di: Anello 1", with both uses "… · usata da: Anello 2 · forma di arrivo di: Anello 1"; the line `tracciati-arrival-shown` is there only when a ring is drawn at its arrival
- [ ] **Step 2:** run → FAIL. **Step 3: Implement.** **Step 4:** PASS; at 390×844 the header wraps and nothing is cut.
- [ ] **Step 5: Commit** `fix: say when a curve is an arrival shape, and show it in the mark`.

### Task 5: Palettes that do not lose colours (11, 30)

**Files:** Modify `src/lib/color/apply.ts`, `FullPaletteEditor.svelte`, `MonochromePaletteEditor.svelte`, messages; test `apply.spec.ts`, `FullPaletteEditor.svelte.spec.ts`, `colors.e2e.ts`.

**Interfaces:**

- `parseHexColors(input: string): { colors: string[]; wrong: string | null }`: `wrong` is the first word that is not a colour, and then `colors` is empty. A `#` also begins a new word, because pasting into a one-line field can join two lines.
- Texts: `colors_invalid` "«{word}» non è un colore. Esempio: #264653, #2a9d8f" / "“{word}” is not a colour. Example: …"; `toast_palette_deleted` "Tavolozza eliminata" / "Palette deleted".

- [ ] **Step 1: Write the failing tests:**
  - `parseHexColors`: `'#264653 #2a9d8f\n#e9c46a'`, `'#264653;#2a9d8f'`, `'264653, 2a9d8f'`, `'#264653#2a9d8f'` → the colours, with `#`; `'#fff'` stays short, `'fff'` is wrong; `'#ff0000, blu, #00ff00'` → `wrong: 'blu'`; `'  '` → no colours, nothing wrong
  - editor: a wrong text on Enter leaves the palette and the rings as they are, keeps the text, shows `palette-colors-error`, and the field has `aria-invalid` and is described by it; Escape and an empty field go back to the saved colours; a corrected text applies and the message goes; `another palette chosen with a wrong text in the field shows its own colours` (Review Focus 2)
  - e2e, in both schemes: delete the palette in use → notice with "Annulla" → Undo gives back the palette, the chosen one and the colour of every ring
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.** The draft belongs to the palette it was typed for. Deleting goes through `deleteWithUndo`.
- [ ] **Step 4:** PASS. **Step 5: Commit** in two: `fix: read palettes separated by spaces, and keep the old one when a colour is wrong`; `fix: offer Undo when a palette is deleted`.

### Task 6: Arrows change the mark at once (25)

**Files:** Modify `SliderField.svelte`; test `SliderField.svelte.spec.ts`, `history.e2e.ts`.

**Interfaces:** `SliderField` keeps its props. An `input` event that is not typing (`inputType` missing, or not beginning with `insert` or `delete`) is reported at once; the `change` event commits too, for browsers that send the arrows differently.

- [ ] **Step 1: Write the failing tests:** `an arrow reports at each press`: from 5, ↑ ↑ → `onchange` with 6, then 7, without leaving the field, and nothing more on leaving. `an arrow past the limit shows the value that was kept` (Review Focus 1): the owner keeps 1 when asked for 0 → the field says 1. `typing still waits for Enter` (the existing ones stay green). E2e: five quick presses of ↑ on Copie are one step of Undo.
- [ ] **Step 2:** run → the new ones FAIL. **Step 3: Implement.** **Step 4:** PASS.
- [ ] **Step 5: Commit** `fix: apply the arrows of a number field at once`.

### Task 7: Cards follow their ring, and a copy shows itself (27, 28)

**Files:** Modify `src/lib/state/{composition,stored-shapes,selection.svelte}.ts`, `RingEditor.svelte`, `preview-presenter.svelte.ts`, `routes/paths/+page.svelte`; test `stored-shapes.spec.ts`, `selection.svelte.spec.ts`, `composition.duplicate-ring.spec.ts`, `RingEditor.svelte.spec.ts`, `routes/(app)/editor/page.svelte.spec.ts` and the specs that call the two functions by position; e2e `history.e2e.ts`.

**Interfaces, produced:**

- `CompositionUiState = { expandedRings: Record<string, boolean> }`; store version 2, `migrations: { 1: () => ({ expandedRings: {} }) }`.
- `setRingExpanded(ringId: string, expanded: boolean): void` keeps only open cards of rings that exist; `isRingExpanded(ringId: string): boolean`.
- `duplicateRing(index: number): string | null`: the id of the copy.
- `openRings(ids: string[]): void` in `selection.svelte.ts`: opens their cards and selects the first. `openRingFromCanvas(id)` uses it.

- [ ] **Step 1: Write the failing tests:** open the second ring, `reorderRings(1, 3)` → `isRingExpanded` is true for it alone; after Undo of the reorder too, and after deleting another ring and undoing (Review Focus 3). A version 1 save loads with every card closed, and the mark untouched. `duplicateRing(0)` returns the id of the ring in second place, and null for a ring that is not there. "Duplica anello" in the menu → the copy is selected, open and in view, the original as it was.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement.** **Step 4:** PASS.
- [ ] **Step 5: Commit** in two: `fix: keep a card open with its ring, not with its position`; `fix: open and select the copy of a duplicated ring`.

### Task 8: The Marchio says who makes an exception (26)

**Files:** Modify `src/lib/state/ring-exceptions.ts`, `MarkSection.svelte`, `SidebarCollapsible.svelte`, `routes/(app)/editor/+page.svelte`, messages; test `ring-exceptions.spec.ts`, `MarkSection.svelte.spec.ts`, `mark.e2e.ts`.

**Interfaces:**

- Consumes `openRings(ids)`.
- Produces: `type MarkValue = 'copies' | 'spacing' | 'height'`; `ringsWithException(rings: readonly RingBase[], value: MarkValue): number[]` (the innermost ring never counts for spacing). `SidebarCollapsible` gets `open = $bindable(true)`; `MarkSection` gets `onexceptions: (ids: string[]) => void`.
- Texts: the button says `editor_ring_exceptions` ("Eccezioni: {count}"), and its title `mark_exceptions_of` "Fanno eccezione: {rings}" / "Exceptions: {rings}".

- [ ] **Step 1: Write the failing tests:** `ringsWithException` for each value, and for spacing on ring 0 → `[]`. Component: no exception → no button; the Bettona mark → `mark-exceptions-height` "Eccezioni: 1" with title "Fanno eccezione: Anello 1", none for the others. E2e: with "Anelli" closed, a click on it opens the section and the card of Anello 1, selected; with "Anelli" closed, a click on a ring in the mark does the same.
- [ ] **Step 2:** run → FAIL. **Step 3: Implement** with the `adornment` of `SliderField`. **Step 4:** PASS; at 320 px of panel, in both languages, label, button and field stay on one line.
- [ ] **Step 5: Commit** in two: `feat: say which rings make an exception to the mark's values`; `fix: open the Rings section when a ring is clicked in the mark`.

### Task 9: A name that tells rings apart (29)

**Files:** Modify `src/lib/state/ring-label.ts`, `RingEditor.svelte`; test `ring-label` spec, `RingEditor.svelte.spec.ts`, and the e2e that look for `{ name: 'Anello 1', exact: true }` in the rows (`colors`, `mark` ×2, `names`, `ring-shape`).

**Interfaces:** Produces `ringLabelWithCurve(ring: Pick<Ring, 'name'>, index: number, curve: string | null): string`: "Anello 2 · Curva 4"; only the name for a ring that has one; only the label without a curve.

- [ ] **Step 1: Write the failing tests:** the three cases above; the row shows "Anello 2" and, apart, "Curva 4", and only "Petali" for a named ring; after deleting Anello 1 the notice says "Anello 1 · Curva 2 eliminato" and the first row "Anello 1" "Curva 4".
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement:** the curve in Pencil, in Deep Ink while the row is grey; it is the part that gets cut when there is no room.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix: show the curve beside a ring without a name`.

### Task 10: Documents

- [ ] Report: 9, 10, 11, 25–30, 55, 75 in the "Corretti" line. `CONCERNS.md`: remove "Open cards follow the position"; add the edited library components (decision 8) and "arrows of number fields never tried in Safari and Firefox".
- [ ] `DESIGN.md`: the new signal values, `input` as the edge of controls, and the rows of Open Drift that are fixed taken away; new row for the native shape of Animazione's sliders (PR 7). Then prettier, `node .superpowers/sdd/2026-12-30-design-md/sidecar.mjs`, prettier check on the JSON.
- [ ] Commit `docs: record the look and the ring fixes of PR 5`.

### Task 11: Gate and delivery

- [ ] Impeccable's `polish` on Anelli, Tracciati, Composizione, Animazione, at the three sizes: only what this PR touched.
- [ ] `.superpowers/sdd/2026-12-30-export-fedele/check.sh` → 0 errors, paraglide files regenerated; then server + client (`t.sh all all`, same folder); then the full e2e (`bunx playwright test --workers=8`). Before: 527 server, 1218 client, 196 e2e. Expected: all green, none fewer.
- [ ] Final review of the whole branch by one `opus` agent, approved by the user; one pass of fixes, each with a test that failed first.
- [ ] Push. Give the compare link and the PR text in Italian, the decisions taken alone with their cost, the minor defects put off. The user opens and merges the PR.
