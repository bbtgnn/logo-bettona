# A3 · Forma di arrivo dalla libreria Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the Morph card, an arrival shape is chosen among the curves that fit, or created from the starting shape and edited in the big panel, with the canvas showing it while it is edited.

**Architecture:**

- **One rule for what fits**, `arrivalChoices()` in `curve-links.ts`, built on `validatePathCompatibility`. The sheet only shows its answer.
- **One way to start a morph**, in `animation.svelte.ts`: creating and choosing share the switch and the keyframes. The file stays one module (ADR 0002).
- **One editor panel:** `CurveEditorPanel` learns the arrival slot. While it is open it names the ring in `selection`, and the presenter draws that ring at its arrival shape.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, bits-ui Sheet, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "Scelta forma di arrivo", §8). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → A3 (verification: "incompatibili non selezionabili; crea + trascina → Play mostra il morph").

**Measured before writing this plan** (live site, same code as `main`):

| Steps                                             | Result today                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| "+ Forma di arrivo", then Play                    | nothing moves: the arrival shape is a copy of the starting one, and no one says so |
| Stopped, drag a point of the arrival shape        | the curve changes, the canvas does not: it shows the starting shape                |
| "Carica da libreria"                              | every curve can be picked; one that does not fit is refused after "Applica"        |
| Structures in the library                         | the 11 base curves and every "Nuova curva" fit each other (3 points)               |
| Sidebar height, Bettona, four arrival shapes open | 5,319 px                                                                           |

Read in the code: the points editor moves points but never adds or removes them, so an edit in the panel cannot break a morph. Only an imported SVG can have another number of points.

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed.
- **Spec wording:** "Forma di arrivo scelta solo tra curve compatibili"; "Compatibili", "Non compatibili (struttura punti diversa)", "+ Crea da forma di partenza", "Cambia · Modifica · Rimuovi arrivo".
- **Old saves look the same** after the update; nothing new is saved.
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`. A key this PR leaves unused is deleted; keys that were already unused stay for Z1.
- **Svelte files** go through `svelte-autofixer` until it reports nothing.
- **Out of scope:** adding or removing points; Loop and "+ Anima parametro" (A4); video export (A5); `.planning/codebase` (Z1).
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **"+ Forma di arrivo" opens a sheet**, "Forma di arrivo per «Petali»", instead of making a copy at once. Compatible curves come first; the others are grey, cannot be selected, and say why.
2. **Choose, look, apply.** A selected curve shows the morph from start to arrival, with "Prova". "Applica" is one undo step. The first arrival shape turns Morph on and adds the 0 → 1 keyframes, as creating does today; "Cambia" keeps the keyframes the ring already has.
3. **The ring's own starting curve is not in the list:** the morph would not move, and an edit would change both shapes.
4. **"+ Crea da forma di partenza"** makes the copy and opens the points editor in the panel over the sidebar, the one of Anelli.
5. **The canvas shows the arrival shape while its editor is open and playback is stopped.** With Play it shows the morph. Closing the editor brings the normal picture back. Exports do not change.
6. **An arrival shape equal to the starting one says so** in its row: "Uguale alla partenza: modificala per vedere il morph", with "Modifica".
7. **"Avanzate" of Morph has no accordions inside:** for each ring the curve in use, where else it is used, and Cambia, Modifica, Stacca, Rimuovi. Editor, previews and library leave the card.
8. **Importing an SVG leaves the Morph card**, as the roadmap says: it is imported in Tracciati, then chosen here.
9. **The accessibility minors A2 left on this card are closed here:** ring name in "+ Forma di arrivo", effect name in the three "Avanzate", and the "Sospeso" notice announced to screen readers.

## Review Focus

1. **A ring that starts from an imported shape** with other points: no curve fits. The sheet says so and "Crea da forma di partenza" works.
2. **A curve shared by two rings, one with a morph** (roadmap, point 3): Modifica, Stacca and deleting the curve keep both morphs.
3. **Undo with the panel open:** undoing the creation closes the panel and the canvas goes back to normal; redo does not reopen it.
4. **The canvas after the panel:** after Done, Escape, leaving the section, a language switch or removing the ring, no ring is left drawn at its arrival shape. Also with Zone audio on, and in Pattern and Caleidoscopio.
5. **Keyboard:** from the sheet to the panel and back, the focus is never lost on the page body.

---

### Task 1: What fits, and one way to start a morph

**Files:**

- Modify: `src/lib/state/curve-links.ts`, `src/lib/state/animation.svelte.ts`
- Test: `curve-links.svelte.spec.ts`, `animation.morph.svelte.spec.ts`, `curve-history.svelte.spec.ts`

**Interfaces:**

- Produces, in `curve-links.ts`: `arrivalChoices(index: number): { compatible: PathLibraryEntry[]; incompatible: PathLibraryEntry[] }` — library order, without the ring's starting curve; both empty when the ring has no starting shape. `arrivalEqualsStart(index: number): boolean` — both shapes exist and have the same path data.
- Produces, in `animation.svelte.ts`: `applyRingArrival(index: number, curveId: string): RingCurveError | null`. `createRingMorph(index)` stays, and shares with it a private `startMorph(index)` (switch on, keyframes 0 → 1, track on).

- [ ] **Step 1: Failing tests**
  - Start `builtin-0`, library with one user curve `M L L` and one `M L`: `compatible` has the other base curves and `M L L`; `incompatible` has only `M L`; `builtin-0` is in neither.
  - Start `M L`, alone of its kind: `compatible` is empty. No starting shape, or an unknown index: both empty.
  - `arrivalEqualsStart` is true after `createRingMorph`, false after an edit, false without an arrival.
  - `applyRingArrival` on a ring without an arrival, Morph off: links the curve, turns Morph on, leaves two keyframes (0 → 0, 1 → 1), track on; one undo takes back all of it.
  - On a ring that has an arrival and three keyframes: only the curve changes, the three keyframes stay.
  - A curve that does not fit returns `'commands-mismatch'` and changes nothing: no switch, no track, no undo step.
  - Two rings with the same arrival curve: `detachRingCurve`, `editRingCurve` and `deleteCurve` keep an arrival shape and its keyframes on both.
- [ ] **Step 2: Run them.** `bunx vitest --run --project client src/lib/state/curve src/lib/state/animation.morph` → FAIL on the new names. The last test may pass at once: it pins today's behaviour.
- [ ] **Step 3: Implement.** `applyRingArrival` uses `setRingCurve(index, 'arrival', curveId)`.
- [ ] **Step 4: Run the same command** → PASS.
- [ ] **Step 5: Commit** `feat(a3): which curves fit a morph, and one way to start it`

### Task 2: The sheet

**Files:**

- Create: `src/lib/components/ArrivalPickerSheet.svelte` with its spec
- Modify: `src/lib/components/RingMorphPreview.svelte` (new prop `ringHeight?: number`, default 0.12), `messages/*.json`

**Interfaces:**

- Consumes: `arrivalChoices()`.
- Produces: props `{ open: boolean (bindable); ringId: string | null; onapply: (curveId: string) => void; oncreate: () => void }`. Test ids: `arrival-option-{curveId}`, `arrival-create`, `arrival-apply`, `arrival-preview`. It changes no state by itself.

- [ ] **Step 1: Failing tests**
  - Title "Arrival shape for “Petals”"; compatible curves are enabled radio options named after the curve; the others are disabled radios under "Not compatible (different point structure)", and a click on one selects nothing. Without incompatible curves that heading is absent.
  - The curve in use is marked "in use" and selected at the start; "Apply" is disabled until another curve is selected.
  - Selecting shows the preview, drawn with the ring's own copies and height, with "Try"; "Apply" calls `onapply` with the id and closes the sheet.
  - No compatible curves: the empty text shows, and "+ Create from starting shape" calls `oncreate` and closes the sheet.
  - Closed and opened for another ring, it forgets the selection. The ring goes away while it is open: no error, and it closes.
- [ ] **Step 2: Run them** → FAIL (missing file; start from an empty component, a missing import hangs vitest).
- [ ] **Step 3: Implement**, in the form of `ApplyToRingSheet` (radio list, preview, buttons).

| Key                         | it                                                                        | en                                                                   |
| --------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `arrival_title`             | Forma di arrivo per «{ring}»                                              | Arrival shape for “{ring}”                                           |
| `arrival_desc`              | Il morph va dalla forma di partenza a quella scelta.                      | The morph goes from the starting shape to the one you choose.        |
| `arrival_compatible`        | Compatibili                                                               | Compatible                                                           |
| `arrival_incompatible`      | Non compatibili (struttura punti diversa)                                 | Not compatible (different point structure)                           |
| `arrival_incompatible_hint` | Il morph richiede lo stesso numero di punti della forma di partenza.      | The morph needs as many points as the starting shape has.            |
| `arrival_none`              | Nessuna curva compatibile. Crea la forma di arrivo da quella di partenza. | No compatible curve. Create the arrival shape from the starting one. |
| `arrival_create`            | + Crea da forma di partenza                                               | + Create from starting shape                                         |

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on both components.
- [ ] **Step 5: Commit** `feat(a3): choose the arrival shape among the curves that fit`

### Task 3: The panel edits the arrival shape, the canvas shows it

**Files:**

- Modify: `src/lib/components/CurveEditorPanel.svelte`, `src/lib/state/selection.svelte.ts`, `src/lib/components/preview-presenter.svelte.ts`, `messages/*.json`
- Test: `CurveEditorPanel.svelte.spec.ts`, `preview-presenter.views.svelte.spec.ts`, `selection.svelte.spec.ts`

**Interfaces:**

- Produces: `CurveEditorPanel` gains `slot?: CurveSlot` (default `'shape'`); `selection.editedArrivalId: string | null` with `showArrivalOf(id: string | null): void`. With the arrival slot the panel sets it while mounted and clears it on teardown.

- [ ] **Step 1: Failing tests**
  - Panel with `slot: 'arrival'`: titled with the arrival curve; a drag changes that curve and not the starting one; a base curve is copied at the first edit and the starting shape keeps the base curve.
  - It says that the canvas shows the arrival shape. If the same curve is the ring's starting shape too, it says edits apply to both.
  - The arrival shape goes away (undo, or `removeRingMorph`): `onclose` is called once. Unmounting clears `editedArrivalId`.
  - The opener is gone when the panel closes: the focus goes to the ring's row, not to the body.
  - Presenter, animation view, stopped: with `editedArrivalId` set, that ring is drawn with `morphT` 1 and `ignoreMorph` false; the other rings keep theirs; `composition` itself does not change. With an audio effect on, `ignoreWave` and `ignoreZoneDrive` are true, and with Zone the `restFit` stays, so the size does not jump.
  - While playing or recording, and in the `mark` and `layout` views, the inputs are the same as without it. The kaleidoscope tile follows it. The exports ignore it.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement**

| Key                   | it                                                                                   | en                                                                               |
| --------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `curve_panel_arrival` | Da fermo la tela mostra questa forma di arrivo. Premi Riproduci per vedere il morph. | While stopped, the canvas shows this arrival shape. Press Play to see the morph. |
| `curve_panel_both`    | È anche la forma di partenza di questo anello: le modifiche valgono per entrambe.    | It is this ring's starting shape too: edits apply to both.                       |

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the panel.
- [ ] **Step 5: Commit** `feat(a3): edit the arrival shape in the panel, with the canvas showing it`

### Task 4: The Morph card

**Files:**

- Modify: `MorphCard.svelte`, `EffectsSection.svelte`, `EffectCard.svelte`, `PanelDisclosure.svelte`, `RingConfigShell.svelte` in `src/lib/components/`, `src/routes/(app)/animate/+page.svelte`, `src/lib/state/curve-actions.ts`, `messages/*.json`, the specs of these files
- Delete: `RingMorphConfigItem.svelte` and its spec; `importCurveToRing` and `startOpen`, which nothing uses any more (the specs of `curve-actions`, `curve-history` and `curve-recovery` that import a curve use `addRingCurve` instead)

**Interfaces:**

- Consumes: `ArrivalPickerSheet`, `CurveEditorPanel` with `slot`, `applyRingArrival`, `createRingMorph`, `arrivalEqualsStart`, `RingCurveInfo` with `curveSlot="arrival"` and `actions`.
- Produces: `MorphCard` and `EffectsSection` take `onedit?: (ringId: string) => void`; the page holds the ring being edited and shows the panel, as Anelli does. Test ids: `morph-create-{index}` stays, on the button that opens the sheet; `morph-change-{index}`, `morph-edit-{index}`, `morph-remove-{index}`, `morph-same-{index}`; `ring-morph-config-{index}` stays, on each ring's block under "Avanzate".

- [ ] **Step 1: Failing tests**
  - "+ Arrival shape" opens the sheet and changes nothing yet. Applying a curve gives the ring two thumbnails and Blend, and calls no `onedit`. "Create from starting shape" makes the copy and calls `onedit` with the ring's id.
  - The row of a ring whose shapes are equal shows the hint and "Edit"; after an edit both go away.
  - "Advanced": one block for each ring with an arrival shape, with Change, Edit, Detach, Remove; no editor, no upload field. Change opens the sheet with the curve in use marked.
  - Two rings, reorder them with the sheet open, apply: the ring named in the title changes.
  - Accessible names: "+ Arrival shape · Petals", "Advanced · Morph"; the "On hold" notice is a `status`.
  - Page: `onedit` shows the panel; Done closes it.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement**

| Key                        | it                                                    | en                                                    |
| -------------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| `animate_morph_same` (new) | Uguale alla partenza: modificala per vedere il morph. | Same as the starting shape: edit it to see the morph. |

Accessible names are the visible text, " · ", then the ring or the effect. Delete `editor_load_from_library`, and any other key this task leaves unused.

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the changed components.
- [ ] **Step 5: Commit** `feat(a3): the morph card uses the sheet and the panel`

### Task 5: In the browser, then the gate

**Files:**

- Create: `src/routes/(app)/arrival.e2e.ts`
- Modify: `src/routes/(app)/names.e2e.ts`, `src/routes/(app)/effects.e2e.ts`, `src/routes/demo/playwright/page.svelte.e2e.ts` (the creation now goes through the sheet)

- [ ] **Step 1: e2e tests**
  - One ring: "+ Forma di arrivo" → "Crea da forma di partenza" → drag a point: the canvas changes while stopped; "Fatto": the first picture is back; Riproduci: the picture moves.
  - A library with an imported 2-point curve: its option is disabled; choose "Curva 2", Applica, Riproduci: the picture moves; one Annulla takes back the shape, its keyframes and its track.
  - A ring whose starting shape is the imported curve: the empty text, then "Crea da forma di partenza" works.
  - Panel open, Annulla: the panel closes and the picture is the first one; Ripristina does not reopen it. Panel open, go to Composizione and back: closed, normal picture.
  - Two rings share an arrival curve; one edits it, then the curve is deleted in Tracciati: both still have a morph after a reload.
  - Keyboard only: open the sheet, create, Escape: the focus is on the ring's row.
- [ ] **Step 2: Gate.** `bun run check` → 0 errors; `bunx vitest --run --project server` and `--project client` in parallel → all pass; then `bun run test:e2e` → all pass.
- [ ] **Step 3: Browser check, IT and EN:** the sheet with and without incompatible curves, the panel with the canvas at the arrival shape in Singolo, Pattern and Caleidoscopio, the same with Zone audio on, sidebar height against today's 5,319 px.
- [ ] **Step 4: Commit** `test(a3): arrival shapes end to end`
