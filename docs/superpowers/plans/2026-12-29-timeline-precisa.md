# Precise Timeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** What the timeline and the graph show is where it is, stays under the pointer while it is dragged, and can be seen together with the mark.

**Architecture:** Positions in the tracks become shares of the lane (percent) instead of pixels read once. The graph becomes one more row of the same stage, under the same ruler and playhead, drawn 1:1 in its own measured width. A drag listens on the window until it ends, however it ends. The preview shrinks by CSS alone; what is drawn, and every export, stays as it is.

**Tech Stack:** Svelte 5, Tailwind 4, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/reports/2026-12-29-critica-ui-ux.md`, defects 2, 3, 6, 48, 49, 50, 51 (PR 2 of that list) and 4 (from PR 3).

**Found before writing this plan** (`main` = `21d0069`, built in a throwaway copy; every line measured there, scripts in `.superpowers/sdd/2026-12-29-timeline-precisa/`):

| What                    | Found                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2                       | At 150 % zoom the 3 s keyframe is at 61.9 % of its row; at 1280 px, at 125.5 %. Trim handles the same. **The playhead too** (from 50.1 % to 31 % and 62.8 %): the report says it follows, it does not                                                                           |
| 3, the scale            | A point released at x = 1044 lands at 1006. The height is right                                                                                                                                                                                                                 |
| 3, **a second cause**   | A Bézier handle released at x = 824 is drawn at 678, 146 px away. It is drawn at 15 % of its length, and its height is in units of the whole range, while the curve uses the step between the two keyframes. The scale alone does not fix it                                    |
| 3, the line             | The curve is drawn through 60 fixed instants: it misses a peak that falls between two by 12 px out of 160, and the jump of a Hold leans                                                                                                                                         |
| 6, **with a mouse too** | Dragging a keyframe past another one moves its node in the page, and the browser takes the pointer away from it: it stops 66 px short, and then it cannot be moved again. No touch needed. In the graph it stops short too, and then follows the mouse without a button pressed |
| 6, touch                | After a vertical swipe on a keyframe, on the playhead or on a trim handle, none of them moves any more, mouse included                                                                                                                                                          |
| 6, points editor        | **Not affected:** paper.js ends the drag at `touchcancel`. Tried: Undo and the next drag work. Nothing to do in `CurveEditor.svelte`                                                                                                                                            |
| 51, next to it          | "Elimina keyframe" pressed while it plays **cannot be undone**: the history records nothing during playback                                                                                                                                                                     |
| 4                       | Page 1042 px high: at 1280×720 the timeline starts at 729. Choosing a keyframe makes the page 18 px higher, so a preview that fits would jump at every choice unless the timeline has a fixed height                                                                            |

## Decisions (approved by the user on 2026-12-29, all six as recommended)

1. **Defect 4 comes in, as the last code task (7).** Tried with injected CSS: at 1280×720 the whole mark (270 px), four tracks and the keyframe bar are in sight together; at 1440×900 the mark is 450 px; from about 1050 px of height it is 600 as today. It adds one code task to six. It shows in Anelli and Composizione too, but only in windows lower than about 700 px. A piece of defect 5 comes with it: on tablet and phone the mark is no longer cut. (Other way: it stays in PR 3. Task 7 goes, the others do not change.)
2. **Duration: at most 10 minutes.** A higher number becomes 600 and a notice says why. A longer one already saved stays until it is edited. (Other way: no limit, and "Esporta video" says how long the recording will take.)
3. **Canc and Backspace delete the chosen keyframe, with a notice and "Annulla"**, as for rings and tracks. "Elimina keyframe" does the same, so it can be undone during playback too; like the other deletions, it pauses. (Other way: no notice, only Undo. During playback the deletion stays without a way back.)
4. **The graph shows** the highest and lowest value on the left, the ruler and the playhead of Tracce above and across it, and time and value of the chosen point. A point is chosen by pressing it, and the bar with Valore, interpolation and "Elimina keyframe" is there too, so Canc works in both views. The zoom works there too. (Other way: labels only; choosing and Canc stay in Tracce.)
5. **A dragged point takes only values the setting can have:** even numbers for Settori, whole ones for Ripetizioni and Creste. The others move freely, rounded to a tenth of the slider's step (less than a pixel). A fraction already saved stays until it is dragged. This closes a line of `CONCERNS.md`. (Other way: it stays a known limit.)
6. **The Bézier handle is drawn where it acts,** and the line passes through every point. No saved curve moves: only the handle's place in the graph changes. The last keyframe has no handle, since it has nothing to accelerate towards; between two equal values the handle moves only sideways. (Other way: only the scale is fixed, and the handle goes on slipping away from the pointer.)

**Out of scope, on purpose:** keyframes from the keyboard, focus and target size (14, 52, 54, 58, 59: PR 6); the rest of 5 and 62-66 (PR 3, waiting for the user on the phone); a trimmed track before its start (`CONCERNS.md`); the incoming Bézier handle; `<use>` of a `<symbol>` (proposed for PR 7); `stash@{0}`.

## Global Constraints

- **Work in this folder,** on a new branch `feat/timeline-precisa` from `main`. The user's server on port 5173 shows the changes live; do not stop it.
- **No saved mark or animation changes its picture.** `sampleTrack` and the exports are not touched.
- `docs/adr/0004`: no shared module of coordinates, no width passed from one component to another. Each row measures its own node, or uses percent. `docs/adr/0002`: `animation.svelte.ts` stays one module.
- Texts in Italian and English, same keys (`messages-parity.spec.ts`). Terms from `CONTEXT.md`.
- Svelte code goes through `svelte-autofixer` until it has nothing to say.
- A defect found on the way: stop, the user decides. No `rm`.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest. Server and client may run together. During the tasks, e2e run on 5173 with `.superpowers/sdd/2026-12-29-import-ed-editor-curve/playwright.dev.config.ts`.
- One commit for each defect, in English, with the `Co-Authored-By` line. PR text in Italian. The user opens and merges the PR.

## Review Focus

1. **Canc while writing in a field, in a menu, or with the points editor open:** no keyframe is ever deleted. (Task 5)
2. **A handle left on its own point, or between two equal values:** it can be taken again, and nothing becomes `NaN`. (Task 3)
3. **A project saved with 1200 s, or with a fraction of Settori:** it opens as it was, and nothing is written until an edit. (Tasks 3 and 6)
4. **A keyframe chosen in Tracce, then the graph of another parameter:** Canc does not delete what is not in sight. (Task 5)
5. **A tall tela (9:16), and a ring clicked in a smaller preview:** right proportions, right ring. (Task 7)

---

### Task 1: A drag always ends (6)

**Files:**

- Modify: `src/lib/actions/draggable.ts`, `src/routes/layout.css`
- Test: `src/lib/actions/draggable.svelte.spec.ts`, `src/routes/(app)/timeline.e2e.ts`

**Interfaces:** `DraggableHandlers` does not change. `onEnd` is called for an interrupted drag too: what was moved stays, and Undo takes it back.

- [ ] **Step 0:** `git switch -c feat/timeline-precisa`; commit this plan: `docs: plan for a precise timeline`
- [ ] **Step 1: Failing unit tests**
  - `'an interrupted drag ends, and the next one starts'`: down(1), `pointercancel`(1) → `onEnd` once; move(1) → no `onMove`; down(2), move(2) → `onStart` twice, `onMove` once.
  - `'goes on when its node is moved in the page'`: down(node, 1); `document.body.append(node)`; dispatch `pointermove` and `pointerup` with id 1 on `document.body` → `onMove` once, `onEnd` once.
  - `'a release never seen does not block the next press'`: down(1), down(1), move(1) → `onStart` twice, `onMove` once.
  - `'destroy in the middle of a drag leaves nothing listening'`: down(1), `destroy()`, move on `document.body` → no `onMove`.
- [ ] **Step 2: Failing e2e,** Italian, with the rotation and keyframes at 0, 0.3, 0.6 and 1:
  - `'a keyframe dragged past another one stays with the pointer'`: drag the second one to 80 % of the row, beyond the third, in two moves, the last one 120 px above it, release there → it is at 80 % (± 1); drag it back to 50 % → it is there.
  - `'a touch the browser takes over does not block a handle'` (`hasTouch`, CDP `Input.dispatchTouchEvent`, as in `verify/v2.mjs` `touchCancel`): for a keyframe, the playhead handle and a trim handle, `touch-action` is `none`; after a `touchCancel` in the middle of a drag, a mouse drag moves it.
- [ ] **Step 3:** Run both → they fail.
- [ ] **Step 4: Implement.** `pointerdown` stays on the node; move, up and cancel are listened to on `window`, in the capture phase, from the press to the end. A second pointer is ignored, the same `pointerId` starts over. The action sets the attribute `data-drag` on its node, and `layout.css` has `[data-drag] { touch-action: none; }`. Not an inline style: Svelte rewrites `style` whole when `left` changes.
- [ ] **Step 5:** Tests pass, with the specs of the five components that use the action.
- [ ] **Step 6: Commit** `fix: a drag cut short no longer blocks its handle`

### Task 2: Everything stays on its time (2)

**Files:**

- Modify: `src/lib/animation/timeline-geometry.ts`, `src/lib/components/TimelineTrack.svelte`, `src/lib/components/TimelinePanel.svelte`
- Test: `timeline-geometry.spec.ts`, `TimelineTrack.svelte.spec.ts`, `timeline.e2e.ts`

**Interfaces:**

```ts
/** A normalized time as a share of its lane, for CSS: 0.25 → '25%'. Kept within 0 and 1. */
export function percentOf(t: number): string;
```

- [ ] **Step 1: Failing tests.** `percentOf`: 0 → `'0%'`, 0.25 → `'25%'`, 1.5 → `'100%'`, `NaN` → `'0%'`. Component: a keyframe at 0.5 has `style.left` `'50%'`; with trim 0.25-0.75 the handles are at 25 % and 75 %, and both dark zones are `'25%'` wide.
- [ ] **Step 2: Failing e2e** `'keyframes, trims and playhead stay on their time at any width'`: `rotating(180)`, 1440×1200, time `0:01:15` of 3 s. The centres of the two keyframes, of the end trim and of the playhead, as a share of the lane, are 0, 100, 100, 50 (± 0.5) after each of: load, zoom in, zoom out, 1280 px, sidebar closed.
- [ ] **Step 3:** Run → they fail.
- [ ] **Step 4: Implement.** `rowWidth()` goes. The playhead moves into a layer over the stage with the same template as the rows (`w-40` gutter, `gap-2`, `flex-1`, `pr-3`), so that its `left` is a percent of a lane; the layer ignores the pointer, the handle does not. `laneColEl` stays only to read the pointer.
- [ ] **Step 5:** Tests pass, `svelte-autofixer`. **Commit** `fix: keyframes, trims and playhead follow the width of the timeline`

### Task 3: The graph is drawn where the pointer is (3)

**Files:**

- Modify: `src/lib/animation/keyframes.ts`, `src/lib/state/animatable-params.ts`, `src/lib/components/KeyframeGraphEditor.svelte`, `src/lib/components/TimelinePanel.svelte`
- Test: `keyframes.spec.ts`, `animatable-params.spec.ts`, `KeyframeGraphEditor.svelte.spec.ts`, `timeline.e2e.ts`

**Interfaces:**

```ts
// keyframes.ts, beside sampleBezierSegment, which does not change
/** Where the outgoing handle of `a` pulls the curve towards `b`. */
export function handlePoint(a: Keyframe, b: Keyframe): { time: number; value: number };
/** The handle that pulls it there. Between two equal values the height has no effect, and `dy` stays. */
export function handleTowards(
	a: Keyframe,
	b: Keyframe,
	at: { time: number; value: number }
): Handle;

// animatable-params.ts; setValueOf in TimelinePanel uses it too
/** The nearest value the param can have: within its limits, and one it keeps. */
export function allowedValue(
	param: Pick<AnimatableParam, 'min' | 'max' | 'snap'>,
	value: number
): number;

// KeyframeGraphEditor.svelte: instead of paramId, min, max
let { param }: { param: AnimatableParam } = $props();
```

- [ ] **Step 1: Failing unit tests.** With `a` = (0.2, 10) and `b` = (0.6, 30): `dx: 0.5, dy: 0.25` → `{ time: 0.4, value: 15 }`, and back. A time before `a` → `dx: 0`, after `b` → `dx: 1`. `b.value` 10 → `dy` as it was, no `NaN`. Same time for both → the handle as it was. `allowedValue`: Settori 11.4 → 10, 99 → 24; a param without `snap` keeps 0.123.
- [ ] **Step 2: Failing component tests,** in a parent 968 px wide:
  - `'a point lands where it is released'`: drag the last point by (-200, 40) → its centre is at the release point ± 1, on both axes.
  - `'a Bézier handle lands where it is released'`: keyframes (0, 0) and (1, 360), by (150, -30) → same check; then drag it onto its own point, take it from there and drag it away → same check.
  - `'the last keyframe has no handle'`.
  - `'the line passes through every point'`: keyframes at 0, 0.0917, 0.2 (Hold), 0.509, 1 → each point's centre is among the points of `graph-curve`; the Hold jump has two points with the same x.
  - `'Settori takes only even numbers'`: a saved 7.3 is drawn at 7.3 and not rewritten; dragged, it is even. Rotation 0-360 dragged → at most one decimal.
- [ ] **Step 3:** Run → they fail.
- [ ] **Step 4: Implement.** A wrapper measures itself with `bind:clientWidth` and the `svg` has that width and height 160, no `viewBox`: one unit is one pixel. The values use the height less 8 px above and 8 below, and `overflow` is visible, so that no point is cut at the edges. The line samples every 4 px, plus every keyframe, plus the instant of a Hold's jump at both heights. Handles are drawn above the points. While dragging, the value is rounded from `min` to the slider's step where the param has `snap`, else to a tenth of it, then goes through `allowedValue`: `clampRepeat` alone always rounds down.
- [ ] **Step 5: e2e** `'a point and a handle of the graph go where they are left'` at 1440 px and at 1280 px, in the app's own layout.
- [ ] **Step 6:** Tests pass, `svelte-autofixer`. **Commit** `fix: points and handles of the graph land under the pointer`

### Task 4: The graph can be read (49, 48)

**Files:**

- Modify: `KeyframeGraphEditor.svelte`, `TimelinePanel.svelte`, `messages/it.json`, `messages/en.json`
- Test: `KeyframeGraphEditor.svelte.spec.ts`, `TimelinePanel.svelte.spec.ts`, `timeline.e2e.ts`

| Key                    | Italian                                                                                 | English                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `timeline_graph_help`  | Trascina i punti per regolare tempo e valore; le maniglie (Bézier) per l'accelerazione. | Drag the points to set time and value; the handles (Bézier) for the acceleration. |
| `timeline_graph_empty` | Nessun keyframe su questo parametro. Aggiungine uno da Tracce per modellarne la curva.  | No keyframe on this parameter. Add one in Tracks to shape its curve.              |

- [ ] **Step 1: Failing test:** in English, `graph-help` and `graph-empty` have the English texts; in Italian the second says "Tracce".
- [ ] **Step 2:** Move the texts into `messages/`. Test passes. **Commit** `fix: the graph speaks the chosen language`
- [ ] **Step 3: Failing tests.** Component: `graph-max` and `graph-min` read `360` and `0` for the rotation, `0.95` and `0` for the smoothing. Panel, graph view: one `timeline-ruler` and one `playhead`; pressing the middle of the ruler puts the time at half; `timeline-zoom` is there. e2e: at 150 % zoom, the point at 3 s, the playhead at 3 s and the last mark of the ruler have the same x ± 1.
- [ ] **Step 4: Implement.** The stage (ruler row, content, playhead layer, zoom) is one for both views; its content is the tracks or the graph's row, which has the same template: `w-40` gutter with the help text and, at its right edge, highest value at the top and lowest at the bottom; then the plot in the lane. `data-testid` of the stage: `timeline-tracks` or `timeline-graph`, as today. The menu of the parameters goes up beside Tracce/Grafico. Numbers are written as `SliderField` writes them.
- [ ] **Step 5:** Tests pass, `svelte-autofixer`. **Commit** `feat: values, times and playhead in the graph`

### Task 5: Canc deletes the chosen keyframe (51)

**Files:**

- Modify: `TimelinePanel.svelte`, `KeyframeGraphEditor.svelte`, messages (`timeline_keyframe_deleted`: "Keyframe eliminato: {label}" / "Keyframe deleted: {label}")
- Test: `TimelinePanel.svelte.spec.ts`, `KeyframeGraphEditor.svelte.spec.ts`, `timeline.e2e.ts`

**Interfaces:** `KeyframeGraphEditor` gains `selectedId?: string | null` and `onselect?: (keyframeId: string) => void`, as `TimelineTrack`.

- [ ] **Step 1: Failing tests, the graph:** pressing a point, or its handle, calls `onselect`; the chosen one has `graph-selected`, "1.5s · 180" for (0.5, 180) of 3 s. In the panel the inspector is there in both views; a keyframe chosen in Tracce opens the graph on its parameter; choosing another parameter in the menu clears the choice, and Delete then deletes nothing.
- [ ] **Step 2: Failing tests, the keys:** `it.each(['Delete', 'Backspace'])` after a click on a keyframe → it is gone, the notice says "Keyframe deleted: Sectors", its action brings it back. Nothing is deleted: with the focus in Valore, in the time field, in the interpolation menu, in "+ Animate parameter" open; from a field outside the panel; with Cmd, Ctrl or Alt; with the timeline closed; while a video is recorded; while the points editor of an arrival shape is open, also after a click on its canvas, which leaves the focus on the page.
- [ ] **Step 3: Failing test** `'a keyframe deleted while it plays comes back with Undo'`, with "Delete keyframe" and with the key: playback pauses, the notice's action brings it back.
- [ ] **Step 4:** Run → they fail.
- [ ] **Step 5: Implement.** `deleteSelected` goes through `deleteWithUndo`. The window's `onKeydown` handles the two keys when there is a keyframe in sight, `open`, and the target is the page itself or inside the panel but not one that takes text: the check of `takesSpace`, without its part on Tab. Not while `editedArrivalId` of `selection.svelte.ts` is set: there the person is choosing points of a curve. (The panel already has a `selection` of its own: import the other under another name.) One rule keeps the choice and the graph together: choosing a keyframe sets `graphParamId`.
- [ ] **Step 6: e2e** `'Canc deletes the chosen keyframe, and Annulla brings it back'`, in Tracce and in Grafico.
- [ ] **Step 7:** Tests pass, `svelte-autofixer`. **Commit** `feat: Delete removes the chosen keyframe, with a way back`

### Task 6: A duration with an end (50)

**Files:**

- Modify: `src/lib/state/animation-persistence.ts`, `src/lib/state/animation.svelte.ts` (`setAnimationDurationSec`), `TimelinePanel.svelte`, messages (`timeline_duration_max`: "La durata massima è 10 minuti." / "The longest duration is 10 minutes.")
- Test: `animation-persistence.spec.ts`, `TimelinePanel.svelte.spec.ts`

**Interfaces:** `export const MAX_DURATION_SEC = 600` in `animation-persistence.ts`. `sanitizeDurationSec` does not change: it is also what opens a saved project.

- [ ] **Step 1: Failing tests.** Panel: 100000 and Enter → 600 in the state and in the field, one notice with the text; 600 → no notice; the field has `max="600"`. Persistence: a project saved with 1200 opens with 1200 (passes already: a guard).
- [ ] **Step 2: Implement:** the setter takes the lower of the two; `commitDuration` shows the notice when the number typed is higher.
- [ ] **Step 3:** Tests pass. **Commit** `fix: the timeline lasts at most ten minutes`

### Task 7: Mark and timeline in sight together (4)

**Files:**

- Modify: `src/lib/components/PreviewCanvas.svelte`, `src/routes/(app)/+layout.svelte`, `TimelinePanel.svelte`
- Test: `src/routes/(app)/timeline.e2e.ts`, `src/routes/(app)/rings-selection.e2e.ts`, `src/routes/(app)/tela.e2e.ts`

`preview-presenter.svelte.ts` does not change: it goes on drawing at 600 px and writing that size on the canvas; CSS decides how large it is shown. Its pointer already reads the shown size (`ringUnder`).

- [ ] **Step 1: Failing e2e**
  - `'mark and timeline are in sight together'`, Bettona mark, a keyframe chosen: the page does not scroll in either direction; canvas between header and timeline; the fourth track and `timeline-inspector` inside the window. Width of the canvas at least 260 at 1280×720, 440 at 1440×900, and 600 at 1920×1080.
  - `'the preview does not change size while working'`, 1280×720: same width after choosing a keyframe, Grafico, one more track, 150 % zoom.
  - `'many tracks scroll under the ruler'`: with eight tracks the ruler and the playhead handle stay at the top of the stage while the last track is reached.
  - `'a ring is chosen in a small preview'`: Anelli at 1280×500, a click on the outer ring where it is shown opens that ring.
  - `'the mark is whole on a tablet and on a phone'`: Anelli and Animazione at 820×1180 and 390×844, the canvas is inside the window.
  - `'a tall tela keeps its proportions'`: 9:16 at 1280×720, width / height of the canvas is 9/16 ± 0.01.
- [ ] **Step 2:** Run → they fail.
- [ ] **Step 3: Implement.** `SidebarInset`: `h-svh min-w-0`. `app-canvas`: `p-4`, never lower than 200 px (below that the page scrolls, as today). `PreviewCanvas` fills the space as a size container; the canvas is `min(its drawing width, 100cqw, 100cqh × proportion)` wide, `height: auto`, with the proportion from `telaProportion()`, over the inline size. Body of the timeline: 260 px whatever it shows, with the stage scrolling inside, the ruler and the playhead handle `sticky`, and the inspector always below it. The time of the chosen keyframe stays above the ruler.
- [ ] **Step 4:** Tests pass, together with all the e2e of `(app)`; `svelte-autofixer`. **Commit** `fix: the preview makes room for the timeline`

### Task 8: Documents

- [ ] **Step 1: `docs/adr/0004`,** an update: tracks and playhead are now placed in percent of the lane, the playhead in a lane of its own with the same template, and the graph is one more row that measures itself. The decision stands.
- [ ] **Step 2: `CONCERNS.md`:** the line on fractions in the graph goes; the size of `TimelinePanel.svelte`, if it changed. `TESTING.md`: the new expected numbers.
- [ ] **Step 3: The report:** "Corretti" gains 2, 3, 6, 48, 49, 50, 51 and 4 (PR 2); a note on 5: the mark is no longer cut, the rest is open.
- [ ] **Step 4: Commit** `docs: the timeline measures in shares of its lane`

### Task 9: Gate and delivery

- [ ] **Step 1:** One after the other: `bun run check` (0 errors); server and client together; e2e, which also builds. Before: 515 server, 1115 client, 125 e2e; now those plus the new ones, none skipped. No new lint error in the files touched. `git status` clean after `bun run check` (defect 81).
- [ ] **Step 2:** Look at the built app: `verify/v2.mjs` (`timelineStale`, `graphDrag`, `laptop`, `touchCancel`) and the scripts of this plan. Screenshots in Italian at 1280×720, 1440×900, 820 and 390 px. The video export of the Bettona mark still has the size and the frames that `video.e2e.ts` expects.
- [ ] **Step 3:** Final whole-branch review by one fresh reviewer (opus), then one pass of fixes.
- [ ] **Step 4:** Push `feat/timeline-precisa`; the run on GitHub is green with the expected numbers. Give the user the link and the PR text in Italian.
