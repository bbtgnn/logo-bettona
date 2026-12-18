# S2 · Tracciati: editor grande e "Nel marchio" — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (metodo nativo, deciso dall'utente). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Tracciati la curva scelta si modifica in un editor punti grande nell'area principale, accanto al riquadro "Nel marchio" che mostra il marchio dal vivo con in evidenza gli anelli che la usano; la sidebar dice quanti anelli usano ogni curva, duplica le curve di base e importa SVG.

**Architecture:** `RingCanvas.svelte` diventa `CurveEditor.svelte`, l'unico editor punti, con dimensione e modo "sola lettura" (curve di base). Un nuovo `MarkPreview.svelte` disegna `drawableComposition()` con la pipeline esistente; la pipeline marca ogni anello disegnato col suo id, e `mark-highlight.ts` attenua gli anelli che non usano la curva o tratteggia la curva come possibile nuovo anello esterno. `ringsUsingCurve(id)` in `curve-links.ts` è la fonte unica per "×N", "usata da" ed evidenza.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§5 regola 3; §6 "#1 Tracciati — area principale" e "— sidebar"; §7 comportamento editor invariato) e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **S2**).

## Global Constraints

- Lavoro in `.claude/worktrees/s2-tracciati` (branch `feat/s2-tracciati`). Mai `git push` senza chiederlo, mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme** (falsi timeout). Lint: nessun errore nuovo nei file toccati (`bunx eslint <file>` + `bunx prettier --check <file>`).
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues (i suggerimenti su codice preesistente si possono ignorare, dicendolo).
- Test con DOM/canvas → `*.svelte.spec.ts` (browser); logica pura → `*.spec.ts` (node). Le spec mockano `./composition` dove già lo fanno (memoria `composition-mock-id-source`).
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi (`src/lib/messages-parity.spec.ts`). Mai toccare `src/lib/paraglide`. Una chiave rimasta senza usi per questa PR si elimina.
- Parole nei testi: Curva, Anello, curva di base, curva personalizzata, marchio. Mai "path", "slot", "template".
- Comportamento dell'editor invariato (§7): griglia, aggancio, Shift = 45°, un trascinamento = un passo di Annulla (già garantito da `editLibraryCurve` + cronologia di F2).
- Curve di base (`builtin: true`): mai modificabili; nell'editor senza maniglie.
- Fuori da S2: pannello Applica nuovo, prima curva diretta, avviso "Anello N creato" (S3); partenza vuota con le due porte (S4); editor in pannello nella scheda anello (S5).
- Commenti nel codice in inglese, brevi, al presente. Commit convenzionali in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **Editor unico = `CurveEditor.svelte`** (rinomina di `RingCanvas.svelte` con `git mv`). Nuove prop: `size = 320` (lato del canvas in px CSS) e `readonly = false`. Con `readonly` disegna la curva senza punti né maniglie e senza controlli griglia. I controlli seguono il wireframe: base = "Griglia" + "Aggancia"; avanzate chiuse ("Avanzate") = densità + suggerimento Shift.
2. **Evidenza nel marchio = attenuazione degli altri:** gli anelli che usano la curva (partenza o arrivo) restano pieni, gli altri a opacità `0.25`. Con i colori alternati bianco/nero un contorno colorato sparirebbe su metà degli anelli.
3. **Curva non usata** → disegnata in coda agli anelli (posizione dell'anello nuovo, esterno, come `addRingWithCurve`), senza riempimento, contorno tratteggiato `#64748b`, spessore 1.5, `dashArray [6, 4]`. Marchio vuoto = solo la curva tratteggiata (le due porte arrivano in S4).
4. **"Nel marchio" mostra la vista Anelli** (marchio fermo): `ignoreWave` + `ignoreZoneDrive`, morph al valore salvato, sfondo `getCompositionBackgroundColor()`. Niente caleidoscopio né layout.
5. **"×N" conta gli anelli, non gli usi:** un anello che usa la curva come partenza e arrivo conta una volta. Nascosto quando N = 0.
6. **"[copia]" sulle curve di base e "Duplica per modificare"** chiamano `duplicateEntry` e selezionano la copia (gruppo "Curve personalizzate" aperto). Le curve personalizzate tengono rinomina / duplica / elimina come oggi (§7).
7. **Importa SVG in Tracciati** aggiunge una curva col nome del file (`curveNameFromFile`) e la seleziona; SVG non valido → avviso `editor_svg_invalid`, nessuna curva. Il campo file si azzera dopo ogni scelta, così lo stesso file si può riprovare.
8. **Anteprime e `copiesOverride`:** le miniature-anello delle righe "Anello N" del pannello Applica e il popover del selettore libreria usano le copie effettive dell'anello (`resolveRingCopies`). L'anteprima principale di Tracciati diventa `MarkPreview`, che disegna già ogni anello con le sue copie.
9. **Imperfezione rimandata da F3** (nomi inglesi delle curve): le curve di base sono già tradotte da `curveName` (S1). I nomi di curve nuove e copie sono dati dell'utente scritti nella lingua del momento: restano come sono. Nessun task.

## Testi nuovi o cambiati

| Chiave                         | it                                                   | en                                         |
| ------------------------------ | ---------------------------------------------------- | ------------------------------------------ |
| `tracciati_kind_base`          | `curva di base`                                      | `base curve`                               |
| `tracciati_kind_custom`        | `curva personalizzata`                               | `custom curve`                             |
| `tracciati_used_by`            | `usata da: {rings}`                                  | `used by: {rings}`                         |
| `tracciati_unused`             | `non usata nel marchio`                              | `not used in the mark`                     |
| `tracciati_editor_title`       | `Editor curva`                                       | `Curve editor`                             |
| `tracciati_in_mark`            | `Nel marchio`                                        | `In the mark`                              |
| `tracciati_candidate_hint`     | `Tratteggiata: diventerebbe un nuovo anello esterno` | `Dashed: it would become a new outer ring` |
| `tracciati_duplicate_to_edit`  | `Duplica per modificare`                             | `Duplicate to edit`                        |
| `tracciati_base_readonly`      | `Le curve di base non si modificano.`                | `Base curves can't be edited.`             |
| `tracciati_uses_count`         | `Anelli che la usano: {count}`                       | `Rings using it: {count}`                  |
| `curve_editor_empty`           | `Nessuna forma`                                      | `No shape`                                 |
| `curve_editor_advanced`        | `Avanzate`                                           | `Advanced`                                 |
| `tracciati_grid_visible` (val) | `Griglia`                                            | `Grid`                                     |

Da eliminare: `tracciati_points_editor`, `tracciati_grid_options`. "Importa SVG" riusa `editor_import_svg`.

## Review Focus

1. **Trascinamento nell'editor grande mentre "Nel marchio" ridisegna a ogni movimento:** il punto segue il mouse e non salta (l'editor non si ridisegna a metà gesto); alla fine la curva salvata ha il punto spostato. → Task 6 (e2e `curves.e2e.ts` scenario 2 e nuovo e2e "dal vivo").
2. **Curva selezionata che sparisce** (eliminata, o tolta da Annulla dopo un import): la pagina torna alla prima curva di base, intestazione ed editor coerenti, nessun errore. → Task 3.
3. **Curva usata solo come forma di arrivo:** conta in "×N" e "usata da", e il suo anello è in evidenza. → Task 2 (`ringsUsingCurve`) e Task 4.
4. **Anello senza curva o con una curva mancante:** "Nel marchio" disegna gli altri anelli, senza errori. → Task 2.
5. **File non SVG o SVG senza tracciati:** avviso, nessuna curva aggiunta, stesso file riprovabile. → Task 4.

---

### Task 1: `CurveEditor`, l'editor punti unico

**Files:**

- Rename: `src/lib/components/RingCanvas.svelte` → `src/lib/components/CurveEditor.svelte`; `RingCanvas.svelte.spec.ts` → `CurveEditor.svelte.spec.ts`
- Modify: `src/lib/components/RingEditor.svelte`, `RingMorphConfigItem.svelte`, `CustomCurveItem.svelte` (solo import/tag), `src/lib/state/path-library.ts:85` (commento), `messages/it.json`, `messages/en.json`

**Interfaces:**

- Produces: `CurveEditor` con prop `{ templatePath: Path | null; onchange?: (path: Path) => void; gridOptions: GridOptions; ongridoptionschange?: (o: GridOptions) => void; size?: number /* 320 */; readonly?: boolean /* false */ }`. Test id: `curve-editor` (radice), `grid-visible-toggle`, `grid-snap-toggle`, `curve-editor-advanced` (trigger), `grid-density-slider`.

- [ ] **Step 1:** `git mv` dei due file; aggiorna import, tag e nome del `describe`. `bunx vitest --run src/lib/components` → PASS (solo rinomina).
- [ ] **Step 2: Test che falliscono** in `CurveEditor.svelte.spec.ts`:

```ts
it('shows grid and snap at once, density under Advanced', ...)
// grid-visible-toggle e grid-snap-toggle visibili; grid-density-slider assente;
// click su curve-editor-advanced → grid-density-slider visibile
it('draws at the size it is given', ...)        // size 480 → canvas.width/height CSS = 480
it('a read-only editor has no grid controls and ignores drags', ...)
// readonly: nessun grid-*-toggle; drag da (160,88) a (200,120) come negli altri test → onchange mai chiamato
it('says there is no shape when it has none', ...) // templatePath null → testo "Nessuna forma"
```

Il test `renders the visible/snap toggles and density slider` esistente si adatta al primo test sopra. I due test "after a drag" restano invariati (size 320 di default).

- [ ] **Step 3:** FAIL → implementa: `size` su `width`/`height` del canvas; con `readonly` `draw` esce dopo aver disegnato la curva (niente cerchi né handler) e i controlli non si rendono; avanzate in `Collapsible` chiuso; testo vuoto da `curve_editor_empty`. Testi della tabella (`curve_editor_*`, `tracciati_grid_visible`); elimina `tracciati_grid_options`. → PASS.
- [ ] **Step 4:** autofixer sui 4 `.svelte`; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 5: Commit** `refactor(curves): one points editor, CurveEditor, with size and read-only mode`

### Task 2: "Nel marchio": anelli che usano la curva e anteprima

**Files:**

- Modify: `src/lib/state/curve-links.ts`, `src/lib/geometry/render-pipeline.ts` (dopo `ringPath.fillColor = …`)
- Create: `src/lib/geometry/mark-highlight.ts`, `src/lib/components/MarkPreview.svelte`
- Test: `src/lib/state/curve-links.svelte.spec.ts`, `src/lib/geometry/render-pipeline.svelte.spec.ts`, nuovi `src/lib/geometry/mark-highlight.svelte.spec.ts`, `src/lib/components/MarkPreview.svelte.spec.ts`

**Interfaces:**

- Produces:
  - `ringsUsingCurve(id: string): number[]` in `curve-links.ts` — indici degli anelli che usano la curva come partenza o arrivo, ordinati, senza ripetizioni.
  - Pipeline: ogni anello disegnato ha `ringPath.data.ringId = ring.id`.
  - `mark-highlight.ts`: `export const CANDIDATE_RING_ID = 'mark-preview-candidate'`; `highlightRings(layer: paper.Layer, highlighted: ReadonlySet<string>): void` (gli item con `data.ringId` non in `highlighted` e diverso dal candidato → `opacity = 0.25`; il candidato → senza riempimento, contorno `#64748b`, `strokeWidth 1.5`, `dashArray [6, 4]`).
  - `MarkPreview` con prop `{ curveId: string; size?: number /* 360 */ }`, test id `mark-preview`.

- [ ] **Step 1: Test che falliscono**

```ts
// curve-links
it('lists each ring using a curve once, as start or arrival', ...)
// anello 0 shape 'u1' + arrival 'u1', anello 1 nessuna, anello 2 arrival 'u1' → [0, 2]
it('a curve no ring uses is used by none', ...) // → []
// render-pipeline
it('tags every drawn ring with its id', ...)    // 2 anelli → children con data.ringId ['r1','r0'] (ordine di disegno), uno saltato non ha item
// mark-highlight
it('dims the rings that do not use the curve', ...)  // opacity 1 per highlighted, 0.25 per gli altri
it('draws the candidate dashed and unfilled', ...)   // fillColor null, dashArray [6,4], strokeColor #64748b
// MarkPreview (pipeline mockata come in paths-preview-copies.svelte.spec.ts)
it('draws the mark as it is when a ring uses the curve', ...) // rings passati = composition.rings risolti, nessun candidato
it('adds the curve as a new outer ring when no ring uses it', ...) // ultimo anello: id CANDIDATE_RING_ID, templatePath = path della curva
it('draws the mark with each ring\'s own copies', ...) // composition.copies 8, anello con copiesOverride 5 → passato com'è
it('redraws when the curve changes', ...)          // updateEntryPath → nuova chiamata a render con la forma nuova
it('a ring without a curve does not stop the others', ...) // curveId null → render chiamato, nessun errore
it('shows the mark still', ...)                    // render chiamato con ignoreWave: true, ignoreZoneDrive: true
```

- [ ] **Step 2:** FAIL → implementa. `MarkPreview` usa `paperCanvas` + `createRenderPipeline`, `drawableComposition()`, `findCurve(curveId)`, `ringsUsingCurve`; dopo `render` dipinge lo sfondo come `paintBackground` di `preview-presenter.svelte.ts` (colore `getCompositionBackgroundColor()`, dietro a tutto) e chiama `highlightRings` con gli id degli anelli che usano la curva. Viewport `{ width: size, height: size, padding: 20 }`. → PASS.
- [ ] **Step 3:** autofixer su `MarkPreview.svelte`; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): mark preview that highlights the rings using a curve`

### Task 3: Area principale di Tracciati

**Files:**

- Modify: `src/routes/paths/+page.svelte`, `src/lib/components/CustomCurveItem.svelte`, `messages/*.json`
- Test: `src/routes/paths/page.svelte.spec.ts`, `src/lib/components/CustomCurveItem.svelte.spec.ts`; elimina `src/routes/paths/paths-preview-copies.svelte.spec.ts` (coperto da `MarkPreview`)

**Interfaces:**

- Consumes: `CurveEditor` (Task 1), `MarkPreview`, `ringsUsingCurve` (Task 2), `editLibraryCurve`, `updateEntryGridOptions`, `duplicateEntry`, `ringNames`, `curveName`.
- Produces: test id `tracciati-curve-header`, `tracciati-editor` (contiene il `CurveEditor`), `tracciati-duplicate-to-edit`, `tracciati-in-mark`; restano `tracciati-preview` (contenitore dell'area) e `tracciati-apply`.

- [ ] **Step 1: Test che falliscono** in `page.svelte.spec.ts`:

```ts
it('heads the curve with its kind and the rings that use it', ...)
// 'u1' "Petali" usata da anelli 1 e 3 (nomi: Anello 2, "Onde") →
// header "Petali · curva personalizzata · usata da: Anello 2, Onde"
it('says when no ring uses the curve', ...)     // "Curva 1 · curva di base · non usata nel marchio"
it('edits a custom curve in the main editor', ...) // tracciati-editor ha i controlli griglia; grid-snap-toggle → entry.gridOptions.snap true
it('shows a base curve without handles and offers a copy to edit', ...)
// builtin-0: nessun grid-snap-toggle; click tracciati-duplicate-to-edit →
// nuova curva "Curva 1 (copia)" selezionata (header col suo nome), editor con controlli
it('goes back to the first base curve when the selected one disappears', ...)
// seleziona 'u1', deleteCurveWithUndo → header "Curva 1 · curva di base …", nessun errore
it('shows the dashed hint only when no ring uses the curve', ...) // tracciati_candidate_hint presente/assente
```

In `CustomCurveItem.svelte.spec.ts` togli `persists a grid option toggle onto the entry` (spostato sopra).

- [ ] **Step 2:** FAIL → implementa. Area principale: riga d'intestazione (`curveName · tipo · usata da / non usata`, separatore `·`); sotto, in `flex flex-wrap gap-6`, il blocco "Editor curva" (`CurveEditor size={400}`, `readonly={selected.builtin}`, `onchange` → `editLibraryCurve(selected.id, path)`; per le curve di base sotto l'editor `tracciati_base_readonly` + bottone `tracciati-duplicate-to-edit`) e il blocco "Nel marchio" (`MarkPreview curveId={selected.id} size={400}`, sotto l'eventuale `tracciati_candidate_hint`); sotto ancora `tracciati-apply` com'è, con `ApplyToRingSheet`. Togli `RingPreview` dalla pagina. In `CustomCurveItem` togli il `Collapsible` dell'editor e i suoi import; elimina `tracciati_points_editor`. → PASS.
- [ ] **Step 3:** autofixer sui 2 `.svelte`; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): large curve editor and "In the mark" in the main area`

### Task 4: Sidebar: ×N, [copia], Importa SVG

**Files:**

- Modify: `src/routes/paths/+page.svelte`, `src/lib/components/CustomCurveItem.svelte`, `messages/*.json`
- Test: `src/routes/paths/page.svelte.spec.ts`, `src/lib/components/CustomCurveItem.svelte.spec.ts`

**Interfaces:**

- Consumes: `ringsUsingCurve` (Task 2), `duplicateEntry`, `addCurve`, `importSvg(file, scope)` da `$lib/geometry/svg-import`, `curveNameFromFile`, `showToast`.
- Produces: test id `curve-uses-{id}` (badge "×N", `title` = `tracciati_uses_count`), `base-copy-{id}`, `tracciati-import` (bottone), `tracciati-import-input` (input file nascosto, `accept=".svg,image/svg+xml"`).

- [ ] **Step 1: Test che falliscono**

```ts
// page.svelte.spec.ts
it('counts the rings that use each curve', ...)
// builtin-0 usata da anelli 0 e 1 → curve-uses-builtin-0 "×2"; builtin-1 inutilizzata → nessun badge
it('counts a ring using a curve as start and arrival once', ...) // 'u1' su anello 0 shape+arrival → "×1"
it('copies a base curve from the list and selects the copy', ...)
// base-copy-builtin-0 → nuova curva personalizzata selezionata; builtin-0 invariata
it('imports an SVG as a new curve named after the file', ...)
// setInputFiles su tracciati-import-input con File(['<svg …><path d="M0 0 L10 10 L20 0"/></svg>'], 'onda.svg')
// → nuova curva "onda" selezionata; history.commit(); history.undo() → curva sparita, header su Curva 1
it('a file without a usable shape adds nothing and says why', ...)
// File(['ciao'], 'nota.svg') → nessuna curva nuova, toast con editor_svg_invalid; input.value === ''
```

- [ ] **Step 2:** FAIL → implementa. Badge "×N" nella riga delle curve di base e in `CustomCurveItem` (accanto al nome), solo per N > 0. Bottone `[copia]` (`Copy`, `aria-label` `tracciati_duplicate_to_edit`) sulle righe di base. Accanto a "Crea curva" un bottone "Importa SVG" che apre l'input nascosto; un `PaperScope` dedicato all'import come in `RingEditor.svelte:76-78`. → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): ring count, copy of base curves and SVG import in the list`

### Task 5: Anteprime con le copie dell'anello

**Files:**

- Modify: `src/lib/components/ApplyToRingSheet.svelte:81-87`, `LibraryPickerSheet.svelte`, `RingEditor.svelte:195`, `RingMorphConfigItem.svelte:150`
- Test: `ApplyToRingSheet.svelte.spec.ts`, `LibraryPickerSheet.svelte.spec.ts`

**Interfaces:**

- Consumes: `resolveRingCopies(ring, globalCopies)` da `$lib/geometry/ring-copies`.
- Produces: `LibraryPickerSheet` prop nuova `copies?: number` (default `composition.copies`).

- [ ] **Step 1: Test che falliscono** (pipeline mockata, si leggono le `copies` passate):

```ts
it('previews each ring with its own copies', ...)   // composition.copies 8, anello 0 copiesOverride 5 → riga 0 disegnata con 5, "Nuovo anello" con 8
it('the library picker previews with the copies it is given', ...) // copies 5, hover su una voce → popover disegnato con 5
```

- [ ] **Step 2:** FAIL → implementa; `RingEditor` e `RingMorphConfigItem` passano `resolveRingCopies(ring, composition.copies)`. → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `fix(previews): ring previews use the ring's own copies`

### Task 6: Prove nell'app, gate e verifica

**Files:**

- Modify: `src/routes/(app)/curves.e2e.ts` (`openCurveEditor`), `src/routes/paths/path-manager.e2e.ts`

- [ ] **Step 1:** `openCurveEditor(page, id)` diventa: `nav-paths` → click `custom-name-${id}` → `getByTestId('tracciati-editor').locator('canvas')`.
- [ ] **Step 2: e2e nuovi** in `path-manager.e2e.ts` (lingua `it`, seme come in `curves.e2e.ts`):
  1. `the header names the rings that use the curve`: due anelli, il secondo su `builtin-3` → selezionando "Curva 4": header con "usata da: Anello 2", `curve-uses-builtin-3` "×1".
  2. `dragging a point changes the mark live`: curva personalizzata usata da un anello; screenshot del canvas di `tracciati-in-mark` prima, trascinamento di un punto nell'editor, screenshot dopo diverso; curva salvata cambiata; un solo ↶ la riporta com'era.
  3. `a base curve cannot be edited, only duplicated`: "Curva 1" → `tracciati-duplicate-to-edit` → header "Curva 1 (copia) · curva personalizzata", trascinamento possibile.
  4. `importing an SVG adds a curve`: `setInputFiles` con un SVG in memoria → riga nuova col nome del file.
- [ ] **Step 3:** `bunx playwright test path-manager curves` → PASS; poi `--repeat-each=3` su `path-manager` → PASS; poi gate completo (check, unità, e2e, separati).
- [ ] **Step 4: Commit** `test(paths): end-to-end checks for the curve editor and mark preview`
- [ ] **Step 5:** Verifica nel browser con la skill `run`: editor grande, evidenza, tratteggio, trascinamento dal vivo, ↶, IT/EN. Poi revisione finale indipendente su tutto il branch + un giro di correzioni.
