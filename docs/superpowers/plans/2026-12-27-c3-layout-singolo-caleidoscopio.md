# C3 · Layout: Singolo e Caleidoscopio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Layout becomes a saved choice, Singolo | Caleidoscopio (Pattern comes in C4). Singolo has "Dimensione nel formato" and, under `[A▸]`, Spostamento X / Y, the same in canvas, PNG, SVG and video. Caleidoscopio shows 4 base controls and keeps the others under `[A▸]`. Old saves convert from `kaleidoscope.enabled`.

**Architecture:**
- **Layout store:** a new saved store `layout` (`lib/state/layout.svelte.ts`, key `bettona-layout`, version 1) holds `mode` and the Singolo placement `{ size, offsetX, offsetY }`. With nothing saved it starts from what the app showed until now: `kaleidoscope.enabled` for the mode, and the size the mark had in the current tela. It saves that at once.
- **Placement in the pipeline:** the render pipeline gets an optional `placement`. With it, the mark's longest side is `size` × the short side of the viewport, and its centre is moved by `offsetX` × width and `offsetY` × height. Without it, the pipeline keeps today's padding fit (Anelli, previews, kaleidoscope tile).
- **Presenter:** passes the placement for the Composizione and Animazione views. It decides the kaleidoscope from `layout.mode`.
- **UI:** `LayoutModeSwitch` becomes the Layout section; it shows `SinglePanel` or `KaleidoscopePanel`.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#3 Composizione — Layout"; §5 rules 1, 2, 5; §7 "cursori del caleidoscopio (cambia solo base/avanzato)"). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → C3 (verification: "Singolo 50 % uguale in canvas/PNG/SVG; Caleidoscopio con 4 controlli base"; transversal check 1: old saves look the same, with a backup).

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed (three layouts Singolo / Pattern / Caleidoscopio). C3 builds Singolo and Caleidoscopio only; Pattern is C4.
- **Wireframe order:**
  - `Modo [ Singolo | Caleidoscopio ]`;
  - Singolo: `Dimensione nel formato … %`, then `[A▸] Spostamento X / Y`;
  - Caleidoscopio: `Settori · Ripetizioni · Scala · Rotazione`, then `[A▸] Rotazione tessera · Rotazione tappeto · Distanza · Dimensione tessera · Maschera circolare`.
- **Labels:** only the chosen mode's panel is shown. Spec §7: the kaleidoscope sliders stay as they are (same labels, same ranges); only the base/advanced split changes.
- **Rule 5:** mode, size and offset save themselves. Rule 1: every change is one undo step (`createPersisted` does it).
- **Rule 2:** Anelli = the still mark "senza layout": the mark view ignores size, offset and the kaleidoscope (as today).
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`. No `[B]` marking in the UI (ruling of C1).
- **Out of scope:**
  - "Segue l'audio" and gating the Animazione kaleidoscope section on the layout are A2;
  - video size is A5.
- **Old field:** `kaleidoscope.enabled` stays in the kaleidoscope type and save (no kaleidoscope version bump). Nothing writes it any more; only the layout conversion reads it. Removing it is Z1 (same rule as `composition.aspectRatio` in C2).

## Decisions taken in this plan (for approval)

1. **Dimensione nel formato = longest side of the mark as a share of the tela's short side.**
   - 100 % touches the short edges.
   - Starting value: the size the mark has today in the current tela, `(short − 64) / short` on the 600 px canvas: 1:1 → 89 %, 4:5 → 87 %, A4 → 85 %, 9:16 and 16:9 → 81 %. Old saves therefore look the same.
   - The size then stays a share of the short side: changing the tela later keeps the share.
   - Slider 10–100 %. Typing allows up to 200 % (the edges crop the mark, a poster bleed).
2. **Spostamento X / Y = share of the tela's width / height.**
   - Range −50…+50 %, default 0.
   - X positive = right, Y positive = down (as in design tools).
   - Under `[A▸] Spostamento X / Y`, closed.
3. **Anelli ignores size and offset**, which apply to Composizione, Animazione and the exports (spec rule 2: "senza layout").
4. **Caleidoscopio base** = Settori, Ripetizioni, Scala globale, Rotazione globale (in this order). Advanced, under `[A▸] Avanzate`, closed: Rotazione tessera, Rotazione tappeto, Distanza dal centro, Dimensione tessera, Maschera circolare. Labels unchanged (§7). The order of the timeline's parameter list does not change.
5. **One "Layout" section:**
   - "Modo [Singolo | Caleidoscopio]", then the panel of the chosen mode;
   - "Poster" is renamed "Singolo", and the hint "Marchio singolo, nessun controllo" goes;
   - the mode buttons are locked while a video is recording (a change of mode would switch the canvas writer mid-recording).
6. **Conversion:**
   - nothing saved for the layout → mode Caleidoscopio if the old save has `kaleidoscope.enabled: true`, else Singolo;
   - size from decision 1, offset 0;
   - written at once (`saveInitial`), so an old tab writing `enabled` later cannot move it;
   - nothing is rewritten, so there is no backup to make;
   - the kaleidoscope save is untouched.

## Review Focus

1. **Old save, kaleidoscope on.** `bettona-kaleidoscope` `{enabled:true, sectors:12}` and no `bettona-layout` → Caleidoscopio with 12 sectors; `bettona-layout` written on load. With `bettona-layout` already saved as Singolo, `enabled:true` is ignored.
2. **Same look before and after.** Old save on 4:5 with the kaleidoscope off → Singolo at 87 %; canvas and PNG framing identical to today (the mark's bounds as a share of the frame match within 1 px on the 600 canvas).
3. **Typed values out of range.** Size 150 → kept (crop); 500 → 200; −3 → 10. Offset 80 → 50. Clamped values are the same in canvas, PNG and SVG.
4. **Anelli unaffected.** Size 50 % and offset +30 % → Anelli shows the mark fitted as today, and a click on a ring still selects that ring.
5. **Tela change after a size.** 60 % on 1:1, then Storia / Reel → the mark is 60 % of 1080 in the 1080×1920 PNG, centred.

---

### Task 1: Placement geometry and the layout store

**Files:**
- Create: `src/lib/geometry/placement.ts`, `src/lib/geometry/placement.spec.ts`
- Create: `src/lib/state/layout.svelte.ts`, `src/lib/state/layout.svelte.spec.ts`
- Modify: `src/lib/state/kaleidoscope.svelte.ts` (remove `setKaleidoscopeEnabled`; comment `enabled` as the old field), `src/lib/state/kaleidoscope.svelte.spec.ts` (drop "toggles enabled")

**Interfaces:**
- Produces (`placement.ts`, pure):
  - `type Placement = { size: number; offsetX: number; offsetY: number }`
  - `SIZE_MIN = 0.1`, `SIZE_MAX = 2`, `SIZE_SLIDER_MAX = 1`, `OFFSET_LIMIT = 0.5`
  - `clampSize(n: number): number` → [0.1, 2], non-finite → `1`
  - `clampOffset(n: number): number` → [−0.5, 0.5], non-finite → `0`
  - `markFrame(viewport: { width: number; height: number; padding?: number }, placement?: Placement): { side: number; centerX: number; centerY: number }`:
    - with no placement: `side = min(w, h) − 2 × (padding ?? 32)`, centre = `w/2, h/2`;
    - with placement: `side = min(w, h) × size`, centre = `w/2 + offsetX × w`, `h/2 + offsetY × h`.
  - `legacyMarkSize(proportion: { width: number; height: number }): number`. Take `short` = the short side of `proportionToCanvasSize(width, height, 600)` and return `(short − 64) / short`, unrounded.
- Produces (`layout.svelte.ts`):
  - `type LayoutMode = 'single' | 'kaleidoscope'`
  - `type LayoutState = { mode: LayoutMode; single: Placement }`
  - `normalizeLayout(data: unknown): LayoutState` — per-field fallback; default `{ mode: 'single', single: { size: 1, offsetX: 0, offsetY: 0 } }`; size and offsets through `clampSize` / `clampOffset` (non-number → default)
  - `legacyLayout(kaleidoscopeEnabled: boolean, proportion: { width: number; height: number }): LayoutState` — Decision 6
  - `createLayoutStore(key: string): LayoutState` — `createPersisted` `{ key, version: 1, initial: legacyLayout(kaleidoscope.enabled, telaProportion()), normalize: normalizeLayout, saveInitial: true }`
  - `export const layout = createLayoutStore('bettona-layout')`
  - setters: `setLayoutMode(mode: LayoutMode)` (ignores an unknown mode), `setSingleSize(n)`, `setSingleOffsetX(n)`, `setSingleOffsetY(n)` (through the clamps)
  - `singlePlacement(): Placement` — a plain copy of `layout.single`

- [ ] **Step 1: Write the failing tests**

`placement.spec.ts` (node):
- `markFrame({width:600,height:600})` → `{ side: 536, centerX: 300, centerY: 300 }`
- `markFrame({width:1080,height:1920}, {size:0.5, offsetX:0.1, offsetY:-0.25})` → `{ side: 540, centerX: 648, centerY: 480 }`
- `legacyMarkSize({width:1,height:1})` ≈ `536/600`; `({width:1080,height:1350})` ≈ `416/480`; `({width:1080,height:1920})` ≈ `274/338`
- `clampSize(1.5)=1.5`, `clampSize(5)=2`, `clampSize(0.03)=0.1`, `clampSize(NaN)=1`; `clampOffset(0.8)=0.5`, `clampOffset(-0.8)=-0.5`, `clampOffset(NaN)=0`

`layout.svelte.spec.ts` (browser; fresh module per case with `import('./layout.svelte?fresh=N')` after seeding localStorage, see memory "vitest browser resetModules no-op"):
- nothing saved, `bettona-kaleidoscope` `{v:1, data:{enabled:true}}` (use the envelope `createPersisted` writes) → `layout.mode === 'kaleidoscope'`, and `bettona-layout` is in localStorage after `flushSync()`
- nothing saved, no kaleidoscope save, tela 4:5 (`canvas-format` v2 `{destination:'screen', screenFormat:'post-portrait'}`) → `mode 'single'`, `single.size` ≈ `416/480`, offsets 0
- `bettona-layout` saved as `{mode:'single', single:{size:0.5, offsetX:0, offsetY:0}}` plus kaleidoscope `enabled:true` → stays single, size 0.5
- `normalizeLayout({mode:'pattern', single:{size:'x', offsetX:3}})` → `{mode:'single', single:{size:1, offsetX:0.5, offsetY:0}}`
- setters clamp: `setSingleSize(5)` → 2; `setSingleOffsetY(-1)` → −0.5; `setLayoutMode('foo' as LayoutMode)` leaves the mode
- undo: `setLayoutMode('kaleidoscope'); closeStep(); history.undo()` → `'single'`

- [ ] **Step 2: Run them to see them fail**

Run: `bunx vitest --run src/lib/geometry/placement.spec.ts src/lib/state/layout.svelte.spec.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement `placement.ts` and `layout.svelte.ts` as in Interfaces; remove `setKaleidoscopeEnabled` and its spec case**

The Interfaces block decides each function. `layout.svelte.ts` imports `kaleidoscope` and `telaProportion`: both stores exist before `layout` is built. `setKaleidoscopeEnabled` still has callers (LayoutModeSwitch, presenter specs) that Tasks 2–3 move to `setLayoutMode`. In this task, change those callers to `setLayoutMode` only where needed to keep `bun run check` at 0.

- [ ] **Step 4: Run the tests and the check**

Run: `bunx vitest --run src/lib/geometry/placement.spec.ts src/lib/state/layout.svelte.spec.ts src/lib/state/kaleidoscope.svelte.spec.ts && bun run check`
Expected: PASS; check 0 errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/geometry/placement.ts src/lib/geometry/placement.spec.ts src/lib/state/layout.svelte.ts src/lib/state/layout.svelte.spec.ts src/lib/state/kaleidoscope.svelte.ts src/lib/state/kaleidoscope.svelte.spec.ts
git commit -m "feat(c3): layout store with Singolo placement, converted from kaleidoscope.enabled"
```

### Task 2: The pipeline places the mark; the presenter reads the layout

**Files:**
- Modify: `src/lib/geometry/render-pipeline.ts` (`RenderInput.placement`, `fitToView`, `applyFixedScale`, `computeRestScale`)
- Modify: `src/lib/components/preview-presenter.svelte.ts` (`showsKaleidoscope`, `exportSvg`, `exportPng` read `layout.mode`; `poseFor(view)` adds `placement: singlePlacement()` for `'layout'` and `'animation'`)
- Test: `src/lib/geometry/render-pipeline.spec.ts` or its existing browser spec (find with `ls src/lib/geometry/render-pipeline*`), `src/lib/components/preview-presenter.export.svelte.spec.ts`, `preview-presenter.views.svelte.spec.ts`, `preview-presenter.selection.svelte.spec.ts`, `PreviewCanvas.svelte.spec.ts`, `TimelinePanel.svelte.spec.ts` (kaleidoscope on/off → `setLayoutMode`)

**Interfaces:**
- Consumes: `Placement`, `markFrame` (Task 1); `layout`, `setLayoutMode`, `setSingleSize`, `setSingleOffsetX/Y`, `singlePlacement` (Task 1).
- Produces:
  - `RenderInput.placement?: Placement`. `fitToView` scales the united bounds to `markFrame(viewport, placement).side` and sets the layer position to the frame centre. `applyFixedScale` uses the same centre.
  - `computeRestScale(boundSide, viewport, restFraction, placement?)` uses `markFrame(…).side` as the available side. Callers without placement get identical results.

- [ ] **Step 1: Write the failing tests**
- **Pipeline:**
  - a 600×600 viewport with `placement {size:0.5, offsetX:0, offsetY:0}` → the layer's longest side is 300 ± 0.5, centred at 300,300;
  - a 1080×1920 viewport with `{size:0.5, offsetX:0.1, offsetY:-0.25}` → longest side 540 ± 0.5, centre 648,480 ± 0.5;
  - with no placement, the result is unchanged (existing tests stay green);
  - same look: a 480×600 viewport with `placement {size: legacyMarkSize({width:4,height:5}), offsetX:0, offsetY:0}` gives the same layer bounds (± 0.5) as no placement with padding 32.
- **Presenter, export:** Singolo 50 % on Post quadrato.
  - The PNG is 1080×1080.
  - Its non-background pixels span 540 ± 2 px on the longer axis, centred at 540 ± 2.
  - The SVG drawing (600 viewBox) has its mark bounds at 300 ± 1, centred at 300.
  - With offset X +25 %: the PNG centre is at 810 ± 2 and the SVG centre at 450 ± 1.
  - Tela change keeps the share: size 60 %, then `setScreenFormat('story')` → PNG 1080×1920, mark longest side 648 ± 2, centred at 540,960 ± 2.
  - Measure the PNG by reading pixels of the `toDataURL` image (pattern already used in the hi-DPI test of this file).
- **Presenter, views:** with size 50 % and offset +30 %, the `'mark'` view draws the mark as with no placement (same bounds as before setting them). The `'layout'` view draws it at 50 % with the offset.
- **Presenter, selection:** with offset +30 %, a click on a ring in the mark view still selects it (the existing pick test, with the layout moved).
- **Kaleidoscope:** the existing tests that turned it on with `setKaleidoscopeEnabled(true)` now call `setLayoutMode('kaleidoscope')` and pass unchanged.

- [ ] **Step 2: Run them to see them fail**

Run: `bunx vitest --run src/lib/geometry src/lib/components/preview-presenter`
Expected: the new placement cases FAIL (size/centre not applied); the moved kaleidoscope cases pass once Task 1's `setLayoutMode` is read by the presenter, so they fail until Step 3.

- [ ] **Step 3: Implement**

`render-pipeline.ts`: replace the local padding arithmetic in `fitToView` and `computeRestScale` with `markFrame`; position with `new paper.Point(frame.centerX, frame.centerY)` instead of `scope.view.bounds.center`.

`preview-presenter.svelte.ts`: every `kaleidoscope.enabled` becomes `layout.mode === 'kaleidoscope'`. `poseFor(view)` returns `placement: singlePlacement()` for every view except `'mark'`, including in the restFit path (both passes get it). `renderTile` keeps no placement (the tile fills its square as today). Remove the last `setKaleidoscopeEnabled` callers; `bun run check` 0.

- [ ] **Step 4: Run the tests**

Run: `bunx vitest --run src/lib/geometry src/lib/components && bun run check`
Expected: PASS; check 0 errors.

- [ ] **Step 5: Commit**

```bash
git add -A src/lib/geometry src/lib/components
git commit -m "feat(c3): Singolo size and offset in canvas, PNG, SVG and video"
```

### Task 3: Layout section, Singolo panel, Caleidoscopio base/advanced

**Files:**
- Modify: `src/lib/components/LayoutModeSwitch.svelte` (+ spec): the section
- Create: `src/lib/components/SinglePanel.svelte`, `src/lib/components/SinglePanel.svelte.spec.ts`
- Modify: `src/lib/components/KaleidoscopePanel.svelte` (+ spec): plain content, base + `[A▸]`
- Modify: `src/routes/(app)/composition/+page.svelte` (+ `page.svelte.spec.ts`)
- Modify: `messages/it.json`, `messages/en.json`

**Interfaces:**
- Consumes: `layout`, `setLayoutMode`, `setSingleSize`, `setSingleOffsetX`, `setSingleOffsetY`, `SIZE_MIN`, `SIZE_SLIDER_MAX`, `OFFSET_LIMIT` (Task 1); `KALEIDO_PARAM_BY_ID`, `AnimatableSlider` (existing); `SliderField` (existing); `exportStatus` (existing).
- Produces:
  - `LayoutModeSwitch` is a `SidebarCollapsible` titled `m.composition_layout()`, containing:
    - "Modo" and the button group with testids `layout-single` and `layout-kaleidoscope`, `aria-pressed`, both disabled while `exportStatus.rendering`;
    - then `<SinglePanel />` or `<KaleidoscopePanel />`.
  - `SinglePanel`:
    - a `SliderField` with label `m.layout_single_size()`, testid `single-size`, min 10, max 100, step 1, value `Math.round(layout.single.size * 100)`, onchange `(v) => setSingleSize(v / 100)`;
    - a Collapsible, closed, trigger testid `single-offset-toggle` with label `m.layout_single_offset()`;
    - inside it two `SliderField`s: `single-offset-x` and `single-offset-y`, min −50, max 50, step 1, value in %.
  - `KaleidoscopePanel`:
    - the base `AnimatableSlider`s (animatable false) for `kaleidoscope.sectors`, `kaleidoscope.repeat`, `kaleidoscope.scale` and `KALEIDO_GLOBAL_ROTATION`, in that order;
    - then a Collapsible, closed, trigger testid `kaleido-advanced-toggle` with label `m.layout_kaleido_advanced()`;
    - inside it the sliders for tile rotation, carpet rotation, offset distance and tile size, then the circular-mask checkbox.
  - The page renders `CanvasSection`, `LayoutModeSwitch`, `BackgroundSection`, `ExportSection`. The `{#if kaleidoscope.enabled}` block goes.
- Messages:

  | Key | Change | it | en |
  |---|---|---|---|
  | `composition_layout_mode` | new | Modo | Mode |
  | `composition_layout_single` | replaces `composition_layout_poster` | Singolo | Single |
  | `layout_single_size` | new | Dimensione nel formato | Size in the format |
  | `layout_single_offset` | new | Spostamento X / Y | Offset X / Y |
  | `layout_single_offset_x` | new | Spostamento X | Offset X |
  | `layout_single_offset_y` | new | Spostamento Y | Offset Y |
  | `layout_kaleido_advanced` | new | Avanzate | Advanced |
  | `composition_layout_poster` | removed | | |
  | `composition_poster_hint` | removed | | |

  `editor_kaleidoscope` stays only if something else still uses it: `grep` before removing.

- [ ] **Step 1: Write the failing tests**
- **`LayoutModeSwitch.svelte.spec.ts`:**
  - "Singolo" and "Caleidoscopio" buttons; clicking Caleidoscopio → `layout.mode === 'kaleidoscope'` with `aria-pressed` true, and the base sliders are shown while "Dimensione nel formato" is not;
  - back to Singolo → the size field is shown;
  - with `exportStatus.rendering = true`, both buttons are disabled.
- **`SinglePanel.svelte.spec.ts`:**
  - with size 0.866, the field shows `87`; typing `50` + Enter → `layout.single.size === 0.5`; typing `150` → 1.5;
  - the offset fields are hidden until `single-offset-toggle` is clicked; then typing `-20` in X → `offsetX === -0.2`;
  - labels in English after a locale switch (pattern of the existing CanvasSection spec).
- **`KaleidoscopePanel.svelte.spec.ts`:**
  - sliders named Settori, Ripetizioni, Scala globale, Rotazione globale are visible; Rotazione tessera and Maschera circolare are not;
  - after clicking `kaleido-advanced-toggle`, Rotazione tessera, Rotazione tappeto, Distanza dal centro, Dimensione tessera and the Maschera circolare checkbox are visible;
  - the existing "no enabled checkbox, stopwatches, or audio rows" case stays.
- **`page.svelte.spec.ts`:**
  - the layout case uses "Singolo" (the Poster button is gone);
  - the order Tela → Layout → Sfondo → Esporta holds.

- [ ] **Step 2: Run them to see them fail**

Run: `bunx vitest --run src/lib/components/LayoutModeSwitch.svelte.spec.ts src/lib/components/SinglePanel.svelte.spec.ts src/lib/components/KaleidoscopePanel.svelte.spec.ts "src/routes/(app)/composition/page.svelte.spec.ts"`
Expected: FAIL (no Singolo button, no SinglePanel, all kaleidoscope sliders visible).

- [ ] **Step 3: Implement the components, page and messages as in Interfaces**

The `[A▸]` collapsibles copy the CanvasSection "Proporzioni libere" pattern: `Collapsible`, caret `CaretRight`/`CaretDown` size 12, `text-[10px]` trigger. Run `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` on each touched component until clean.

- [ ] **Step 4: Run the tests and the check**

Run: `bunx vitest --run src/lib/components "src/routes/(app)/composition" && bun run check`
Expected: PASS; check 0 errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/LayoutModeSwitch.svelte src/lib/components/LayoutModeSwitch.svelte.spec.ts src/lib/components/SinglePanel.svelte src/lib/components/SinglePanel.svelte.spec.ts src/lib/components/KaleidoscopePanel.svelte src/lib/components/KaleidoscopePanel.svelte.spec.ts "src/routes/(app)/composition" messages/it.json messages/en.json
git commit -m "feat(c3): Layout section with Singolo and Caleidoscopio base/advanced"
```

### Task 4: End-to-end

**Files:**
- Create: `src/routes/(app)/layout.e2e.ts`
- Modify: `src/routes/(app)/views.e2e.ts`, `src/routes/(app)/persistence.e2e.ts` only if a case pinned the Poster button or `enabled` (grep first)

**Interfaces:**
- Consumes: the UI testids of Task 3; seeding helpers of `views.e2e.ts` / `tela.e2e.ts` (copy their `addInitScript` seed pattern).

- [ ] **Step 1: Write the e2e cases**
1. **Old save, kaleidoscope on.** Seed `bettona-kaleidoscope` `{enabled:true, sectors:12}` and no layout. On /composition, `layout-kaleidoscope` has `aria-pressed=true` and Settori shows 12. `localStorage['bettona-layout']` contains `"kaleidoscope"`.
2. **Singolo at 50 %.** Seed a 1:1 tela and type 50 in the `single-size` input. The downloaded PNG is 1080×1080, and the mark's opaque-pixel bounds have a longest side of 540 ± 3. The downloaded SVG has `width="1080"`, and its first `<path>` group bounds (via `DOMParser` + `getBBox` in the page) give a longest side of 300 ± 2.
3. **Persistence and undo.** Set size 60, open offset, X 20, then reload: the values are still there. Then Cmd/Ctrl+Z twice → offset 0, size back to its first value.

- [ ] **Step 2: Run**

Run: `bunx playwright test "routes/\(app\)/(layout|views|persistence)\.e2e"`
Expected: PASS.

- [ ] **Step 3: Full gate**

Run: `bun run check && bunx vitest --run` and then, separately, `bun run test:e2e`
Expected: 0 errors; every unit and e2e test green.

- [ ] **Step 4: Commit**

```bash
git add "src/routes/(app)"
git commit -m "test(c3): e2e for the layout modes"
```
