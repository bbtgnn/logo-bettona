# C1 · Sfondo indipendente Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The background becomes its own saved setting in Composizione (Includi + colore + "usa sfondo della palette"), valid with every colour scheme, used by canvas, kaleidoscope and exports, converted from the colour each save shows today.

**Architecture:** A new persisted store `background` (`lib/state/background.svelte.ts`, key `composition-background`) holds `{ include, color }`. When nothing is saved under that key, its first value is the colour the app shows today (the background of `monochromePalettes[colorMode.palette]`, even in Tavolozza) and it is written right away, through a new `saveInitial` option of `createPersisted`. Every reader of `getCompositionBackgroundColor()` reads `background.color` instead; the old palette-bound getter/setter go away. A new `BackgroundSection.svelte` takes the controls out of `ExportSection`.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide (messages/it.json + en.json), vitest (browser `*.svelte.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (D3 = A; §6 "#3 Composizione — Sfondo ed Esporta"; trasversali 1, 4, 5). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → C1.

## Global Constraints

- D3 = A: "Sfondo indipendente in Composizione (colore + includi), valido con ogni schema; la palette lo propone soltanto."
- Composizione order: "Tela → Layout → Sfondo → Esporta PNG/SVG".
- Wireframe: `[x] Includi sfondo   Colore [#] #FFFFFF` / `[usa sfondo della palette]`.
- "Tutto si salva da solo (… sfondo …)": include and colour are saved; both are undo steps (rule 1).
- "Colori senza automatismi": changing palette or editing the palette background never changes the composition background by itself.
- Saved data converted automatically; nobody's mark changes colour on first load.
- IT/EN copy with the same keys in `messages/it.json` and `messages/en.json`.
- Decisions 1A 2A 3A 4A are closed.

## Decisions

1. **Conversion** = `composition.monochromePalettes[colorMode.palette]?.background ?? '#ffffff'`, the exact rule of today's `getCompositionBackgroundColor` (index not clamped, also in Tavolozza), so the first load looks identical.
2. **Written at once:** `createPersisted` gains `saveInitial?: boolean`. With it, an empty key is written on load, so a later palette edit cannot change the converted colour before the first user change.
3. **Includi applies to PNG and SVG only.** The canvas (all views) and the video always paint the background: a transparent WebM would come out black. A hint under the box says so.
4. **"Usa sfondo della palette"** copies the active monochrome palette's background (`activeScheme()`); in Tavolozza (no palette background) the button is disabled, with a title saying why.
5. **Old setter/getter removed** from `composition.ts` (`getCompositionBackgroundColor`, `setPaletteBackground`). The palette background stays editable in Anelli → Colori, as the palette's proposal.
6. `setBackgroundColor` ignores anything that is not a 6-digit hex (`isHexColor`). `normalizeBackground` falls back to `{ include: true, color: '#ffffff' }` field by field.
7. The presenter API is unchanged (`exportPng/exportSvg({ includeBackground })`): `ExportSection` passes `background.include`.

## Review Focus

1. A save in Tavolozza whose `colorMode.palette` is out of range of the mono palettes → conversion gives `#ffffff`, as the canvas showed before (T1 test).
2. A saved `composition-background` with a bad colour or missing `include` → the field falls back, the other one stays (T1 test).
3. Changing the active mono palette, or its background in Colori, after conversion → composition background unchanged (T1 test).
4. Kaleidoscope on, Tavolozza scheme → the kaleidoscope background and its exports use `background.color` (T1 presenter test).
5. Undo after a colour drag in the picker → one step back to the colour before the drag (T2 test).

---

### Task 1: Background store, conversion and readers

**Files:**
- Modify: `src/lib/state/persisted.svelte.ts` (option `saveInitial`)
- Create: `src/lib/state/background.svelte.ts`
- Modify: `src/lib/state/composition.ts` (remove `setPaletteBackground`, `getCompositionBackgroundColor`)
- Modify: `src/lib/components/preview-presenter.svelte.ts` (`paintBackground`, `kaleidoParams`), `src/lib/components/MarkPreview.svelte`, `src/lib/components/ExportSection.svelte` (temporary: picker writes `setBackgroundColor`, so check stays green until T2)
- Test: `src/lib/state/persisted.svelte.spec.ts`, `src/lib/state/background.svelte.spec.ts` (new), `src/lib/state/composition.print-format.spec.ts` (drop the palette-background test), `src/lib/components/preview-presenter.export.svelte.spec.ts`, `src/lib/components/ExportSection.svelte.spec.ts` (the picker test writes `background.color`)

**Interfaces:**
- Produces:
  - `PersistedOptions.saveInitial?: boolean` — "nothing stored → write `initial` on load"
  - `type BackgroundState = { include: boolean; color: string }`
  - `normalizeBackground(data: unknown): BackgroundState`
  - `legacyBackgroundColor(): string` (decision 1)
  - `createBackgroundStore(key: string): BackgroundState` (tests use fresh keys); `background = createBackgroundStore('composition-background')`
  - `setBackgroundColor(color: string): void`, `setIncludeBackground(include: boolean): void`
  - `paletteBackground(): string | null` — the active scheme's mono background, `null` in Tavolozza
  - `useBackgroundFromPalette(): void` — no-op when `paletteBackground()` is null

- [ ] **Step 1: Write the failing tests**

`persisted.svelte.spec.ts`:
- `it('saveInitial writes the initial value when nothing is stored')`: fresh key, `createPersisted({ key, version: 1, initial: { n: 1 }, normalize, saveInitial: true })`, `flushSync()` → `stored(key)` equals `{ $version: 1, data: { n: 1 } }`; no backup key.
- `it('saveInitial leaves a stored value alone')`: key holds envelope `{ n: 3 }` → state `n === 3`, stored unchanged.

`background.svelte.spec.ts` (each test: fresh key `test-background-${n}`, restore `composition.monochromePalettes`, `colorMode` after):
- `converts from the active mono palette background`: palettes `[{…background:'#ffffff'}, {…background:'#123456'}]`, `colorMode.palette = 1`, mode monochrome → `createBackgroundStore(key).color === '#123456'`, `include === true`, and after `flushSync()` the key holds `{ $version: 1, data: { include: true, color: '#123456' } }`.
- `converts in Tavolozza with the same rule`: mode `'palette'`, `palette = 1` → `'#123456'`; `palette = 5` → `'#ffffff'`.
- `a saved background wins over the palette`: key holds `{ include: false, color: '#abcdef' }` → those values.
- `repairs a bad saved field and keeps the other`: `{ include: false, color: 'red' }` → `{ include: false, color: '#ffffff' }`.
- `palette changes do not move it`: after creation, set palette 1 background `'#00ff00'` and `colorMode.palette = 0` → store colour unchanged.
- `setBackgroundColor ignores non-hex`: on the module singleton, set `'#112233'` then `'nope'` → `'#112233'`.
- `useBackgroundFromPalette copies the mono background, does nothing in Tavolozza`: mono → colour = palette bg; mode `'palette'` → `paletteBackground() === null` and colour unchanged.

`preview-presenter.export.svelte.spec.ts`:
- `flat SVG paints background.color, also in Tavolozza`: mode `'palette'`, `setBackgroundColor('#3366cc')`, `exportSvg({ includeBackground: true })` → SVG text contains `#3366cc` on the `preview-background` rect.
- `kaleidoscope PNG corner is background.color`: kaleidoscope on, mode `'palette'`, `setBackgroundColor('#3366cc')`, `exportPng({ includeBackground: true, scale: 1 })` → decoded pixel (1,1) is `rgb(51,102,204)`; with `includeBackground: false` → alpha 0.

- [ ] **Step 2: Run them, watch them fail**

Run: `bunx vitest --run src/lib/state/persisted.svelte.spec.ts src/lib/state/background.svelte.spec.ts src/lib/components/preview-presenter.export.svelte.spec.ts`
Expected: FAIL — `background.svelte` not found; `saveInitial` test finds `null`; presenter tests see the mono palette colour.

- [ ] **Step 3: Implement**

`saveInitial`: when the decoded value is `empty` and the option is set, start `lastSaved` at a value that differs from the serialized state, so the write effect saves `initial` through the normal path (dependencies, newer-version check). `background.svelte.ts` per Interfaces, `version: 1`, `undoable: true` (default). Readers: `paintBackground` and `kaleidoParams` read `background.color`; `MarkPreview` too; remove the two functions from `composition.ts` and fix every import (`ExportSection` picker → `setBackgroundColor`, no `disabled`, until T2 moves it).

- [ ] **Step 4: Run the tests, then the whole unit suite and check**

Run: `bunx vitest --run src/lib/state src/lib/components/preview-presenter.export.svelte.spec.ts src/lib/components/ExportSection.svelte.spec.ts && bun run check`
Expected: PASS; check 0 errors.

- [ ] **Step 5: Commit**

`feat(c1): background as its own saved setting, converted from the palette`

---

### Task 2: Sfondo section in Composizione

**Files:**
- Create: `src/lib/components/BackgroundSection.svelte`
- Modify: `src/lib/components/ExportSection.svelte` (remove checkbox and picker; pass `background.include`), `src/routes/(app)/composition/+page.svelte` (Sfondo between layout panels and Esporta), `messages/it.json`, `messages/en.json`
- Test: `src/lib/components/BackgroundSection.svelte.spec.ts` (new), `src/lib/components/ExportSection.svelte.spec.ts`, `src/routes/(app)/composition/page.svelte.spec.ts`

**Interfaces:**
- Consumes: T1's `background`, `setBackgroundColor`, `setIncludeBackground`, `paletteBackground`, `useBackgroundFromPalette`.
- Messages (it / en), new keys:
  - `composition_background`: "Sfondo" / "Background"
  - `composition_background_use_palette`: "Usa sfondo della palette" / "Use palette background"
  - `composition_background_no_palette`: "La tavolozza non ha uno sfondo" / "Palettes have no background"
  - `composition_background_hint`: "Vale per PNG e SVG; tela e video lo mostrano sempre." / "Applies to PNG and SVG; the canvas and video always show it."
  - kept: `preview_include_background`, `composition_background_color`.

Layout of the section (SidebarCollapsible, title `composition_background`):
`[x] Includi sfondo` · `Colore [picker] #FFFFFF` (hex uppercase, `data-testid="background-hex"`) · button `background-use-palette` (outline, small) · hint.

- [ ] **Step 1: Write the failing tests**

`BackgroundSection.svelte.spec.ts` (en locale; restore store + colorMode after):
- `shows include, colour with hex, the palette button and the hint`: label "Include background" checked; "Background color" value = `background.color`; `background-hex` text = uppercase colour.
- `the picker works in Tavolozza`: mode `'palette'` → picker not disabled; input `#123456` → `background.color === '#123456'`, hex shows `#123456` uppercase.
- `Include background writes the store`: click → `background.include === false`.
- `the palette button copies the mono background`: mono palette bg `#abcdef`, colour `#000000` → click "Use palette background" → `#abcdef`.
- `the palette button is disabled in Tavolozza with its reason`: mode `'palette'` → disabled, `title` "Palettes have no background".
- `a colour drag is one undo step`: three `input` events `#111111`, `#222222`, `#333333`, then wait past `HISTORY_SETTLE_MS` → `history.undo()` → colour back to the one before the drag.

`ExportSection.svelte.spec.ts`:
- replace the render test: SVG/PNG buttons and Resolution present; `getByLabelText('Include background')` and `getByLabelText('Background color')` absent.
- `Export SVG passes the saved include flag`: `setIncludeBackground(false)` → `exportSvg` called with `{ includeBackground: false }`; PNG likewise.
- drop the picker test.

`composition/page.svelte.spec.ts`:
- `shows Background between the layout and Export`: headings in DOM order: "Canvas", …, "Background", "Export".

- [ ] **Step 2: Run them, watch them fail**

Run: `bunx vitest --run src/lib/components/BackgroundSection.svelte.spec.ts src/lib/components/ExportSection.svelte.spec.ts "src/routes/(app)/composition/page.svelte.spec.ts"`
Expected: FAIL — component missing, Export still has the controls.

- [ ] **Step 3: Implement** the section, the Export cleanup, the page order and the messages. Run `bunx @sveltejs/mcp svelte-autofixer` on the two components until clean.

- [ ] **Step 4: Run tests, unit suite, check**

Run: `bunx vitest --run && bun run check`
Expected: PASS; 0 errors.

- [ ] **Step 5: Commit**

`feat(c1): Sfondo section in Composizione, out of Esporta`

---

### Task 3: End to end

**Files:**
- Create: `src/routes/(app)/background.e2e.ts`

Seed like `colors.e2e.ts` (`localStorage.clear()`, `PARAGLIDE_LOCALE=it`, `composition` v4 with mono palettes `[{…background:'#ffffff'}, {…background:'#123456'}]` and one full palette, `color-mode` v2). Read PNG pixels by decoding the download in the page (`createImageBitmap` on the bytes, draw to a canvas, `getImageData`).

- [ ] **Step 1: Write the tests**
- `an old save keeps its background`: `color-mode` `{mode:'palette', palette:1}`, no `composition-background` → Composizione hex shows `#123456`; stored `composition-background` = `{ $version: 1, data: { include: true, color: '#123456' } }`; canvas corner pixel is `#123456`.
- `in Tavolozza the colour is editable and survives a reload`: fill the picker `#336699` → reload → hex `#336699`, canvas corner `#336699`.
- `Includi off gives a transparent PNG, on gives the colour`: untick "Includi sfondo" → "Esporta PNG" → pixel (2,2) alpha 0; tick → pixel = the colour, alpha 255; after reload the box is still as left.
- `changing palette in Anelli leaves the background`: in Anelli choose the other mono palette → back to Composizione → hex unchanged.

- [ ] **Step 2: Run**

Run: `bunx playwright test background`
Expected: 4 passed. (New behaviour is all in T1–T2; these tests guard the whole path — a failure here is a bug to debug, not a plan to rewrite.)

- [ ] **Step 3: Full e2e, then commit**

Run: `bun run test:e2e` (not in parallel with unit). Expected: all passed.
Commit: `test(c1): e2e for the independent background`
