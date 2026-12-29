# SVG Import and Curve Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Any SVG shape the app accepts can be edited without stopping the page, a curve stays where the designer puts it, and the import says what it did or why it did not.

**Architecture:** The points editor stops drawing the curve in canvas pixels: it keeps the curve's own coordinates and looks at them through a **frame**, a square saved with the curve's grid options. The import returns a result with a cause instead of `null`. The curve chosen in Tracciati moves next to the chosen ring, in `selection.svelte.ts`.

**Tech Stack:** Svelte 5, paper.js, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/reports/2026-12-29-critica-ui-ux.md`, defects 1, 8, 17, 18, 20, 21, 79 (PR 1 of that list).

**Found before writing this plan** (`main` = `ff93e8c`, built in a throwaway copy; every defect reproduced there):

| What                         | Found                                                                                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, the cause                 | A closed path is stored with its last edge written out (`MCCCCZ`: 5 points for a circle), paper.js joins first and last (4 segments), and `getAnchorSegments` counts the commands. `segments[4]` is undefined |
| 1, in Anelli                 | A closed curve draws there without errors, but the ring goes from the first point to the last: **the closing edge is not drawn**                                                                              |
| 8, the cause                 | `draw` scales a paper group whose transform is applied at once to the points. So every redraw fits the curve again, **and every edit rewrites it in canvas pixels** (20…180 becomes 16…344)                   |
| 8, more than the report says | The same jump comes from choosing another curve and coming back, from a reload, and from "Duplica", which also drops grid and snap                                                                            |
| 8, a hidden effect           | The morph mixes the raw coordinates of the two shapes. With an arrival shape twice as large, a point that should be half way (0.500) is at 0.333. Editing an arrival shape does exactly that to it today      |
| 17, a wrong result           | With a crop mask (usual in files from Illustrator and Figma) the app imports **the crop rectangle**, not the shape. Same with a hidden path, or a white background as large as the page                       |
| 79                           | Confirmed: the text of the file is asked for as an address. `DOMParser` tells an SVG from anything else, and paper.js takes the parsed node with the same result                                              |
| Base curves                  | On none of the 11 does a handle leave the square the editor shows: fitting handles too changes no picture                                                                                                     |

## Decisions (approved by the user on 2026-12-29, all seven as recommended)

1. **Closed shapes** stay closed and can be edited. In a ring they look as they do today, without the closing edge. (Other way: the ring draws it too, which changes every mark already made with a closed shape.) A line in `CONCERNS.md`.
2. **The view is saved with the curve,** as grid and snap are: it survives another section, a reload, Undo and "Duplica". Old curves open as today and are fixed from their next edit. The saved format gains an optional field, no new version. (Other way: it lasts for the visit only.)
3. **A button "Adatta al riquadro"** next to Griglia and Aggancia fits the curve again. It is the only thing that does; points may leave the grid, and Undo puts them back. Disabled while there is nothing to fit.
4. **An SVG with several shapes:** the first usable one is imported and a notice says "Importato 1 tracciato su 3". Crop masks, hidden shapes and a background as large as the page are skipped. (Other way: one curve for each shape, up to a limit.)
5. **A shape with several contours** (a letter with a hole) is refused as today, with a message of its own. (Other way: its first contour is taken.)
6. **The chosen curve is remembered** from one section to another, not after a reload: the same as the chosen ring.
7. **The morph:** new edits no longer distort it. Curves already rewritten, and imported ones with another scale, stay as they are: fixing the morph itself would change the animation of saved marks. A line in `CONCERNS.md`.

**A small consequence:** the middle point of "Crea curva" is smooth from its first edit. Today its handles move together only after the curve has been edited once.

**Out of scope, on purpose:** points from the keyboard (15), focus after a rename (56), new curves brought into view (24), start or arrival in "usata da" (10), adding points and zoom (D), touch interruptions in the editor (6 is PR 2); `stash@{0}`.

## Global Constraints

- **Work in this folder,** on a new branch `feat/import-editor-curve` made from the current one: `PRODUCT.md` and the report are already here, untracked. The user's server on port 5173 shows the changes live; do not stop it.
- **No saved mark changes its picture.** Stored coordinates are never rewritten except where the designer drags.
- Texts in Italian and English, same keys (`messages-parity.spec.ts`). Terms from `CONTEXT.md`.
- Svelte code goes through `svelte-autofixer` until it has nothing to say.
- A defect found on the way: stop, the user decides.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest. Server and client may run together.
- Code, plan and commits in English; PR text in Italian. The user opens and merges the PR.

## Review Focus

1. **A file from Illustrator or Figma with a crop mask:** the shape arrives, not the rectangle. (Task 3)
2. **A library saved before this PR,** with curves edited and snapped: it opens with the same pictures, and nothing is written until an edit. (Task 2)
3. **Undo of the very first drag:** the curve goes back to the same place on the canvas, in one step. (Task 2)
4. **A base curve edited from a ring's panel:** the copy takes the view, and the grid switch does not move it. (Task 2)
5. **A frame that does not hold the curve** (another tab, damaged data): ignored, the curve is fitted. (Task 2)

---

### Task 1: The editor opens every curve

**Files:**

- Modify: `src/lib/components/CurveEditor.svelte`, `messages/it.json`, `messages/en.json`
- Test: `src/lib/components/CurveEditor.svelte.spec.ts`, `src/routes/paths/path-manager.e2e.ts`

- [ ] **Step 0:** `git switch -c feat/import-editor-curve`; commit `PRODUCT.md`, the report and this plan: `docs: product brief, UI/UX review, plan for the curve editor`
- [ ] **Step 1: Failing tests** in the component spec, with

```ts
const CIRCLE: Path = {
	cmds: ['M', 'C', 'C', 'C', 'C', 'Z'],
	crds: [
		10, 50, 10, 27.9, 27.9, 10, 50, 10, 72.1, 10, 90, 27.9, 90, 50, 90, 72.1, 72.1, 90, 50, 90,
		27.9, 90, 10, 72.1, 10, 50
	]
};
```

`'a closed shape can be edited and stays closed'`: drag the top point from (160, 16) to (160, 60) → the last `onchange` has the same `cmds`, and its first and last points are equal. `'a shape that cannot be drawn does not stop the next one'`: mount with `{ cmds: ['M', 'C'], crds: null as never }` → `m.curve_editor_failed()` is visible; then `templatePath = TRIANGLE` → the message is gone and a drag of (160, 88) calls `onchange`.

- [ ] **Step 2: Failing e2e** `'importing a circle leaves the page working'`: collect `pageerror`; import `<svg …><circle cx="50" cy="50" r="40"/></svg>`, click `base-curve-builtin-9`, header starts with "Curva 10"; reload, choose the circle and then `builtin-8`, header starts with "Curva 9"; no `pageerror`.
- [ ] **Step 3:** Run both → the first and the e2e fail with "reading 'handleIn'".
- [ ] **Step 4:** Anchors are `paperPath.segments`: `getAnchorSegments` goes, `isSmooth` is asked of every segment. The effect wraps `draw` in `try`/`catch`: on error clear the project, `console.error`, and show `curve_editor_failed` where `curve_editor_empty` is shown ("Questa curva non si può disegnare" / "This curve can't be drawn").
- [ ] **Step 5:** Same commands → pass. `svelte-autofixer`.
- [ ] **Step 6: Commit** `fix: a closed curve no longer stops the points editor`

### Task 2: The curve stays where it is put

**Files:**

- Create: `src/lib/geometry/editor-frame.ts`, `src/lib/geometry/editor-frame.spec.ts`
- Modify: `src/lib/types.ts`, `src/lib/components/CurveEditor.svelte`, `src/lib/state/stored-shapes.ts`, `src/lib/state/path-library.ts`, `src/lib/state/curve-links.ts` (`createArrivalCurve`), messages
- Test: `CurveEditor.svelte.spec.ts`, `CurveEditorPanel.svelte.spec.ts`, `stored-shapes.spec.ts`, `path-library.duplicate.svelte.spec.ts`, `curve-links.svelte.spec.ts`, `path-manager.e2e.ts`

**Interfaces:**

```ts
// types.ts
/** The square of the curve's own plane that the points editor shows and the grid divides. */
export type Frame = { x: number; y: number; side: number };
export type GridOptions = {
	visible: boolean;
	snap: boolean;
	density: number;
	/** Absent: fitted to the curve. */ frame?: Frame;
};

// editor-frame.ts
type Box = { x: number; y: number; width: number; height: number };
/** The square centred on `curve`; on `withHandles` when a handle would be outside it. */
export function fitFrame(curve: Box, withHandles: Box): Frame;
/** Whether every point is inside, with a tolerance of a millionth of the side. */
export function frameHolds(frame: Frame, points: Pt[]): boolean;

// path-library.ts
export function addCurve(curve: {
	name: string;
	path: Path;
	gridOptions?: GridOptions;
}): PathLibraryEntry;
```

- [ ] **Step 1: Failing unit tests.** `fitFrame({x:20,y:70,width:160,height:30}, same)` → `{x:20, y:5, side:160}`; a handle box inside that square changes nothing; one of `{x:20,y:-100,width:160,height:200}` → `{x:0,y:-100,side:200}`; a 0.5-wide curve gets side 0.5; a point gets side 1. `frameHolds`: on the edge true, one unit out false. `stored-shapes`: a valid `frame` is kept; with `side: 0`, or a value that is not a finite number, only the frame is dropped. `duplicateEntry` and `createArrivalCurve` copy `gridOptions`, as a separate object.
- [ ] **Step 2: Failing component tests,** with a parent that keeps both `templatePath` and `gridOptions`. In the default 320 px editor TRIANGLE is drawn at 1.44: its first point is at (16, 232).
  - `'an edit leaves the other points as they were'`: drag the first point to (60, 200) → `crds.slice(2)` **equals** `[100, 0, 200, 100]`, first point close to `[30.556, 77.778]`.
  - `'the grid switch does not move the curve'`: drag the first point to (100, 232), turn the grid off and on, drag from (100, 232) again → `onchange` is called and only the first point changes.
  - `'Fit fills the frame again'`: after that drag, click `curve-editor-fit` → a drag from (16, …) grabs the first point; the button is disabled before any edit and after the click.
  - `'a frame that does not hold the curve is ignored'`: `frame: {x: 1000, y: 1000, side: 10}` → (16, 232) grabs the first point.
  - The helper `drawn` goes: its two assertions compare with `TRAPEZE.crds` itself.
  - In the panel spec: snap on, drag a point of a base curve → the copy's `gridOptions.frame` is there; the grid switch and a second drag from where the point was left move the same point; one more copy is not made.
- [ ] **Step 3: Failing e2e** `'a snapped curve stays on its grid'`: ARCH as `u1`, snap on, drag the first point inwards; keep a screenshot of the editor's canvas. Equal after: grid off and on; another curve and back; a reload; "Duplica" with the copy chosen. Undo until the drag is gone → `storedPath` equals ARCH and the canvas equals the one before the drag. A library without frames, opened and left: `path-library` in `localStorage` is unchanged.
- [ ] **Step 4: Run** → they fail for the refit.
- [ ] **Step 5: Implement.** In `draw`: `frame = opts.frame && frameHolds(opts.frame, anchors) ? opts.frame : fitFrame(paperPath.bounds, paperPath.handleBounds)`. The group is made with `applyMatrix: false` and one matrix, frame → padded square; the path gets `strokeScaling = false`. The existing `localToGlobal`/`globalToLocal` then do what their comments say, and `fromPaperPath(paperPath)` is in the curve's own coordinates. Before the first `onchange` of a drawing, if the frame in use is not the saved one: `ongridoptionschange?.({ ...opts, frame })`. In that order, so that the panel's copy of a base curve takes it, and inside the drag, so that it is the same undo step. A click without a move writes nothing.
- [ ] **Step 6:** Button `curve-editor-fit` under Aggancia, `curve_editor_fit`: "Adatta al riquadro" / "Fit to frame"; it sends `{ ...gridOptions, frame: undefined }`, disabled without a `frame`.
- [ ] **Step 7:** Tests pass; `curves.e2e.ts` passes unchanged. `svelte-autofixer`.
- [ ] **Step 8: Commit** `fix: the points editor keeps the curve in place and in its own coordinates`

### Task 3: The import says what it did

**Files:**

- Modify: `src/lib/geometry/svg-import.ts`, `src/routes/paths/+page.svelte` (`handleImport`), messages
- Test: `src/lib/geometry/svg-import.svelte.spec.ts`, `src/routes/paths/page.svelte.spec.ts`, `path-manager.e2e.ts`

**Interfaces:**

```ts
export type SvgImportError = 'unreadable' | 'no-path' | 'compound' | 'flat';
export type SvgImport =
	/** `found`: the shapes of the file, the imported one included. */
	{ ok: true; path: Path; found: number } | { ok: false; reason: SvgImportError };
export function importSvgFromString(svgText: string, scope: paper.PaperScope): SvgImport;
export async function importSvg(file: File, scope: paper.PaperScope): Promise<SvgImport>;
```

- [ ] **Step 1: Failing tests,** one for each row (viewBox `0 0 100 100`, `C` = `M0 50 C 20 10, 40 10, 50 50`):

| File                                                         | Expected                    |
| ------------------------------------------------------------ | --------------------------- |
| text, empty, HTML, a cut SVG                                 | `unreadable`                |
| no shapes; only text; `<path d=""/>`                         | `no-path`                   |
| one path with two contours                                   | `compound`                  |
| horizontal line, vertical line, a point                      | `flat`                      |
| `C` and another path                                         | the path of `C`, `found: 2` |
| a flat line, then `C`                                        | `C`, `found: 2`             |
| `C` and a path with two contours                             | `C`, `found: 2`             |
| `C` in a group with a crop mask; the mask set by a CSS class | `C`, `found: 1`             |
| a path with `display="none"`, then `C`                       | `C`, `found: 1`             |
| a rectangle as large as the page, then `C`                   | `C`, `found: 1`             |
| only that rectangle                                          | the rectangle, `found: 1`   |
| a byte order mark and an XML header, then `C`                | `C`, `found: 1`             |

The seven existing tests keep their files and check `ok` and `reason`.

- [ ] **Step 2: Failing page tests:** two paths → the curve is added and the notice is `m.toast_svg_one_of({ count: 2 })`; one path → no notice; `nota.svg` with "ciao" → `m.editor_svg_unreadable({ file: 'nota.svg' })` and nothing added. e2e: importing "una nota privata" makes **no network request** and no `pageerror`.
- [ ] **Step 3: Run** → fail.
- [ ] **Step 4: Implement.** Parse with `DOMParser` (`image/svg+xml`, text without the byte order mark); a `parsererror` or a root that is not `svg` is `unreadable`; give paper.js the node, never the text. Walk the tree in order, skipping `clipMask` and items not `visible`; a `CompoundPath` counts as one shape and is not entered; a path without segments does not count. A shape is flat when its short side is at most a millionth of the long one, or both are 0. The page is the bounds of the root's `clipMask` child, when there is one: a closed path of 4 straight sides with those bounds is a background, dropped if another usable shape exists. No usable shape: `compound`, then `flat`, then `no-path`.
- [ ] **Step 5: Texts.** `editor_svg_invalid` goes.

| Key                     | Italian                                                                                                            | English                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `editor_svg_unreadable` | «{file}» non è un file SVG leggibile.                                                                              | “{file}” is not a readable SVG file.                                                                        |
| `editor_svg_no_path`    | Nessun tracciato in «{file}». Testi, immagini e simboli vanno prima convertiti in tracciati.                       | No path in “{file}”. Convert text, images and symbols to paths first.                                       |
| `editor_svg_compound`   | Il tracciato in «{file}» ha più contorni, come una lettera con un foro. Serve un contorno solo.                    | The path in “{file}” has more than one contour, like a letter with a hole. A single contour is needed.      |
| `editor_svg_flat`       | Il tracciato in «{file}» è un punto, o una linea orizzontale o verticale. Serve una forma con larghezza e altezza. | The path in “{file}” is a point, or a horizontal or vertical line. A shape with width and height is needed. |
| `toast_svg_one_of`      | Importato 1 tracciato su {count}: una curva è un tracciato solo.                                                   | Imported 1 path of {count}: a curve is a single path.                                                       |

- [ ] **Step 6:** Tests pass. **Commit** `fix: the SVG import takes the right shape and says what it left out`

### Task 4: The list does what it says

**Files:**

- Modify: `src/lib/components/CustomCurveItem.svelte`, `src/lib/state/selection.svelte.ts`, `src/routes/paths/+page.svelte`
- Test: `CustomCurveItem.svelte.spec.ts`, `page.svelte.spec.ts`, `path-manager.e2e.ts`

**Interfaces:** `selection.curveId: string | null`, "the curve chosen in Tracciati"; plain state like the rest of that object. It replaces `selectedId` of the page.

- [ ] **Step 1: Failing tests.** `'Escape leaves the name as it was'`: open the rename, type "SCARTATO", Escape → the field is gone and the entry's name has not changed; Enter and leaving the field still save, once. `'duplicating chooses the copy'`: `onselect` is called with the id of the new entry. Page: choose `builtin-8`, unmount, render again → the header is still "Curve 9"; the chosen curve deleted in the meantime → "Curve 1". The page spec sets `selection.curveId = null` in its `beforeEach`.
- [ ] **Step 2: Failing e2e:** choose "Curva 9", go to Anelli and back → "Curva 9"; change language → still that one.
- [ ] **Step 3: Implement.** `commitRename` returns at once when `renaming` is already false: the browser fires `blur` when the field is taken away. The copy button calls `onselect(duplicateEntry(entry).id)`.
- [ ] **Step 4:** Tests pass, `svelte-autofixer`. **Commit** `fix: Escape cancels a rename, a copy is chosen, the chosen curve is remembered`

### Task 5: Documents

- [ ] **Step 1: `CONTEXT.md`:** in "Curve", its grid options hold the **Frame**; the line on the Path codec says the editor keeps the curve's own coordinates.
- [ ] **Step 2: `CONCERNS.md`,** two new lines under "A person can notice": the closing edge of a closed curve is not drawn in a ring (`bend.ts`, `getSegments`); the morph mixes raw coordinates, so two curves of different scale do not meet half way (`path-morph.ts`). The size of `CurveEditor.svelte` and its tests: correct the sentence.
- [ ] **Step 3: The report:** under the title, "Corretti: 1, 8, 17, 18, 20, 21, 79 (PR 1)". `TESTING.md`: the new expected numbers.
- [ ] **Step 4: Commit** `docs: frame of the points editor, known limits of closed curves and morph`

### Task 6: Gate and delivery

- [ ] **Step 1:** One after the other: `bun run check` (0 errors); server and client together; `bunx vite build`; e2e. Before: 508 server, 1043 client, 117 e2e; now those plus the new ones, none skipped. No new lint error in the files touched. After `bun run check` the language file may be rewritten (defect 81): `git status` must be clean.
- [ ] **Step 2:** Look at the built app with the scripts of the review (`v1`, `v2` `circleAgain`, `v4` `editorRefit`, `duplicateCustom`, `selectionLost`) and with one SVG that has a crop mask: screenshots, in Italian and at 390 px.
- [ ] **Step 3:** Final whole-branch review by one fresh reviewer (opus), then one pass of fixes.
- [ ] **Step 4:** Push `feat/import-editor-curve`; the run on GitHub is green with the expected numbers. Give the user the link and the PR text in Italian.
