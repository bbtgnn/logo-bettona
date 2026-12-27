# C5 · Pattern: mattoni, esagoni, avanzate, SVG Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pattern gets its three arrangements (Griglia, Mattoni, Esagoni) and its `[A▸]` controls: separate vertical spacing, row shift, mark rotation, pattern rotation, offset X / Y. The SVG is cut at the tela's edges.

**Architecture:**
- **Geometry:** `patternOffsets` stays the single place that decides where the marks go. It learns arrangements, row shift, offset and rotation, and returns every mark that shows inside the tela.
- **Rotation of the marks:** `repeatMark` turns the shared symbol once, so the cost per frame does not change.
- **SVG clip:** a paper clipping group around the drawing, only when something crosses the edge. No separate SVG generator: the roadmap's `pattern-svg.ts` is not needed since C4.
- **Store:** `layout.pattern` gains the new fields; the save goes to version 3.
- **UI:** `PatternPanel` gets the "Disposizione" buttons and a closed "Avanzate" part.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#3 Composizione — Layout"; §5 rules 1, 2, 5). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → C5 (verification: "esagoni sfalsati di mezzo passo; SVG vettoriale e leggero").

**Measured before writing this plan** (throwaway test, Bettona mark, 10 % / 0 %, 9:16, 1× screen, whole frame):

| Arrangement | Rotation | Marks | Time per frame |
| --- | --- | --- | --- |
| Griglia | 0° | 209 | 3.2 ms |
| Esagoni | 0° | 221 | 2.8 ms |
| Esagoni | 30° | 253 | 3.2 ms |
| Griglia | 45° | 229 | 2.8 ms |

The clip was checked too: paper exports the group as `<clipPath>` + `<use>`, and the marks stop at the sheet.

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed.
- **Wireframe order:** `Disposizione [Griglia | Mattoni | Esagoni]`, `Dimensione marchi`, `Spaziatura`, then `[A▸]`: `Spaziatura orizz. / vert. separate`, `Sfalsamento righe`, `Rotazione marchi`, `Rotazione pattern`, `Spostamento X / Y`.
- **Rule 5:** everything saves itself. **Rule 1:** every change is one undo step (`createPersisted` does both).
- **Rule 2:** Anelli never shows the pattern.
- **One writer** of the visible canvas at a time (`.planning/codebase/CONCERNS.md`).
- **Same look:** a C4 save looks exactly as before.
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`.
- **Out of scope:** animating the pattern's parameters (the spec's "Anima parametro" list has none); Zone audio's resting size (A2); video size (A5).
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **Disposizione:**
   - Griglia: as today;
   - Mattoni: one row in two is shifted by half a step;
   - Esagoni: shifted by half a step, with the rows closer together, so each mark has six neighbours at the same distance.
2. **Spaziatura separate = a checkbox** under Avanzate. Off: "Spaziatura" rules both directions. On: "Spaziatura" becomes "Spaziatura orizzontale", and "Spaziatura verticale" appears under the checkbox, starting from the same value. Off again: vertical follows horizontal.
3. **Sfalsamento righe only in Mattoni**, 0–100 % of the step, starts at 50 %. In Griglia it would turn the grid into bricks, and in Esagoni it would break the equal distances. The value is kept when the arrangement changes.
4. **Rotations, 0–360° like the kaleidoscope's:**
   - Rotazione marchi turns each mark in its place;
   - Rotazione pattern turns the whole pattern, marks included, around the centre of the tela, like a sheet of paper. To turn only the grid, give the marks the opposite rotation.
5. **Spostamento X / Y = share of the distance between two marks**, −50…+50 %, along the pattern's own directions (in Singolo it is a share of the tela). The pattern repeats, so this covers every position, and it does not change with the mark size. 50 / 50 puts the centre of the tela between four marks.
6. **The SVG is cut at the edges in Singolo too**, when the mark goes past the tela (size over 100 %, or offset). A drawing that stays inside gets no clip, so its SVG is as clean as today.
7. **Avanzate opens by itself** when one of its values is not the starting one, as "Spostamento X / Y" does in Singolo.
8. **Saved data goes to version 3**, with a backup: a C4 save becomes Griglia with every new control at its starting value. A tab still open on the C4 version stops saving and asks to be reloaded.

## Review Focus

1. **C4 save.** `bettona-layout` `{"$version":2,…pattern:{size:0.4,spacing:0}}` → Griglia, 40 / 0, same picture as before, raw value in `bettona-backup:bettona-layout:v2`.
2. **No holes at the edges** in any combination of rotation, offset, row shift and tela, and no jump of marks at the edges while a slider moves.
3. **Rotated marks at the edge.** Mark rotation 45° on a square-looking mark: its corner may show when its unrotated box would not.
4. **SVG = PNG** with clip, rotation and transparent background; Singolo at 50 % has no `<clipPath>`.
5. **Typed values out of range:** rotation −15 → 345, 400 → 40, 360 stays 360; row shift 150 → 100; offset 80 → 50; vertical spacing 900 → 200.

---

### Task 1: Arrangements, shift, offset and rotation in the geometry

**Files:**
- Modify: `src/lib/geometry/pattern.ts`, `src/lib/geometry/pattern.spec.ts`
- Modify: `src/lib/geometry/repeat-mark.ts`, `src/lib/geometry/repeat-mark.svelte.spec.ts`

**Interfaces:**
- Produces (`pattern.ts`):
  - `type Arrangement = 'grid' | 'bricks' | 'hexagons'`
  - `type PatternParams = { arrangement: Arrangement; size: number; spacing: number; spacingY: number | null; rowShift: number; markRotation: number; rotation: number; offsetX: number; offsetY: number }` — `spacing` is horizontal, and vertical too while `spacingY` is null; angles in degrees; `rowShift`, `offsetX`, `offsetY` are shares of the step
  - `const DEFAULT_PATTERN: PatternParams` = grid, 0.25, 0.1, null, 0.5, 0, 0, 0, 0 (moves here from `layout.svelte.ts`)
  - `clampRowShift(n: number): number` → 0…1, not finite → 0.5
  - `wrapAngle(n: number): number` → 0…360; 360 stays 360, other values outside wrap, not finite → 0
  - `patternOffsets(frame, params): { x: number; y: number }[]` (same signature)
  - `patternTurn(params: PatternParams): number` → `rotation + markRotation`
- Produces (`repeat-mark.ts`): `repeatMark(scope, offsets, turn = 0): void` — `turn` in degrees, clockwise, around the drawing's own centre

- [ ] **Step 1: Write the failing tests** (`const at = (p: Partial<PatternParams>) => ({ ...DEFAULT_PATTERN, ...p })`; the C4 cases stay, called through `at`)

```ts
const STEP = 165; // 25 % of 600 plus 10 %
const near = (o: Offset[], x: number, y: number) =>
	o.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-6);

it('Mattoni shifts one row in two by half a step', () => {
	const o = patternOffsets(SQUARE, at({ arrangement: 'bricks' }));
	expect(near(o, 0, 0)).toBe(true);
	expect(near(o, STEP / 2, STEP) && near(o, -STEP / 2, STEP)).toBe(true);
	expect(near(o, 0, 2 * STEP)).toBe(true);
});

it('Mattoni takes another row shift; Griglia and Esagoni ignore it', () => {
	expect(near(patternOffsets(SQUARE, at({ arrangement: 'bricks', rowShift: 0.25 })), STEP / 4, STEP)).toBe(true);
	for (const arrangement of ['grid', 'hexagons'] as const) {
		expect(patternOffsets(SQUARE, at({ arrangement, rowShift: 0.25 }))).toEqual(
			patternOffsets(SQUARE, at({ arrangement }))
		);
	}
});

it('Esagoni gives each mark six neighbours at the same distance', () => {
	const o = patternOffsets(SQUARE, at({ arrangement: 'hexagons' }));
	const distances = o.map((p) => Math.hypot(p.x, p.y)).sort((a, b) => a - b);
	expect(distances.slice(1, 7).every((d) => Math.abs(d - STEP) < 1e-6)).toBe(true);
	expect(distances[7]).toBeGreaterThan(STEP * 1.5);
});

it('the vertical spacing can differ', () => {
	const o = patternOffsets(SQUARE, at({ spacingY: 1 }));
	expect(near(o, STEP, 0) && near(o, 0, 300)).toBe(true);
	expect(near(o, 0, STEP)).toBe(false);
});

it('an offset of half a step puts the centre between four marks', () => {
	const o = patternOffsets(SQUARE, at({ offsetX: 0.5, offsetY: 0.5 }));
	expect(o).toHaveLength(16);
	for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
		expect(near(o, (x * STEP) / 2, (y * STEP) / 2)).toBe(true);
	}
});

it('rotation turns the grid clockwise around the centre', () => {
	const o = patternOffsets(SQUARE, at({ rotation: 30 }));
	expect(near(o, STEP * Math.cos(Math.PI / 6), STEP * Math.sin(Math.PI / 6))).toBe(true);
});

it('clamps row shift and wraps angles', () => {
	expect([-1, 1.5, Number.NaN, 0.3].map(clampRowShift)).toEqual([0, 1, 0.5, 0.3]);
	expect([-15, 400, 360, 0, Number.NaN].map(wrapAngle)).toEqual([345, 40, 360, 0, 0]);
});
```

- `'returns every mark that shows, and no other'` — for each arrangement × rotation [0, 17, 45, 90, 200] × markRotation [0, 45] × offset [0, (0.3, −0.5)] × frame [600×600, 338×600, 600×338] × size [0.1, 0.4], compare with a brute-force list: rows and columns −80…80 placed by the same formula, kept when the mark's rotated square overlaps the frame. Same number of marks, and every brute-force mark is found.
- `repeat-mark.svelte.spec.ts`, `'turns every copy in its place'`: the 100×40 drawing with `turn` 90 at two offsets → centres unchanged, each 40×100.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/geometry/pattern.spec.ts src/lib/geometry/repeat-mark.svelte.spec.ts`. Expected: FAIL.

- [ ] **Step 3: Implement**

In the pattern's own axes, mark `(row r, column k)` is at `u = (k + offsetX + shift(r)) · stepX`, `v = (r + offsetY) · stepY`, then turned by `rotation` around the centre:

- `side = min(w, h) · size`; `stepX = side · (1 + spacing)`; `stepY = side · (1 + (spacingY ?? spacing))`, times `√3 / 2` in Esagoni;
- `shift(r)` for odd `r`: 0 in Griglia, `rowShift` in Mattoni, 0.5 in Esagoni; 0 for even `r`;
- a mark shows when `|x| < w/2 + half` and `|y| < h/2 + half`, with `half = side/2 · (|cos t| + |sin t|)`, `t = patternTurn` (half the box of a turned square). Take 1e-6 off both limits, so a mark that only touches the edge is left out;
- rows and columns to try: the frame grown by `half`, turned back into the pattern's axes (`Lx = W|cos| + H|sin|`, `Ly = W|sin| + H|cos|`).

`repeatMark`: `mark.rotate(turn)` before the symbol is defined.

- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** — `git add src/lib/geometry && git commit -m "feat(c5): bricks, hexagons, shift, offset and rotation in the pattern geometry"`

### Task 2: The new fields in the layout store

**Files:**
- Modify: `src/lib/state/layout.svelte.ts`, `src/lib/state/layout.svelte.spec.ts`

**Interfaces:**
- Consumes: Task 1; `clampOffset`, `clampSize` (`placement.ts`).
- Produces: store version 3; setters `setPatternArrangement(a: Arrangement)` (ignores an unknown one), `setPatternSpacingY(n: number | null)`, `setPatternRowShift(n)`, `setPatternMarkRotation(n)`, `setPatternRotation(n)`, `setPatternOffsetX(n)`, `setPatternOffsetY(n)`.

- [ ] **Step 1: Write the failing tests**
- `'keeps a C4 save, adds the arrangement and backs it up'`: version 2, `pattern: { size: 0.4, spacing: 0 }` → `{ ...DEFAULT_PATTERN, size: 0.4, spacing: 0 }`; after `flushSync()` stored `$version` 3 and `bettona-backup:<key>:v2` = raw string.
- The C3 case (version 1) still passes, with version 3.
- `'normalizes each field on its own'`: `pattern: { arrangement: 'zigzag', size: 9, spacing: 'x', spacingY: 'x', rowShift: 4, markRotation: -15, rotation: 400, offsetX: 3, offsetY: null }` → `{ grid, 2, 0.1, null, 1, 345, 40, 0.5, 0 }`.
- `'keeps a saved pattern'`: a full pattern with every field different from the starting one comes back equal.
- Setters: each clamps as in Review Focus 5; `setPatternArrangement('zigzag' as Arrangement)` changes nothing; `setPatternSpacingY(null)` stores null.
- `'an arrangement change is one undo step'`.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/state/layout.svelte.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement as in Interfaces.**
- [ ] **Step 4: Run** the same command, then `bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** — `git add src/lib/state/layout.svelte.ts src/lib/state/layout.svelte.spec.ts && git commit -m "feat(c5): the layout store holds arrangement and advanced pattern values"`

### Task 3: Canvas, PNG, video, and the SVG clip

**Files:**
- Create: `src/lib/geometry/clip-to-view.ts`, `src/lib/geometry/clip-to-view.svelte.spec.ts`
- Modify: `src/lib/components/preview-presenter.svelte.ts`, `src/lib/components/preview-presenter.export.svelte.spec.ts`, `src/lib/components/preview-presenter.views.svelte.spec.ts`, `src/lib/components/fixtures/pixels.ts`
- Modify (comments only, deferred from C4): `src/lib/geometry/placement.ts:4`, `src/lib/geometry/render-pipeline.ts:44` → "Where a flat layout puts the mark (Singolo's placement, or Pattern's central mark)"

**Interfaces:**
- Consumes: `patternOffsets`, `patternTurn`, `repeatMark(scope, offsets, turn)` (Task 1); `layout.pattern` (Task 2).
- Produces:
  - `clipToView(scope: paper.PaperScope): void` — wraps the active layer's items in a clipping group as large as the view, only when their bounds go past it
  - `fixtures/pixels.ts`: `movedBy(image: ImageData, dx: number, dy: number): boolean` (equals itself moved by that much, same 1-in-1000 rule), used by `repeatsEvery`; `samePicture(a: ImageData, b: ImageData): boolean`, same rule

- [ ] **Step 1: Write the failing tests**
- `clip-to-view.svelte.spec.ts`: a circle inside the view → no change, no `<clipPath>`; two circles, one across the edge → 1 `<clipPath>` holding a `<path>` (not a `<use>`: the clip shape must come first in the group), and in the rendered SVG a pixel past the view's edge is transparent when the root is drawn with `overflow: visible`.
- Export spec, spacing 20 % so that half a step is a whole number of pixels (324 / 2 = 162 on 1080):
  - `'Mattoni PNG repeats by half a step across and one row down'`: `movedBy(png, 162, 324)` true, `movedBy(png, 0, 324)` false;
  - `'Esagoni SVG and PNG are the same picture'`: rotation 30, mark rotation 20, offset 0.3 / −0.2, no background: the SVG drawn at 1080 px and the PNG are `samePicture`; 1 `<clipPath>`, 1 `<symbol>`;
  - `'Singolo inside the tela exports no clip'` at 50 %; at 150 % there is 1 `<clipPath>` and SVG = PNG.
- Views spec:
  - `'the advanced values reach the canvas'`: for each of arrangement, spacingY, rowShift (in Mattoni), markRotation, rotation, offsetX, offsetY, changing it alone changes the canvas in Composizione and leaves Anelli as it was.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/geometry/clip-to-view.svelte.spec.ts src/lib/components/preview-presenter`. Expected: the new cases FAIL.
- [ ] **Step 3: Implement.** `drawFlat` passes `patternTurn(layout.pattern)` to `repeatMark`. `exportSvg` calls `clipToView(off)` after `drawFlat` and before the background, which stays outside the clip. In `clipToView`, take the children off the layer *before* creating the clip rectangle: a new path joins the active layer by itself, and would end up last instead of first.
- [ ] **Step 4: Run** `bunx vitest --run src/lib/components src/lib/geometry`, then `bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** — `git add src/lib/geometry src/lib/components && git commit -m "feat(c5): advanced pattern in canvas and exports; SVG cut at the tela's edges"`

### Task 4: The panel

**Files:**
- Create: `src/lib/components/PanelDisclosure.svelte`, `src/lib/percent.ts`
- Modify: `src/lib/components/PatternPanel.svelte`, `src/lib/components/PatternPanel.svelte.spec.ts`
- Modify: `src/lib/components/SinglePanel.svelte`, `src/lib/components/KaleidoscopePanel.svelte` (use the two shared pieces; no visible change), `messages/it.json`, `messages/en.json`

**Interfaces:**
- Consumes: Task 2 setters; `DEFAULT_PATTERN`; `SliderField`.
- Produces:
  - `PanelDisclosure` props `{ label: string; testid: string; open?: boolean (bindable); children: Snippet }` — the closed `[A▸]` part now copied in `SinglePanel` and `KaleidoscopePanel`
  - `percent(share: number): number` = `Math.round(share * 100)`
  - testids: `pattern-arrangement-grid|bricks|hexagons`, `pattern-advanced-toggle`, `pattern-spacing-separate`, `pattern-spacing-y`, `pattern-row-shift`, `pattern-mark-rotation`, `pattern-rotation`, `pattern-offset-x`, `pattern-offset-y`
- Messages (rename `layout_kaleido_advanced` → `layout_advanced`, `layout_single_offset_x|y` → `layout_offset_x|y`, now shared):

| Key | it | en |
| --- | --- | --- |
| `layout_pattern_arrangement` | Disposizione | Arrangement |
| `layout_pattern_grid` | Griglia | Grid |
| `layout_pattern_bricks` | Mattoni | Bricks |
| `layout_pattern_hexagons` | Esagoni | Hexagons |
| `layout_pattern_spacing_x` | Spaziatura orizzontale | Horizontal spacing |
| `layout_pattern_spacing_y` | Spaziatura verticale | Vertical spacing |
| `layout_pattern_spacing_separate` | Spaziatura orizz. / vert. separate | Separate horizontal / vertical spacing |
| `layout_pattern_row_shift` | Sfalsamento righe | Row shift |
| `layout_pattern_mark_rotation` | Rotazione marchi | Mark rotation |
| `layout_pattern_rotation` | Rotazione pattern | Pattern rotation |

- [ ] **Step 1: Write the failing tests** (`PatternPanel.svelte.spec.ts`)
- the arrangement buttons are Grid, Bricks, Hexagons; clicking Hexagons sets it, with `aria-pressed`;
- Avanzate is closed with the starting values (`pattern-rotation-input` not visible) and open at mount with `rotation: 30`;
- Row shift is there only in Bricks, and its value survives Bricks → Grid → Bricks;
- the checkbox: on → the label "Horizontal spacing" and a vertical slider with the same value; vertical 50 leaves horizontal alone; off → `spacingY` is null and the label is "Spacing" again;
- each slider writes its field, with the limits of Review Focus 5;
- labels in Italian.
- The existing `SinglePanel` and `KaleidoscopePanel` specs pass unchanged.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/components/PatternPanel.svelte.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Arrangement buttons `size="sm"` like Modo. Order inside Avanzate as in the wireframe. Run `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` on the four components until clean.
- [ ] **Step 4: Run** `bunx vitest --run src/lib/components src/lib/messages-parity.spec.ts "src/routes/(app)"`, then `bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** — `git add src/lib/components src/lib/percent.ts messages && git commit -m "feat(c5): arrangement and advanced controls in the Pattern panel"`

### Task 5: End-to-end

**Files:**
- Modify: `src/routes/(app)/layout.e2e.ts` (its `repeatsEvery` becomes `movedBy(page, url, dx, dy)`)

- [ ] **Step 1: Write the e2e cases**
1. **`'a C4 pattern opens unchanged; Esagoni exports a clipped SVG'`**: seed version 2, 25 / 10 → Griglia pressed, Avanzate closed, PNG repeats every 297 px as in C4. Click Esagoni: PNG moved by (297, 0) is equal, SVG has 1 `<clipPath` and more than 1 `<use`.
2. **`'advanced values survive a reload with their part open, and are undone'`**: Mattoni, open Avanzate, row shift 25, pattern rotation 30, reload → Avanzate open with 25 and 30; rotation 60, Cmd/Ctrl+Z → 30.
3. **`'a turned pattern plays'`**: Bettona mark, Esagoni, rotation 30, Play → the canvas changes; Anelli shows one mark, not turned (same picture as before choosing Pattern).

- [ ] **Step 2: Run** `bunx playwright test "routes/\(app\)/layout\.e2e"`. Expected: PASS.
- [ ] **Step 3: Full gate** — `bun run check`, then `bunx vitest --run`, then `bunx playwright test --fully-parallel` (never at the same time as the unit tests). Expected: 0 errors, everything green.
- [ ] **Step 4: Browser check** — IT and EN, 2× screen: the three arrangements, each advanced control dragged to its ends, rotated Esagoni on 9:16 with Play, the SVG opened outside the app; console clean.
- [ ] **Step 5: Commit** — `git add "src/routes/(app)/layout.e2e.ts" && git commit -m "test(c5): e2e for arrangements and advanced pattern"`
