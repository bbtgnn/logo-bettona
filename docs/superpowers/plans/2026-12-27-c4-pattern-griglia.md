# C4 · Pattern: griglia Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pattern is the third Layout: the mark repeats in a regular grid up to the edges of the tela, with "Dimensione marchi" and "Spaziatura". It is the same in canvas, PNG, SVG and video; in Animazione every mark moves together.

**Architecture:**
- **One mark, repeated:** the pipeline draws one mark (as in Singolo, with the pattern's size and no offset). Then `repeatMark` turns it into a paper symbol and places it at each cell. So the pattern is a *flat* drawing: the same effect that paints Singolo paints it, and the canvas gets no third writer.
- **Geometry:** `patternOffsets` (pure) gives the cells: one mark at the centre of the tela, the others around it at a constant step.
- **Store:** `layout` gains `pattern: { size, spacing }` and the mode `'pattern'`; the save goes to version 2.
- **UI:** `LayoutModeSwitch` gets the third button and shows the new `PatternPanel`.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#3 Composizione — Layout"; §5 rules 1, 2, 5; §8 "Pattern in Animazione: tutti i marchi si muovono insieme"). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → C4 (verification: "griglia regolare fino ai bordi; PNG = canvas; Play anima tutti").

**Measured before writing this plan** (throwaway test, 4 rings × 8 copies, 2× screen, step equal to the mark size):

| Mark size | Tela | Marks | Script time per frame |
| --- | --- | --- | --- |
| 25 % | 1:1 | 25 | 1.2 ms |
| 10 % | 1:1 | 121 | 2.9 ms |
| 10 % | 9:16 | 209 | 3.7 ms |
| 5 % | 9:16 | 777 | 9.2 ms |

Drawing the single mark alone takes 1.0 ms. The SVG of 25 marks came out at 10 kB: one `<symbol>`, 25 `<use>`; it looked the same as the canvas.

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed (three layouts Singolo / Pattern / Caleidoscopio).
- **Wireframe order:** `Modo [ Singolo | Pattern | Caleidoscopio ]`; Pattern: `Dimensione marchi … 25 %`, `Spaziatura … 10 %`. Only the chosen mode's panel is shown.
- **Rule 5:** the pattern saves itself. **Rule 1:** every change is one undo step (`createPersisted` does both).
- **Rule 2:** Anelli = the still mark "senza layout": it never shows the pattern.
- **One writer:** exactly one effect writes the visible canvas at a time (`.planning/codebase/CONCERNS.md`, "Single-writer canvas arbitration").
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`.
- **Out of scope (C5):** Mattoni, Esagoni, the "Disposizione" choice, every `[A▸]` control of Pattern, the clip of the SVG at the tela's edges.
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **Dimensione marchi = longest side of a mark as a share of the tela's short side**, as in Singolo. Starts at 25 %. Slider 10–100 %, typed up to 200 %. It is its own value: changing it does not change the Singolo size.
2. **Spaziatura = empty space between two marks, as a share of the mark's size.** Starts at 10 %. Slider 0–100 %, typed up to 200 %; no negative values. Changing the mark size therefore enlarges or shrinks the whole pattern, and its look stays the same.
3. **The grid starts from the centre.** One mark is centred in the tela, the others repeat around it with the same step across and down; the edges cut the last ones. Step = size × (1 + spacing).
4. **SVG works already in C4**, vectorial and light, because the drawing method gives it for free. In C5 the SVG part shrinks to the clip at the edges: until then the marks cut by the edge continue past the sheet when the file is opened in Illustrator (in a browser they look cut).
5. **No "Disposizione" row yet:** with only Griglia it would be a choice of one. It comes in C5 with Mattoni and Esagoni.
6. **Saved data goes to version 2.** The C3 save is kept as it is (mode, Singolo), with a backup, and gains the pattern's starting values. A tab still open on the C3 version stops saving and shows the "reload" notice, instead of dropping the pattern.
7. **Undo is suspended while a video records** (deferred from C3). Today Cmd/Ctrl+Z can change the layout or the tela in the middle of a recording, and a third mode makes that easier to hit. Same rule as during playback.

## Review Focus

1. **Empty mark.** No rings, mode Pattern → canvas with only the background, no error; Esporta SVG does nothing, as in Singolo.
2. **C3 save.** `bettona-layout` `{"$version":1,"data":{mode:"kaleidoscope",single:{…}}}` → still Caleidoscopio, same Singolo values, pattern 25 % / 10 %, raw value in `bettona-backup:bettona-layout:v1`.
3. **Many marks.** 10 % / 0 % on 9:16 (209 marks) with Play on → the canvas keeps moving; no leftover marks after returning to Singolo or Anelli.
4. **Typed values out of range.** Size 5 → 10, 300 → 200; spacing −10 → 0, 900 → 200.
5. **Going through the modes.** Pattern → Caleidoscopio → Pattern on a 2× screen → full sharpness and the right canvas box (the kaleidoscope resizes the canvas behind paper's back).

---

### Task 1: Pattern geometry

**Files:**
- Create: `src/lib/geometry/pattern.ts`, `src/lib/geometry/pattern.spec.ts` (node)
- Create: `src/lib/geometry/repeat-mark.ts`, `src/lib/geometry/repeat-mark.svelte.spec.ts` (browser)

**Interfaces:**
- Consumes: nothing new.
- Produces (`pattern.ts`, pure, no paper import):
  - `type PatternParams = { size: number; spacing: number }`
  - `const SPACING_MAX = 2`, `const SPACING_SLIDER_MAX = 1`
  - `clampSpacing(n: number): number` → 0…`SPACING_MAX`; not finite → 0
  - `patternOffsets(frame: { width: number; height: number }, params: PatternParams): { x: number; y: number }[]` — offsets of each mark from the centre of the frame, row by row
- Produces (`repeat-mark.ts`):
  - `repeatMark(scope: paper.PaperScope, offsets: { x: number; y: number }[]): void`

- [ ] **Step 1: Write the failing tests**

`pattern.spec.ts`:

```ts
const columns = (o: { x: number }[]) => [...new Set(o.map((p) => p.x))].sort((a, b) => a - b);
const rows = (o: { y: number }[]) => [...new Set(o.map((p) => p.y))].sort((a, b) => a - b);

it('repeats around the centre at a constant step', () => {
	const o = patternOffsets({ width: 600, height: 600 }, { size: 0.25, spacing: 0.1 });
	expect(o).toHaveLength(25);
	expect(columns(o).map(Math.round)).toEqual([-330, -165, 0, 165, 330]);
	expect(rows(o).map(Math.round)).toEqual([-330, -165, 0, 165, 330]);
});

it('fills the long side with the step of the short side', () => {
	const o = patternOffsets({ width: 338, height: 600 }, { size: 0.1, spacing: 0 });
	expect(columns(o)).toHaveLength(11);
	expect(rows(o)).toHaveLength(19);
});

it('leaves no gap at the edges', () => {
	for (const size of [0.1, 0.33, 0.5, 0.9]) {
		for (const spacing of [0, 0.1, 1]) {
			const side = 600 * size;
			const last = Math.max(...patternOffsets({ width: 600, height: 600 }, { size, spacing }).map((p) => p.x));
			// The next mark would start past the edge.
			expect(last + side * (1 + spacing) - side / 2).toBeGreaterThanOrEqual(300 - 1e-6);
		}
	}
});

it('is a single mark when the next ones fall outside', () => {
	expect(patternOffsets({ width: 600, height: 600 }, { size: 1, spacing: 0 })).toEqual([{ x: 0, y: 0 }]);
	expect(patternOffsets({ width: 600, height: 600 }, { size: 2, spacing: 2 })).toHaveLength(1);
});

it('clamps the spacing', () => {
	expect([clampSpacing(-0.1), clampSpacing(9), clampSpacing(NaN), clampSpacing(0.3)]).toEqual([0, 2, 0, 0.3]);
});
```

`toEqual([{ x: 0, y: 0 }])` fails on `-0`: build the offsets without producing it.

`repeat-mark.svelte.spec.ts` (scope setup as in `render-pipeline.svelte.spec.ts`), with a layer holding a 100×40 red rectangle and a 20×20 blue one inside it, both centred at (300, 300):

- `'places the whole drawing at every offset'`: after `repeatMark(scope, [{x:-150,y:0},{x:0,y:0},{x:0,y:150}])` the active layer has 3 children; their `bounds.center` are (150,300), (300,300), (300,450) and each is 100×40.
- `'shares one symbol'`: `exportSVG({asString:true})` has 1 `<symbol`, 3 `<use` and exactly 2 `<path`/`<rect` shapes.
- `'does nothing on an empty drawing'`: on an empty layer, `repeatMark(scope, [{x:0,y:0}])` leaves 0 children.

- [ ] **Step 2: Run them to see them fail**

Run: `bunx vitest --run src/lib/geometry/pattern.spec.ts src/lib/geometry/repeat-mark.svelte.spec.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`patternOffsets`: `side = min(width, height) × size`, `step = side × (1 + spacing)`. Marks on each side of the centre along a length L: `max(0, ceil((L/2 + side/2) / step) − 1)`, i.e. only the marks that show at least a sliver.

`repeatMark`: `scope.activate()`; group the active layer's children; `new paper.SymbolDefinition(group, true)` (`true` = keep its coordinates, so a mark placed at an offset is the drawing moved by it); `place` one per offset; `scope.view.update()`.

- [ ] **Step 4: Run them to see them pass**

Run: same as Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/geometry/pattern.ts src/lib/geometry/pattern.spec.ts src/lib/geometry/repeat-mark.ts src/lib/geometry/repeat-mark.svelte.spec.ts
git commit -m "feat(c4): grid geometry and the repeated mark"
```

### Task 2: Pattern in the layout store

**Files:**
- Modify: `src/lib/state/layout.svelte.ts`, `src/lib/state/layout.svelte.spec.ts`

**Interfaces:**
- Consumes: `PatternParams`, `clampSpacing` (Task 1); `clampSize`, `Placement` (`placement.ts`).
- Produces:
  - `type LayoutMode = 'single' | 'pattern' | 'kaleidoscope'`
  - `type LayoutState = { mode: LayoutMode; single: Placement; pattern: PatternParams }`
  - starting pattern `{ size: 0.25, spacing: 0.1 }`, also the fallback of each missing or invalid field
  - `setPatternSize(n: number): void`, `setPatternSpacing(n: number): void`
  - `layoutPlacement(): Placement` — replaces `singlePlacement()`: in Pattern `{ size: pattern.size, offsetX: 0, offsetY: 0 }`, otherwise a copy of `single`
  - store version 2; no migration step (normalize adds the pattern)

- [ ] **Step 1: Write the failing tests**

- `'keeps a C3 save, adds the pattern and backs it up'`: store `{"$version":1,"data":{"mode":"kaleidoscope","single":{"size":0.5,"offsetX":0.1,"offsetY":0}}}` under a fresh key, create the store → mode `kaleidoscope`, single unchanged, pattern `{size:0.25, spacing:0.1}`; after `flushSync()` the stored `$version` is 2 and `localStorage['bettona-backup:<key>:v1']` is the raw string.
- `'normalizes each field on its own'` (existing): use `mode: 'mosaic'` as the unknown mode, add `pattern: { size: 9, spacing: 'x' }` → `{ size: 2, spacing: 0.1 }`.
- `'keeps a saved pattern'`: `{mode:'pattern', pattern:{size:0.4, spacing:0}}` normalizes to the same mode and pattern.
- `'setters clamp …'` (existing): add `setPatternSize(0.05)` → 0.1, `setPatternSpacing(-1)` → 0, `setPatternSpacing(9)` → 2.
- `'the pattern has its own size and no offset'`: single `{0.8, 0.2, 0.1}`, pattern size 0.3 → `layoutPlacement()` is `{0.3, 0, 0}` in Pattern and `{0.8, 0.2, 0.1}` in Singolo.
- `'a pattern change is one undo step'`: spacing 0.1 → 0.5, `closeStep()`, `history.undo()` → 0.1.
- The `legacyLayout` cases expect the starting pattern too; the `plain` helper and `afterEach` also save and restore `pattern`.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/state/layout.svelte.spec.ts`. Expected: FAIL (no pattern).
- [ ] **Step 3: Implement as in Interfaces.** Replace `singlePlacement` in `preview-presenter.svelte.ts` with `layoutPlacement` (import and call only).
- [ ] **Step 4: Run** `bunx vitest --run src/lib/state/layout.svelte.spec.ts src/lib/components/preview-presenter && bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit**

```bash
git add src/lib/state/layout.svelte.ts src/lib/state/layout.svelte.spec.ts src/lib/components/preview-presenter.svelte.ts
git commit -m "feat(c4): the layout store holds the pattern"
```

### Task 3: Pattern in canvas, PNG, SVG and video

**Files:**
- Modify: `src/lib/components/preview-presenter.svelte.ts`
- Test: `src/lib/components/preview-presenter.export.svelte.spec.ts`, `src/lib/components/preview-presenter.views.svelte.spec.ts`

**Interfaces:**
- Consumes: `patternOffsets`, `repeatMark` (Task 1); `layout.pattern`, `layoutPlacement`, `setLayoutMode('pattern')` (Task 2).
- Produces: no new public API. Exported files in Pattern are named `pattern.png` and `pattern.svg`.

- [ ] **Step 1: Write the failing tests**

With pattern 25 % / 10 % on 1:1 the step is a whole number of pixels: 165 on the 600 px canvas (× pixel ratio), 297 on the 1080 px PNG. So a regular grid repeats exactly. Helper in both specs:

```ts
/** True when the picture equals itself moved by `step` pixels, across and down. */
function repeatsEvery(image: ImageData, step: number): boolean {
	const { width, height, data } = image;
	const at = (x: number, y: number) => (y * width + x) * 4;
	for (let y = 0; y < height - step; y++)
		for (let x = 0; x < width - step; x++)
			for (let c = 0; c < 4; c++) {
				const v = data[at(x, y) + c];
				if (Math.abs(v - data[at(x + step, y) + c]) > 2) return false;
				if (Math.abs(v - data[at(x, y + step) + c]) > 2) return false;
			}
	return true;
}
```

Export spec:
- `'pattern PNG is a regular grid up to the edges'`: `repeatsEvery(png, 297)` is true, `repeatsEvery(png, 200)` is false (the picture is not blank), drawn pixels reach all four edges (bounds 0…1079), file name `pattern.png`.
- `'pattern SVG has one mark drawn 25 times'`: 1 `<symbol`, 25 `<use`, file name `pattern.svg`, root width `1080`.
- `'pattern PNG and SVG are identical with audio effects on'`: add `['pattern', 'pattern']` to the existing `it.each` (its second column becomes the mode).
- `'an empty mark exports no pattern SVG'`: `composition.rings = []` → no download from `exportSvg`, no error from `exportPng`.

Views spec:
- `'the layout and animation views repeat the mark, the mark view does not'`: mode Pattern; `layout` and `animation` → `repeatsEvery(canvas pixels, 165 × pixel ratio)`; `mark` → same `toDataURL()` as in Singolo.
- `'every mark follows the morph'`: a ring with an arrival curve (`EDITED`), view `animation`, `morphT` 0 → 1: the canvas changes and still repeats every 165 px.
- `'an empty mark shows only the background in Pattern'`: no rings, no error, every pixel is the background colour.
- `'the pattern takes the canvas back from the kaleidoscope'`: Pattern → Caleidoscopio (3 frames) → Pattern gives the same `toDataURL()` as before.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/components/preview-presenter.export.svelte.spec.ts src/lib/components/preview-presenter.views.svelte.spec.ts`. Expected: the new cases FAIL.

- [ ] **Step 3: Implement**

One function draws a flat view, used by both the visible canvas effect and `renderStill`:

```ts
/** Draws a flat view: the mark, repeated in a grid when the layout is Pattern. */
function drawFlat(target: paper.PaperScope, viewport: RenderInput['viewport'], view: PreviewView): RenderResult
```

It calls `pipeline.render` with `poseFor(view)`; then, if `view !== 'mark'`, the mode is `pattern` and `renderedCount > 0`, it calls `repeatMark(target, patternOffsets(viewport, layout.pattern))`. The background is painted after it, as today. The export names come from the mode. Correct the stale "Padding scales with the output" comment in `exportPng` while there (deferred from C3).

- [ ] **Step 4: Run** `bunx vitest --run src/lib/components src/lib/geometry && bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit**

```bash
git add src/lib/components/preview-presenter.svelte.ts src/lib/components/preview-presenter.export.svelte.spec.ts src/lib/components/preview-presenter.views.svelte.spec.ts
git commit -m "feat(c4): pattern in canvas, PNG, SVG and video"
```

### Task 4: Pattern panel, and undo during a recording

**Files:**
- Create: `src/lib/components/PatternPanel.svelte`, `src/lib/components/PatternPanel.svelte.spec.ts`
- Modify: `src/lib/components/LayoutModeSwitch.svelte`, `src/lib/components/LayoutModeSwitch.svelte.spec.ts`, `messages/it.json`, `messages/en.json`
- Modify: `src/lib/state/export-status.svelte.ts`; Test: `src/lib/state/export-status.svelte.spec.ts` (new)

**Interfaces:**
- Consumes: `layout.pattern`, `setPatternSize`, `setPatternSpacing` (Task 2); `SPACING_SLIDER_MAX` (Task 1); `SIZE_MIN`, `SIZE_SLIDER_MAX` (`placement.ts`); `SliderField`; `suspendHistoryWhile` (`history.svelte.ts`).
- Produces: testids `layout-pattern`, `pattern-size-input/-slider`, `pattern-spacing-input/-slider`.
- Messages:

| Key | it | en |
| --- | --- | --- |
| `composition_layout_pattern` | Pattern | Pattern |
| `layout_pattern_size` | Dimensione marchi | Mark size |
| `layout_pattern_spacing` | Spaziatura | Spacing |

- [ ] **Step 1: Write the failing tests**
- `PatternPanel.svelte.spec.ts`: shows 25 and 10 with the starting values; typing 40 in `pattern-size-input` sets 0.4 and leaves `layout.single.size` alone; typing 5 sets 0.1; typing −10 in `pattern-spacing-input` sets 0, 900 sets 2; the labels are "Mark size" and "Spacing" in English, "Dimensione marchi" and "Spaziatura" in Italian.
- `LayoutModeSwitch.svelte.spec.ts`: the buttons are, in order, Single, Pattern, Kaleidoscope; clicking Pattern shows `pattern-size-input` and hides `single-size-input` and Sectors; the locked case covers `layout-pattern` too.
- `export-status.svelte.spec.ts`: `'undo waits for the end of a recording'` — change the layout mode, `closeStep()`, `exportStatus.rendering = true`, `history.undo()` → mode unchanged; `rendering = false`, `history.undo()` → mode back.

- [ ] **Step 2: Run** `bunx vitest --run src/lib/components/PatternPanel.svelte.spec.ts src/lib/components/LayoutModeSwitch.svelte.spec.ts src/lib/state/export-status.svelte.spec.ts`. Expected: FAIL.

- [ ] **Step 3: Implement**

`PatternPanel` = two `SliderField`s in percent, as in `SinglePanel`. In `LayoutModeSwitch` the three buttons use `size="sm"` like those of Tela, so they fit the sidebar on one line. In `export-status.svelte.ts`: `suspendHistoryWhile(() => exportStatus.rendering)`. Run `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` on both components until clean.

- [ ] **Step 4: Run** `bunx vitest --run src/lib/components src/lib/state src/lib/messages-parity.spec.ts "src/routes/(app)" && bun run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit**

```bash
git add src/lib/components/PatternPanel.svelte src/lib/components/PatternPanel.svelte.spec.ts src/lib/components/LayoutModeSwitch.svelte src/lib/components/LayoutModeSwitch.svelte.spec.ts src/lib/state/export-status.svelte.ts src/lib/state/export-status.svelte.spec.ts messages/it.json messages/en.json
git commit -m "feat(c4): Pattern panel; undo waits for the end of a recording"
```

### Task 5: End-to-end

**Files:**
- Modify: `src/routes/(app)/layout.e2e.ts`

**Interfaces:**
- Consumes: testids of Task 4; the helpers `open`, `download`, `typeIn`, `storedJson` of the file.

- [ ] **Step 1: Write the e2e cases**
1. **`'a C3 save opens unchanged, and Pattern exports a regular grid'`**: seed `bettona-layout` version 1 in Singolo at 0.5 and the background off. Singolo shows 50. Click `layout-pattern`: 25 and 10. The PNG is 1080×1080 and equals itself moved by 297 px across and down (tolerance 2 per channel); the SVG has 25 `<use`.
2. **`'the pattern survives a reload and is undone'`**: size 40, spacing 0, reload → Pattern pressed, 40 and 0; spacing 20, Cmd/Ctrl+Z → 0.
3. **`'Play moves every mark of the pattern together'`**: seed a ring with an arrival curve and a morph track (as in `views.e2e.ts`), mode Pattern; on `/animate` press Play, take the canvas pixels twice 300 ms apart: they differ, and each repeats every 165 px × pixel ratio. Then Anelli shows a single mark: its canvas does not repeat every 165 px.

- [ ] **Step 2: Run** `bunx playwright test "routes/\(app\)/layout\.e2e"`. Expected: PASS.
- [ ] **Step 3: Full gate** — `bun run check`, then `bunx vitest --run`, then `bun run test:e2e` (never at the same time as the unit tests). Expected: 0 errors, everything green.
- [ ] **Step 4: Browser check** — `/composition` and `/animate`, IT and EN, 2× screen: 25/10 and 10/0 on 1:1 and 9:16, the three buttons on one line, Play with 209 marks, console clean.
- [ ] **Step 5: Commit**

```bash
git add "src/routes/(app)/layout.e2e.ts"
git commit -m "test(c4): e2e for the pattern"
```
