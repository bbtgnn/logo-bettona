# Marchio: Points Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The points of a curve are drawn as large as the window allows, beside a mark that stays as large as it was, and the editor is always on the ring that is chosen.

**Architecture:** The editor already takes the place of the panel, and the mark is already beside it. What changes is the width: while the editor is open, one CSS value widens the panel by the room that the mark does not use. The open editor becomes part of the shared `selection`, so that a ring pressed in the mark brings its curve into it. A touch that is far from every point no longer reaches paper, so it scrolls.

**Tech Stack:** Svelte 5 runes, TypeScript, Tailwind 4, paper.js, paraglide, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2027-01-02-percorso-intero-design.md`, point 5.1, «Modifica» and «Telefono» (PR 3 of its point 8). Defects F10, T6, T10 and what is left of F16 in `docs/reports/2027-01-01-critica-ui-ux.md`.

**Found before writing this plan** (the published site at `117d83d`; the last columns tried on the running app, without changing any file):

| Window    | Drawing today | Its room without touching the mark | The mark, today and then |
| --------- | ------------- | ---------------------------------- | ------------------------ |
| 1280×720  | 327           | 472 (limited by the height)        | 623, the same            |
| 1440×900  | 327           | 572                                | 803, the same            |
| 1920×1080 | 327           | 640 (the limit chosen here)        | 983, the same            |
| 1024×768  | 327           | 327                                | 632, the same            |
| 820×1180  | 295           | 378, half the window               | 460, then 378            |
| 390×844   | 358           | cut by the edge: 329 in sight      | 283, the same            |
| 320×568   | 288           | cut by the edge: 177 in sight      | 168, the same            |

| What                       | Found                                                                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Another ring is pressed    | With Anello 2 in the editor, a press on Anello 4 in the mark puts Anello 4 in evidence, and the editor still says and edits «Curva 4» of Anello 2     |
| Swipe on the drawing (T10) | The panel does not move. Kept away from paper when it is far from every point, the same swipe scrolls by 229 px, and a point still follows the finger |
| «Adatta al riquadro» (T6)  | At 320 px it covers 22 of the 64 px of the field Y                                                                                                    |
| A curve used elsewhere     | The editor says which rings use it, but «Rendi indipendente» is only in the panel under it                                                            |
| Two ways to close          | A cross above and «Fatto» at the end; on a phone «Fatto» is out of sight                                                                              |
| «Le tue curve»             | Rename, duplicate and delete, which the spec gives to this PR, came with PR 2. Nothing is left to do                                                  |

## Decisions

1. **The mark never shrinks to make room,** except on an upright tablet, where the window is divided in half: there the height is free and the width is what both need. (Other way: the mark at 460 and the drawing at 295, as today.)
2. **The drawing is at most 640 px.** Beyond that the hand travels further and sees no more.
3. **A ring pressed in the mark brings its curve into the editor.** A press outside the rings does nothing while the editor is open; «Fatto» and Escape close it. (Other way: a press outside closes it, which is easy to do by mistake beside a large mark.)
4. **One button to close, «Fatto», above and always in sight.** The cross goes away.
5. **«Rendi indipendente» beside the line that says who else uses the curve,** before anything is touched.
6. **«Adatta al riquadro» goes under «Avanzate»,** with the density of the grid: it is rare, and there it covers nothing. When there is nothing to fit, a line says so.
7. **On a phone the drawing is whole in sight where it fits,** and never under 256 px: at 320×568 it scrolls, by swiping on the drawing too.
8. **The same editor in Animazione,** for the arrival shapes: one editor, one size.
9. **With it, the small one left from PR 2:** after undoing a ring just added from the keyboard, the focus goes to the list and not to the button of the panel.
10. **Not here:** zoom, points to add or take away (F9), a smooth point that becomes an angle.
11. **Final review:** mine. It is a small PR on code with many tests.

## Global Constraints

- Branch `feat/editor-accanto` from `main`, in this folder. The user's server on port 5173 stays on.
- **Saved data and exported files do not change,** nor their formats. A curve edited with the same gestures is saved the same, whatever the size of the drawing.
- WCAG 2.2 AA; text of 12 px or more; targets 24×24 with the mouse and 44×44 with a finger; the rules of `DESIGN.md`.
- Italian and English, same keys, none unused. Words from `CONTEXT.md`.
- Svelte files through `svelte-autofixer` until it has nothing to say.
- No `rm`: tracked files go away with `git rm`, one command each.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside either. No file is edited while the e2e run.
- One commit per change, in English, with the `Co-Authored-By` line. Before the push, the search for names that must not be published. PR text in Italian; the user opens and merges.
- A defect found on the way: report it, the user decides.

## Review Focus

1. **The window changes size, or a phone is turned, in the middle of a drag:** the point stays under the pointer, and the curve saved is the one that was drawn. (Task 1)
2. **A ring is pressed in the mark while a value is being typed for a point:** the value goes to the point it was typed for, not to the new curve. (Task 2)
3. **Undo, or another tab, takes away the ring in the editor:** the editor closes, and the panel goes back to its width. (Tasks 1 and 2)
4. **Two fingers on the drawing, or a swipe that begins near a point:** no point moves by mistake, and the page does not stay stuck. (Task 3)
5. **The panel is closed with ⌘B while the editor is open:** the mark takes the whole window, and the editor comes back as it was. (Task 1)

---

### Task 1: The drawing takes the room the mark does not use

**Files:**

- Modify: `src/routes/layout.css`, `src/lib/components/AppShell.svelte`, `src/lib/components/CurveEditorPanel.svelte`, `src/lib/components/CurveEditor.svelte`, `DESIGN.md`
- Test: `src/routes/(app)/screens.e2e.ts`, `src/lib/components/CurveEditor.svelte.spec.ts`

**Interfaces:**

- Produces: in `layout.css`, for `:root:has([data-testid='curve-editor-panel'])`, a value `--editor-side` and a new `--panel-width`. `--panel-room`, the notices and the room beside the panel already follow it.
- `CurveEditor` loses `size`: its drawing is as wide as its box, which the CSS limits.

The values, with `H = 100svh - var(--strip, 0px)`:

| Where          | `--editor-side`                             | `--panel-width`                           |
| -------------- | ------------------------------------------- | ----------------------------------------- |
| Landscape      | `min(100vw - H + 2rem, H - 15.5rem, 40rem)` | the larger of today's and the side + 2rem |
| Upright tablet | `min(50vw - 2rem, 40rem)`                   | the same                                  |
| Phone          | `clamp(16rem, 55svh - 8rem, 100vw - 2rem)`  | unchanged: the panel is below             |

- [ ] **Step 1: Branch and plan.** `git switch -c feat/editor-accanto`; commit this plan: `docs: plan of the points editor beside the mark`.
- [ ] **Step 2: Write the failing tests**
  - e2e, editor of Anello 2 of the Bettona mark: the drawing is at least 460 px at 1280×720, 560 at 1440×900, 630 at 1920×1080, 370 at 820×1180; at the first three the canvas of the mark is as wide as before opening (±1). After «Fatto» the panel is 360 px again.
  - e2e, 390×844: the whole drawing and the whole mark are in the window at once, without scrolling.
  - e2e, Animazione with a Tela of 1:1 and of 16:9, at 1440×900 and 1280×720: opening the editor of an arrival shape leaves the Tela as wide as it was (±1).
  - e2e, Review Focus 1, 3 and 5: the viewport changes during a drag and the anchor ends where the pointer let it go (±1 px); undoing the ring gives the panel its width back; with ⌘B twice the editor is there, with the same point chosen.
  - `CurveEditor`: in a box of 600 px the drawing is 600 and an anchor dragged by a tenth of the frame is saved as in a box of 300.
- [ ] **Step 3: Run them.** Expected: FAIL, with a drawing of 327 px.
- [ ] **Step 4: Implement.** The panel and its room change width together, in the 200 ms of the panel that opens; with reduced motion, at once. If a Tela of 16:9 shrinks in Animazione, its editor stops at the width where it does not.
- [ ] **Step 5: Run them again; `fix.sh`.** Expected: PASS, with the other specs of the editor.
- [ ] **Step 6: Commit** `feat: the points of a curve are drawn as large as the window allows`.

### Task 2: The editor is on the chosen ring

**Files:**

- Modify: `src/lib/state/selection.svelte.ts`, `src/routes/(app)/editor/+page.svelte`, `src/lib/components/CurveEditorPanel.svelte`, `src/lib/components/UndoRedoControls.svelte`, messages
- Test: `selection.svelte.spec.ts`, `CurveEditorPanel.svelte.spec.ts`, `src/routes/(app)/marchio.e2e.ts`, `keyboard.e2e.ts`

**Interfaces:**

- Produces: `selection.editing: boolean`, with `editPoints(on: boolean): void`. It means the starting shape of the chosen ring. `openRing(id)` keeps it; `selectRing`, `startAdding` and a ring that is gone end it; `openRingFromCanvas(null)` does nothing while it is on.
- `CurveEditorPanel` keeps its props. The page draws it again for each ring (`{#key}`), so the grid of a base curve and the last error never pass from one ring to the next.

- [ ] **Step 1: Write the failing tests**
  - `selection`: the four rules above.
  - e2e: with Anello 2 in the editor, a press on Anello 4 in the mark: the title says its curve and «Anello 4», a drag changes only that one, and «Fatto» gives the focus to «Modifica» of Anello 4. A press outside the rings: same editor, same ring.
  - e2e, Review Focus 2: 12 typed in the field X of Anello 2, then a press on Anello 4: the curve of Anello 2 has the value, that of Anello 4 is as it was.
  - `CurveEditorPanel`: a curve that Anello 3 uses too shows «Usata anche da Anello 3: le modifiche valgono anche lì» and «Rendi indipendente». Pressed, the ring has a copy of its own, the line goes away, the editor stays open with the focus on its title, and one Undo takes it back. A base curve has the line of today and no button.
  - `CurveEditorPanel`: one button closes it, «Fatto», beside the title and before the drawing in the order of Tab; Escape still does.
  - `keyboard.e2e.ts:515` and a new ring: after Cmd+Z the focus is in the list, on the ring beside or on «Tutto il marchio».
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The line and its button stay on one row where they fit, and the texts fit a phone in two lines.
- [ ] **Step 4: Run them again; `fix.sh`. Commits:** `feat: a ring pressed in the mark brings its curve into the editor`, `feat: a shared curve is made independent from the editor`, `fix: undoing a new ring leaves the focus in the list`.

### Task 3: The controls under the drawing, and the finger

**Files:**

- Modify: `src/lib/components/CurveEditor.svelte`, messages
- Test: `CurveEditor.svelte.spec.ts`, `src/routes/(app)/screens.e2e.ts`

Below the drawing: X and Y of the point; «Griglia» and «Aggancia» on one row, with the line about Maiusc beside them or, where it does not fit, under them; «Avanzate» with the density and «Adatta al riquadro». New text, shown when there is nothing to fit: «La curva riempie già il riquadro» / "The curve already fills the frame".

- [ ] **Step 1: Write the failing tests**
  - `CurveEditor`: «Adatta al riquadro» is under «Avanzate»; off, its `aria-describedby` is the new text; after an edit it works as today.
  - e2e at 320×568, in both languages: no control of the editor is over another, and every one is at least 44 px high with a finger.
  - e2e with a finger (touch events sent to the browser): a swipe of 150 px from an empty place of the drawing scrolls the panel; one from a point moves the point and does not scroll; two fingers move no point, and the next drag works.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** A `touchstart` listener on the box of the drawing, in the capture phase, stops the event when it has more than one finger or when `nearest(points, touch, REACH.touch)` finds none. Paper then does not hold the page still. The points, and their reach, are those that the press already uses.
- [ ] **Step 4: Run them again; `fix.sh`. Commits:** `feat: what is rare in the points editor is under Advanced`, `fix: a finger scrolls the panel from the drawing too`.

### Task 4: Documents, proof, push

- [ ] **Step 1: Documents.** `DESIGN.md` (the width of the panel with the editor open, one button to close), `CONTEXT.md` if a word changes, the table of the spec's point 8.
- [ ] **Step 2: Look** at the seven windows of the table, in Italian and in English: base curve, shared curve, long ring name, «Avanzate» open, Animazione.
- [ ] **Step 3: Files as before:** `files.mjs` and `same.mjs`. Expected: IDENTICAL.
- [ ] **Step 4: Smoothness:** a point dragged for two seconds at 1920×1080 with the Bettona mark. Expected: 95 % of the frames within 16.7 ms, or no slower than today.
- [ ] **Step 5: Gate** under `caffeinate -is`; totals in `.planning/codebase/TESTING.md`.
- [ ] **Step 6: The whole diff read again** against the Review Focus.
- [ ] **Step 7: Search for names, push;** link, title and text in Italian. **Stop: the user opens and merges.**
