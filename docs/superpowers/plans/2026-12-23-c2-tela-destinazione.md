# C2 · Tela con Destinazione Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La Tela ha una Destinazione — Schermo e social (formati in pixel, più proporzioni libere) o Stampa (foglio, orientamento, DPI). Il PNG esce alla misura esatta della tela; l'SVG porta la misura della tela (px per lo schermo, mm per la stampa).

**Architecture:** One saved store `tela` (new module `lib/state/tela.svelte.ts`) replaces `canvasFormat` and the role of `composition.aspectRatio`. It keeps the localStorage key `canvas-format` and goes from version 1 to 2; the migration and the "nothing saved yet" start both convert from the old print format plus `composition.aspectRatio`, so no canvas changes shape. Three derived reads — `telaProportion()` (screen canvas), `telaPixelSize()` (PNG) and `telaSvgSize()` (SVG root) — are the only places where sizes are decided. The presenter reads them; `CanvasSection` is rebuilt to the wireframe; `ExportSection` loses its resolution selectors and shows a summary.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#3 Composizione — Tela", "Sfondo ed Esporta"; transversal rules 1, 5). Roadmap entry: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → C2.

## Global Constraints

- Decisions 1A 2A 3A 4A are closed (independent background, layouts Singolo/Pattern/Caleidoscopio …): do not reopen.
- Screen formats, in this order: `1080×1350 · Post verticale`, `1080×1080 · Post quadrato`, `1080×1920 · Storia / Reel`, `1920×1080 · Orizzontale`; then `[A▸] Proporzioni libere (1:1 … 16:9)` with the seven existing ratios `1:1 3:4 4:3 4:5 5:4 9:16 16:9`.
- Print: formats A5, A4, A3, Letter (existing `PRINT_FORMATS`); orientation verticale | orizzontale; resolution 150 / 300 / 600 DPI, default 300.
- Verification values from the roadmap: 1080×1350 exact; A4 at 300 DPI = 2480×3508 px; SVG A4 = 210×297 mm.
- Rule 5: everything saves itself (destination, formats, orientation, DPI included). Rule 1: every change is one undo step (`createPersisted` does this; no extra code).
- All copy in Italian and English, same keys in `messages/it.json` and `messages/en.json`.
- No `[B]` marking in the UI (same ruling as C1).
- The video export is out of scope (A5): it keeps recording the visible canvas.
- `composition.aspectRatio` stays in the composition type and save (no composition version bump); nothing writes it any more, it is read only by the conversion. Removing it is Z1.

## Decisions taken in this plan (for approval)

1. **Proporzioni libere → lato lungo 1920 px** (the same rule as print video in spec §8). 3:4 libera = 1440×1920 PNG.
2. **The old saves keep their shape:** 1:1 → Post quadrato, 4:5 → Post verticale, 9:16 → Storia / Reel, 16:9 → Orizzontale; 3:4, 4:3, 5:4 → Proporzioni libere with that ratio. An old print format → Stampa with that format and orientation, 300 DPI.
3. **PNG multipliers 1x/2x/4x go away:** "PNG a misura esatta" means the tela decides the pixels. Today's PNG of a screen canvas (600 px) becomes 1080 px or more.
4. **SVG:** content unchanged (drawn at the screen size, long side 600); only the root's `width`/`height` carry the tela's size (`1080`/`1350` for screen, `210mm`/`297mm` for print), with a `viewBox` for the drawn size. Vector, so it scales without loss. Kaleidoscope SVG too.
5. **Switching destination keeps the other side's choices** (Stampa → Schermo → Stampa finds A4 orizzontale 600 DPI again).
6. **DPI moves from Esporta to Tela** (the wireframe puts Risoluzione under Stampa) and is saved.

## Review Focus

1. Old save with `canvas-format` v1 `{printFormat:'letter', orientation:'landscape'}` → Stampa, Letter, orizzontale, 300 DPI; canvas proportion 279.4:215.9 as before; a backup of the v1 value exists (version upgrade).
2. Old save with only `composition.aspectRatio: '3:4'` (no `canvas-format`) → Proporzioni libere 3:4, the advanced part open, PNG 1440×1920; the value is written at once (a later change of `composition.aspectRatio` by an old tab does not move it).
3. Corrupt saved fields (`dpi: 72`, `screenFormat: 'foo'`, `destination: 1`) → each field falls back on its own, the rest is kept.
4. Letter in mm is not whole: SVG root `width="215.9mm" height="279.4mm"`; the label shows `215,9 × 279,4` in Italian, `215.9 × 279.4` in English.
5. Kaleidoscope layout: PNG at the tela size (e.g. 1080×1920) and SVG root sized like the flat one.

---

### Task 1: Tela state, formats and SVG sizing (pure + store)

**Files:**
- Create: `src/lib/geometry/screen-format.ts`, `src/lib/geometry/screen-format.spec.ts`
- Create: `src/lib/geometry/svg-size.ts`, `src/lib/geometry/svg-size.spec.ts`
- Create: `src/lib/state/tela.svelte.ts`, `src/lib/state/tela.svelte.spec.ts`

**Interfaces:**
- Produces (`screen-format.ts`):
  - `type ScreenFormatId = 'post-portrait' | 'post-square' | 'story' | 'landscape'`
  - `SCREEN_FORMATS: { id: ScreenFormatId; width: number; height: number }[]` in the order of Global Constraints (1080×1350, 1080×1080, 1080×1920, 1920×1080)
  - `FREE_LONG_SIDE = 1920`
  - `screenFormatForRatio(ratio: AspectRatio): ScreenFormatId | null` — `'1:1'→'post-square'`, `'4:5'→'post-portrait'`, `'9:16'→'story'`, `'16:9'→'landscape'`, else `null`
- Produces (`svg-size.ts`): `setSvgSize(svg: string, size: { width: string; height: string }): string` — rewrites only the first `<svg …>` tag: sets `width`/`height` to the given strings; if the tag has no `viewBox`, adds `viewBox="0 0 W H"` from its original numeric `width`/`height`; an existing `viewBox` is kept.
- Produces (`tela.svelte.ts`):
  - `type Destination = 'screen' | 'print'`; `type Dpi = 150 | 300 | 600`; `DPI_PRESETS: Dpi[] = [150, 300, 600]`
  - `type TelaState = { destination: Destination; screenFormat: ScreenFormatId | 'free'; freeRatio: AspectRatio; printFormat: PrintFormatId; orientation: Orientation; dpi: Dpi }`
  - `normalizeTela(data: unknown): TelaState` — per-field fallback to `{ destination:'screen', screenFormat:'post-square', freeRatio:'1:1', printFormat:'a4', orientation:'portrait', dpi:300 }`
  - `legacyTela(aspectRatio: AspectRatio, printFormat: PrintFormatId | null, orientation: Orientation): TelaState` — Decision 2; `freeRatio` is always the old ratio; `printFormat` `null` → `'a4'`
  - `createTelaStore(key: string): TelaState` — `createPersisted` `{ key, version: 2, initial: legacyTela(composition.aspectRatio, null, 'portrait'), normalize: normalizeTela, migrations: { 1: v1 → legacyTela(composition.aspectRatio, v1.printFormat (valid id or null), v1.orientation) }, saveInitial: true }`
  - `export const tela = createTelaStore('canvas-format')`
  - `telaProportion(): { width: number; height: number }` — screen preset → its px; free → ratio numbers; print → oriented mm (`orientedDimensionsMm`)
  - `telaPixelSize(): { width: number; height: number }` — preset px; free → `ratioToCanvasSize(freeRatio, FREE_LONG_SIDE)`; print → `printFormatPixelSize(printFormat, orientation, dpi)`
  - `telaSvgSize(): { width: string; height: string }` — screen → `String(px)`; print → `` `${mm}mm` `` (oriented)
  - Setters: `setDestination(d)`, `setScreenFormat(id: ScreenFormatId)`, `setFreeRatio(ratio: AspectRatio)` (sets `destination='screen'`, `screenFormat='free'`, `freeRatio=ratio`), `setPrintFormat(id: PrintFormatId)`, `setOrientation(o)`, `setDpi(dpi: Dpi)`; each ignores a value outside its list.

- [ ] **Step 1: Write the failing tests**

`screen-format.spec.ts` (node): the four formats in order with their px; `screenFormatForRatio` for the four mapped ratios and `null` for `'3:4'`.

`svg-size.spec.ts` (node):
- `setSvgSize('<svg width="424" height="600" xmlns="…"><rect width="10" height="10"/></svg>', { width: '210mm', height: '297mm' })` → root has `width="210mm" height="297mm" viewBox="0 0 424 600"`, the `<rect>` keeps `width="10"`.
- An existing `viewBox="0 0 600 600"` is kept, not duplicated.

`tela.svelte.spec.ts` (browser; build stores with `createTelaStore('test-tela-<n>')` after setting localStorage, as `background.svelte.spec.ts` does):
- `legacyTela('4:5', null, 'portrait')` → screen `post-portrait`, `freeRatio '4:5'`, `printFormat 'a4'`, `dpi 300`.
- `legacyTela('3:4', null, 'portrait')` → screen `free`, `freeRatio '3:4'`.
- `legacyTela('1:1', 'letter', 'landscape')` → print, `letter`, `landscape`, `screenFormat 'post-square'`.
- v1 envelope `{$version:1,data:{printFormat:'a4',orientation:'landscape'}}` with `composition.aspectRatio = '16:9'` → `{destination:'print', printFormat:'a4', orientation:'landscape', dpi:300, screenFormat:'landscape', freeRatio:'16:9'}`; stored raw is now `$version: 2`.
- Empty key with `composition.aspectRatio = '3:4'` → free 3:4, and the key is written at load (after `flushSync()`).
- `normalizeTela({ destination: 1, screenFormat: 'foo', dpi: 72, printFormat: 'a3' })` → defaults except `printFormat 'a3'`.
- Sizes: post-portrait → pixel 1080×1350, svg `'1080'/'1350'`, proportion 1080:1350; free 3:4 → pixel 1440×1920; A4 portrait 300 → pixel 2480×3508, svg `'210mm'/'297mm'`, proportion 210:297; A4 landscape → svg `'297mm'/'210mm'`; Letter → svg `'215.9mm'/'279.4mm'`.
- `setDpi(72 as Dpi)` leaves 300; `setFreeRatio('5:4')` from print → screen free 5:4.
- Switching destination keeps the other side: print A3 landscape 600 → `setDestination('screen')` → `setDestination('print')` → still A3 landscape 600.
- Undo: `setDestination('print')`, `closeStep()`, `history.undo()` → `'screen'`.

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/geometry/screen-format.spec.ts src/lib/geometry/svg-size.spec.ts src/lib/state/tela.svelte.spec.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement the three modules per Interfaces**

`setSvgSize` works on the string (regex on the first `<svg\b[^>]*>`), not DOMParser, so it runs in node.

- [ ] **Step 4: Run them to verify they pass**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/geometry/screen-format* src/lib/geometry/svg-size* src/lib/state/tela.svelte*
git commit -m "feat(c2): tela store with destination, converted from the old canvas format"
```

---

### Task 2: The presenter and Esporta read the tela

**Files:**
- Modify: `src/lib/components/preview-presenter.svelte.ts` (`baseCanvasSize`, `exportSvg`, `exportKaleidoscopeSvg`, `exportPng`)
- Modify: `src/lib/components/ExportSection.svelte`
- Modify messages: `messages/it.json`, `messages/en.json`
- Test: `src/lib/components/preview-presenter.export.svelte.spec.ts`, `src/lib/components/ExportSection.svelte.spec.ts`
- Modify specs whose canvas shape now comes from the tela: `preview-presenter.selection.svelte.spec.ts`, `preview-presenter.views.svelte.spec.ts`, `PreviewCanvas.svelte.spec.ts` — `setAspectRatio(r)` → `setFreeRatio(r)` (same proportion); reset tela to post-square in `afterEach`.

**Interfaces:**
- Consumes: `tela`, `telaProportion`, `telaPixelSize`, `telaSvgSize`, setters (Task 1); `setSvgSize` (Task 1).
- Produces: `previewPresenter.exportPng(opts: { includeBackground: boolean })` — size is always `telaPixelSize()` (options `scale` and `size` removed). `exportSvg` unchanged signature; the downloaded SVG root carries `telaSvgSize()`.
- Messages (new):

  | Key | it | en |
  |---|---|---|
  | `composition_export_summary_screen` | `PNG {width} × {height} px · SVG` | `PNG {width} × {height} px · SVG` |
  | `composition_export_summary_print` | `PNG {width} × {height} px · SVG {mmWidth} × {mmHeight} mm` | `PNG {width} × {height} px · SVG {mmWidth} × {mmHeight} mm` |

- [ ] **Step 1: Write the failing tests**

In `preview-presenter.export.svelte.spec.ts` (replace `setAspectRatio('1:1')` with `setScreenFormat('post-square')`; reset tela to post-square in `afterEach`):
- `setScreenFormat('post-portrait')` → PNG is 1080×1350.
- `setFreeRatio('3:4')` → PNG is 1440×1920.
- Print A4 portrait 300 → PNG 2480×3508.
- Flat SVG under A4 portrait → root `width="210mm" height="297mm"`, `viewBox` `0 0 424 600` (parse with DOMParser).
- Flat SVG under post-portrait → root `width="1080" height="1350"`, viewBox `0 0 480 600`.
- Kaleidoscope on, story → PNG 1080×1920; SVG root `width="1080" height="1920"`.

In `ExportSection.svelte.spec.ts`:
- No `Resolution` control in Esporta.
- With post-portrait the text `PNG 1080 × 1350 px · SVG` is shown; with A4 portrait 300 the text `PNG 2480 × 3508 px · SVG 210 × 297 mm`.
- Export PNG calls `exportPng` with `{ includeBackground: <saved include> }` and nothing else.
- Remove the old "under a print format, shows DPI…" and scale tests.

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/components/preview-presenter.export.svelte.spec.ts src/lib/components/ExportSection.svelte.spec.ts`
Expected: FAIL — PNG 600 px, SVG root in px, Resolution still present.

- [ ] **Step 3: Implement**

- `baseCanvasSize()` uses `telaProportion()` (long side stays `CANVAS_LONG_SIDE`).
- `exportPng` takes `telaPixelSize()`; padding keeps scaling with `max(width,height) / CANVAS_LONG_SIDE`.
- Flat and kaleidoscope SVG pass through `setSvgSize(svg, telaSvgSize())` before `downloadSvg`. Kaleidoscope SVG frame = `baseCanvasSize()` (not the visible canvas element, which may show another view).
- `ExportSection`: drop the scale/DPI selects and local state; show the summary message (print mm through the same number formatter as Task 3, see Step 3 there — for now `Intl.NumberFormat(getLocale())`).

- [ ] **Step 4: Run them to verify they pass, then the whole unit suite**

Run: `bunx vitest --run src/lib/components/preview-presenter.export.svelte.spec.ts src/lib/components/ExportSection.svelte.spec.ts` → PASS; `bunx vitest --run` → all pass (the old `canvasFormat` still exists until Task 3, unused by the presenter).

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(c2): PNG at the exact tela size, SVG carries px or mm"
```

---

### Task 3: Tela section rebuilt, old canvas format API removed

**Files:**
- Modify: `src/lib/components/CanvasSection.svelte` (rewrite)
- Create: `src/lib/components/CanvasSection.svelte.spec.ts`
- Modify: `src/lib/state/composition.ts` (remove `canvasFormat`, `setPrintFormat`, `setPrintOrientation`, `getEffectiveCanvasProportion`, `setAspectRatio`), `src/lib/state/stored-shapes.ts` (remove `CanvasFormatState`, `normalizeCanvasFormat`)
- Delete/rewrite: `src/lib/state/composition.print-format.spec.ts`, `src/lib/state/composition.aspect-ratio.spec.ts` (their cases now live in `tela.svelte.spec.ts`; delete them)
- Modify `src/routes/(app)/composition/page.svelte.spec.ts`: `setPrintFormat(null)` → `setDestination('screen')`.
- Messages: new keys below; remove `editor_aspect_ratio`, `composition_print_format`, `composition_print_format_digital`, `preview_resolution` if no file uses them any more.

**Interfaces:**
- Consumes: Task 1 store and setters; `PRINT_FORMATS`, `orientedDimensionsMm`; `ASPECT_RATIOS`; `exportStatus.rendering` (every control disabled while rendering, as today).
- Produces: `formatMm(n: number): string` in `tela.svelte.ts` — `Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 })` (it `215,9`, en `215.9`); ExportSection switches to it.
- Layout (wireframe §6, title stays `m.editor_canvas()` "Tela"):
  1. **Destinazione**: two buttons in a `role="group"` (pattern of `LayoutModeSwitch`, `aria-pressed`), `data-testid="tela-destination-screen"` / `"tela-destination-print"`.
  2. **Schermo e social**: select `Formato` (`id="tela-screen-format"`) with the four formats as `1080×1350 · Post verticale` …; when `screenFormat === 'free'` the select shows a disabled selected option `Proporzioni libere · 3:4`. Below, a Collapsible (pattern of CurveEditor "Avanzate", caret) `Proporzioni libere`, `data-testid="tela-free-toggle"`, open at mount when `screenFormat === 'free'`; inside, select `Proporzioni` (`id="tela-free-ratio"`, 7 ratios) → `setFreeRatio`. Line `→ PNG {w} × {h} px`.
  3. **Stampa**: select `Formato` (`id="tela-print-format"`); `Orientamento` two buttons `verticale | orizzontale` (`data-testid="tela-orientation-portrait|landscape"`, `aria-pressed`); select `Risoluzione` (`id="tela-dpi"`, `150 DPI` …) with `→ {w} × {h} px` next to it; line `SVG in mm: {w} × {h} (pronto per la stampa)`.
- Messages (new):

  | Key | it | en |
  |---|---|---|
  | `tela_destination` | `Destinazione` | `Destination` |
  | `tela_destination_screen` | `Schermo e social` | `Screen and social` |
  | `tela_destination_print` | `Stampa` | `Print` |
  | `tela_format` | `Formato` | `Format` |
  | `tela_format_post_portrait` | `Post verticale` | `Portrait post` |
  | `tela_format_post_square` | `Post quadrato` | `Square post` |
  | `tela_format_story` | `Storia / Reel` | `Story / Reel` |
  | `tela_format_landscape` | `Orizzontale` | `Landscape` |
  | `tela_free` | `Proporzioni libere` | `Free proportions` |
  | `tela_free_ratio` | `Proporzioni` | `Proportions` |
  | `tela_png_size` | `→ PNG {width} × {height} px` | `→ PNG {width} × {height} px` |
  | `tela_resolution` | `Risoluzione` | `Resolution` |
  | `tela_print_px` | `→ {width} × {height} px` | `→ {width} × {height} px` |
  | `tela_svg_mm` | `SVG in mm: {width} × {height} (pronto per la stampa)` | `SVG in mm: {width} × {height} (print-ready)` |

  `composition_orientation*` are kept and reused.

- [ ] **Step 1: Write the failing tests** (`CanvasSection.svelte.spec.ts`, English locale as the other component specs)
- Default (post-square): Screen pressed; Format shows `1080×1080 · Square post`; no print controls.
- Selecting `1080×1350 · Portrait post` → `tela.screenFormat === 'post-portrait'`, text `→ PNG 1080 × 1350 px`.
- Opening Free proportions and choosing `3:4` → `screenFormat 'free'`, Format shows `Free proportions · 3:4`, `→ PNG 1440 × 1920 px`.
- Mounted with `screenFormat 'free'` → the free part is open.
- Print pressed → Format A4, Portrait pressed, Resolution 300 DPI, `→ 2480 × 3508 px`, `SVG in mm: 210 × 297 (print-ready)`; Landscape → `→ 3508 × 2480 px`, `297 × 210`.
- Letter → `SVG in mm: 215.9 × 279.4 (print-ready)`.
- While `exportStatus.rendering` every button and select is disabled.
- One change = one undo step: choose 600 DPI, `closeStep()`, `history.undo()` → 300.

- [ ] **Step 2: Run to verify they fail**

Run: `bunx vitest --run src/lib/components/CanvasSection.svelte.spec.ts`
Expected: FAIL — old CanvasSection (Aspect ratio / Print format selects).

- [ ] **Step 3: Implement**, remove the old API and messages, update the listed specs. Run `bunx @sveltejs/mcp svelte-autofixer "$PWD/src/lib/components/CanvasSection.svelte" --svelte-version 5` until clean (also on `ExportSection.svelte`).

- [ ] **Step 4: Gate**

Run: `bun run check` → 0 errors; `bunx vitest --run` → all pass; `grep -rn "canvasFormat\|setAspectRatio\|getEffectiveCanvasProportion" src` → no hits outside comments.

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(c2): Tela section with Destinazione; old canvas format API removed"
```

---

### Task 4: End-to-end

**Files:**
- Create: `src/routes/(app)/tela.e2e.ts`

**Interfaces:**
- Consumes: the UI test ids and ids of Task 3; downloads via Playwright `page.waitForEvent('download')`; PNG size read from the IHDR bytes (offset 16 width, 20 height, big-endian).
- Fixture: the June composition of `background.e2e.ts` (copy the shape), `PARAGLIDE_LOCALE 'it'`.

- [ ] **Step 1: Write the tests**
- Old save `canvas-format` `{$version:1,data:{printFormat:'a4',orientation:'landscape'}}` → Composizione shows Stampa pressed, A4, orizzontale pressed, `→ 3508 × 2480 px`; stored `canvas-format` has `$version: 2`; a key starting with `bettona-backup` for `canvas-format` exists.
- Old save with `aspectRatio: '4:5'` and no `canvas-format` → Formato `1080×1350 · Post verticale`; Esporta PNG downloads a 1080×1350 PNG.
- Stampa A4 300 DPI → PNG 2480×3508; SVG download text has `width="210mm"` and `height="297mm"`.
- Choices survive a reload (Stampa A3 orizzontale 150 DPI → reload → same); Cmd+Z after switching to Stampa brings back Schermo e social.

- [ ] **Step 2: Run**

Run: `bunx playwright test tela` → PASS (4). Then `bun run test:e2e` (not in parallel with unit) → all pass.

- [ ] **Step 3: Commit**

```bash
git add "src/routes/(app)/tela.e2e.ts"
git commit -m "test(c2): e2e for the tela destination"
```
