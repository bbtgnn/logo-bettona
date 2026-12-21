# M2 · Colori senza automatismi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (metodo nativo, deciso dall'utente). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** I colori cambiano solo quando il designer lo chiede. Gli schemi sono due, Monocromatico e Tavolozza; "Manuale" sparisce e diventa un'eccezione di colore sul singolo anello ("\*", ↺). Un anello nuovo prende il colore che continua lo schema; aggiungere, duplicare, eliminare o riordinare anelli non ricolora gli altri. "Riapplica schema" (Monocromatico) e "Rimescola" (Tavolozza) ricolorano a richiesta e rispettano le eccezioni. Chi era in Manuale ritrova i suoi colori come eccezioni, con lo stesso aspetto.

**Architecture:** L'anello salva il colore dello schema (`color`, come oggi) e un'eventuale eccezione (`colorOverride`), come M1 fa per l'altezza. `resolveRingColor` dà il colore effettivo e `resolveRing` lo mette nell'anello disegnabile, così il disegno (`render-pipeline.ts`) non cambia. Le regole di colore sono funzioni pure in `color/apply.ts` (deterministiche, tranne "Rimescola" che riceve il generatore casuale). `composition.ts` le chiama solo nelle azioni di colore esplicite. Conversione: composizione v3 → v4 e modalità colori v1 → v2, con la copia di sicurezza di F1.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§ trasversali punto 4 "Colori senza automatismi"; §6 "#2 Anelli — sidebar" blocco Colori e "#2 Scheda anello aperta" riga Colore; §8 "Manuale sparisce → eccezione colore per anello") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **M2**, punto d'attenzione 1).

## Global Constraints

- Lavoro in `.claude/worktrees/m2-colori` (branch `feat/m2-colori`). `git push` solo a fine lavoro, per consegnare il branch; mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme**. Lint: nessun errore nuovo nei file toccati.
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues.
- Test con DOM/localStorage → `*.svelte.spec.ts`; logica pura → `*.spec.ts`. Componenti in inglese e senza CSS; `target` dentro `props`.
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi; una chiave rimasta senza usi si elimina.
- Parole: Schema, Monocromatico, Tavolozza, Riapplica schema, Rimescola, eccezione, eredita. Mai "Manuale", "Override" nei testi.
- Un salvataggio esistente si apre con lo stesso aspetto; prima di riscriverlo c'è la copia di sicurezza di F1 (`bettona-backup:composition:v3`, `bettona-backup:color-mode:v1`). La conversione non è un passo di Annulla.
- Ogni azione di colore è un passo di Annulla (cronologia di F2; un trascinamento nel selettore = un passo, assestamento 400 ms).
- Fuori da M2: sfondo (`getCompositionBackgroundColor`, "Includi sfondo" in Esporta) resta com'è fino a C1; lista anelli con campione colore (M3).
- Commenti in inglese, brevi, al presente. Commit convenzionali in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **Modello:** `RingBase.colorOverride?: string | null` (assente/null = segue lo schema). `ring.color` resta ed è il colore che lo schema ha dato all'anello. `DrawableRing.color` è il colore effettivo (`colorOverride ?? color`). `ColorMode = 'monochrome' | 'palette'`.
2. **Colore che continua lo schema** (`nextSchemeColor`, deterministico; `previous` = `color` dell'anello accanto, quello più esterno finora, senza guardare la sua eccezione):
   - Monocromatico: nessun anello → primaria; altrimenti `previous === primary ? secondary : primary`.
   - Tavolozza: il colore che segue `previous` nella tavolozza, ricominciando dall'inizio; `previous` assente o fuori dalla tavolozza → il primo colore.
   - Serve anche alla curva tratteggiata di Tracciati (`mark-scene.ts`): mostra il colore che l'anello nuovo avrebbe.
3. **Azioni che non ricolorano mai:** aggiungere (l'anello nuovo prende `nextSchemeColor`, gli altri restano), duplicare (la copia ha colore ed eccezione dell'originale), eliminare, riordinare, "Carica marchio Bettona" (colori di giugno, come oggi).
4. **Azioni di colore esplicite** (cambiano `color`, mai `colorOverride`):
   - Scegliere lo schema, o una tavolozza diversa da quella attiva, o aggiungerne una (diventa attiva) → `schemeColors`: Monocromatico alterna dall'anello esterno (primaria fuori, come `applyMonochrome` oggi); Tavolozza rimescola.
   - Cliccare la tavolozza già attiva → niente.
   - "Riapplica schema" (Monocromatico) e "Rimescola" (Tavolozza) → `reapplyScheme()` = `schemeColors` sullo schema attivo.
   - Modificare la tavolozza attiva → `remapColors`: ogni anello con un vecchio colore della tavolozza prende il nuovo colore nella stessa posizione (Monocromatico: [primaria, secondaria]). Un colore sparito, senza posizione corrispondente, diventa `nextSchemeColor` dell'anello accanto (già rimappato). Un colore che non era nella tavolozza resta.
   - Eliminare una tavolozza → se era quella attiva, diventa attiva quella che prende il suo posto (o l'ultima) e i colori si riapplicano; se era prima di quella attiva, l'indice scende di uno e nessun colore cambia; se era dopo, niente.
5. **Rimescola:** come `applyPalette` di oggi (due anelli vicini mai uguali, se la tavolozza ha almeno 2 colori), con `random` come parametro (default `Math.random`) per i test.
6. **Indice della tavolozza attiva:** `activePaletteIndex()` = `colorMode.palette` limitato a 0…(numero di tavolozze dello schema − 1). Lo usano gli editor delle tavolozze e le azioni di colore. L'indice salvato non si riscrive al caricamento. `getCompositionBackgroundColor` resta intatto: lo rifà C1.
7. **Eccezione colore:** `setRingColorOverride(index, color | null)` accetta solo esadecimali `#rgb` o `#rrggbb` (altro → niente); null toglie l'eccezione. Un'eccezione uguale al colore dello schema resta eccezione finché non si preme ↺ (come M1).
8. **Conversione da Manuale:**
   - `colorMode` passa a versione 2 e `'manual'` (o un modo sconosciuto) diventa `'monochrome'`.
   - La composizione passa a versione 4. Quando la modalità colori salvata (`localStorage['color-mode']`, letta grezza) è `'manual'`, ogni anello senza eccezione prende `color` = colore Monocromatico della sua posizione (`applyMonochrome` sulla tavolozza Monocromatica con l'indice salvato, limitato). Se il suo colore salvato è diverso, quello diventa `colorOverride`.
   - Gira a ogni caricamento ma è idempotente: un anello con eccezione resta com'è.
   - Funziona perché la composizione si carica prima di `colorMode`: `composition.ts` importa `composition-persistence` prima di creare `colorMode`. Lo verifica l'e2e del Task 5.
9. **Normalizzazione:** un `colorOverride` salvato che non è un esadecimale valido sparisce.
10. **Editor Tavolozza:** il campo dei colori conferma con Invio o uscendo dal campo; Esc annulla (come `SliderField` in M1). Così un esadecimale scritto a metà non toglie colori agli anelli. I campioni sono chiave-indice, così due colori uguali non rompono la lista.

## Testi nuovi o cambiati

| Chiave             | it                             | en                          |
| ------------------ | ------------------------------ | --------------------------- |
| `colors_scheme`    | `Schema`                       | `Scheme`                    |
| `colors_reapply`   | `Riapplica schema`             | `Reapply scheme`            |
| `colors_reshuffle` | `Rimescola` (era "Rimescola colori") | `Reshuffle` (era "Reshuffle colors") |
| `colors_reset`     | `Torna al colore dello schema` | `Back to the scheme's color` |

Da eliminare: `editor_color_manual`. Restano: `editor_colors`, `editor_color`, `editor_color_monochrome`, `editor_color_palette`, `mark_inherits`, `mark_exception`.

## Review Focus

1. **Esadecimale scritto a metà nel campo Tavolozza** ("#ff0000, #00f" mentre si scrive "#00ff00"): finché non si conferma, nessun anello cambia colore. → Task 4.
2. **Tavolozza con due colori uguali** ("#000000, #000000"): nessun errore, i campioni si vedono. → Task 4.
3. **Indice salvato oltre le tavolozze** (`palette: 5` con una sola Monocromatica): l'editor evidenzia e modifica l'ultima tavolozza; aggiungere un anello usa quella; niente errori. → Task 2.
4. **Eliminare una tavolozza prima di quella attiva:** resta attiva la stessa tavolozza, nessun colore cambia. → Task 2.
5. **Salvataggio in Manuale con colori uguali allo schema o eccezioni non valide** (`colorOverride: 'red'` o `3`): nessuna eccezione inutile; quelle non valide spariscono; l'aspetto non cambia. → Task 3.

---

### Task 1: Regole di colore pure ed eccezione nel disegno

**Files:**
- Modify: `src/lib/color/apply.ts`, `src/lib/types.ts` (RingBase), `src/lib/state/ring-curves.ts` (`resolveRing`)
- Create: `src/lib/color/ring-color.ts`
- Test: `src/lib/color/apply.spec.ts`, `src/lib/color/ring-color.spec.ts`, `src/lib/state/ring-curves.spec.ts`

**Interfaces:**
- Produces:
  - `type Scheme = { mode: 'monochrome'; palette: MonochromePalette } | { mode: 'palette'; palette: FullPalette }`
  - `isHexColor(value: unknown): value is string` (`#rgb` / `#rrggbb`)
  - `nextSchemeColor(scheme: Scheme, previous: string | undefined): string`
  - `schemeColors(scheme: Scheme, count: number, random?: () => number): string[]` (mono = `applyMonochrome`; palette = `applyPalette`)
  - `applyPalette(palette, count, random = Math.random)`
  - `remapColors(colors: string[], from: string[], to: string[], scheme: Scheme): string[]`
  - `resolveRingColor(ring: { color: string; colorOverride?: string | null }): string` in `ring-color.ts`
  - `RingBase.colorOverride?: string | null`
- `applyColors` (with its `'manual'` case) is removed. Task 2 replaces its one caller.

- [ ] **Step 1: Write the failing tests**

Add these to `apply.spec.ts` and drop the `applyColors` describe:
- `nextSchemeColor`:
  - mono → `undefined` gives primary;
  - previous primary gives secondary;
  - previous secondary gives primary;
  - previous `#123456` (not in the palette) gives primary;
  - palette `['#a','#b','#c']` (use 6-digit values) → `undefined` gives `#a`, `#a` gives `#b`, `#c` gives `#a`, unknown gives `#a`;
  - one-colour palette gives that colour.
- `applyPalette` with `random = () => 0` is deterministic and never puts the same colour on two neighbours (palette of 3, 6 rings).
- `remapColors`:
  - with `from` = [p, s] and `to` = [P, s], the rings `[p, s, p]` become `[P, s, P]`;
  - a colour that is not in `from` stays;
  - palette `[a,b,c]` → `[a,b]`: rings `[a, c, b]` become `[a, nextSchemeColor(a) = b, b]`. The lost `c` goes to `nextSchemeColor` of the already-remapped ring before it, or to the first colour when it is ring 0.
- `isHexColor`: `#fff` and `#A1b2C3` true; `red`, `#ffff`, `3` and `null` false.

In `ring-color.spec.ts`: `resolveRingColor({color:'#000000'})` gives `#000000`; with `colorOverride '#ff0000'` it gives `#ff0000`; with `colorOverride: null` it gives `color`.

In `ring-curves.spec.ts`: `resolveRing` of a ring with `color '#000000', colorOverride '#ff0000'` → `.color === '#ff0000'`.

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/color src/lib/state/ring-curves.spec.ts`
Expected: FAIL. The new functions are not exported, and the `resolveRing` colour is `#000000`.

- [ ] **Step 3: Implement**

`apply.ts` gets the signatures above, and `ring-color.ts` gets `resolveRingColor`. In `resolveRing`, add `color: resolveRingColor(ring)` after `...base`. Add `colorOverride` to `RingBase`, with the comment `// null/absent = follows the colour scheme`.

- [ ] **Step 4: Run them to verify they pass**

Run: `bunx vitest --run src/lib/color src/lib/state/ring-curves.spec.ts`
Expected: PASS. `bun run check` errors are expected only where `applyColors` is used (`composition.ts`), and Task 2 fixes them. Record that as a ruling if it happens.

- [ ] **Step 5: Commit**

`feat(color): pure scheme rules and a ring's own colour as an exception`

### Task 2: Nessuna ricolorazione automatica; azioni di colore esplicite

**Files:**
- Modify: `src/lib/state/composition.ts`, `src/lib/state/mark-scene.ts`
- Test:
  - create `src/lib/state/composition.colors.spec.ts`;
  - modify `src/lib/state/composition.duplicate-ring.spec.ts` (drop `colorMode.mode = 'manual'`);
  - modify `src/lib/state/mark-scene.spec.ts` (or the existing spec of `markScene`).

**Interfaces:**
- Consumes (Task 1): `Scheme`, `nextSchemeColor`, `schemeColors`, `remapColors`, `isHexColor`.
- Produces:
  - `activePaletteIndex(): number`;
  - `activeScheme(): Scheme` (missing palette → `{primary:'#000000',secondary:'#ffffff',background:'#ffffff'}` / `{colors:['#000000','#ffffff']}`);
  - `nextRingColor(): string` (the scheme colour after the outermost ring's `color`);
  - `reapplyScheme(): void` (replaces `reshuffle`);
  - `setRingColorOverride(index: number, color: string | null): void`.
  - Unchanged signatures: `setColorMode`, `setActivePalette`, `add*/update*/remove*Palette`, `addRingWithCurve`, `duplicateRing`, `removeRingFromComposition`, `reorderRings`.

- [ ] **Step 1: Write the failing tests** (`composition.colors.spec.ts`; start each test with `composition.rings = []`, `colorMode.mode = 'monochrome'`, `colorMode.palette = 0` and the default palettes)
  - `adding a ring in Monochrome does not flip the others`: add 3 rings, take their colours, add a 4th → the first 3 are the same, and the 4th is the opposite of the 3rd.
  - `the first ring gets the primary colour`.
  - `in Palette the new ring continues the palette`: `fullPalettes[0]`, add 3 → colours 0, 1 and 2 of the palette.
  - `reordering, removing and duplicating never recolour`: in Palette, the colours by ring id stay the same after `reorderRings(0,2)`, `removeRingFromComposition(1)` and `duplicateRing(0)` (the copy has the original's colour).
  - `reapplyScheme keeps exceptions`: an exception on ring 1, then Palette and `reapplyScheme()` → ring 1 keeps `colorOverride`, and its `color` is from the palette.
  - `choosing the active palette again changes nothing`; `choosing another palette recolours`.
  - `editing the active monochrome palette maps the colours`: primary `#000000` → `#ff0000` puts the rings that had `#000000` on `#ff0000`, and the others stay.
  - `removing a palette before the active one keeps it active`: 3 full palettes, active 2, remove 0 → `activePaletteIndex() === 1`, the same colours array, and the ring colours do not change.
  - `a saved index beyond the palettes falls back to the last`: `colorMode.palette = 5` with 1 mono palette → `activePaletteIndex() === 0`, and a new ring gets the primary colour.
  - `setRingColorOverride`: `'#ff0000'` sets it; `'red'` changes nothing; `null` takes it away.
  - In `mark-scene`: the dashed candidate ring has `nextRingColor()`.

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/state/composition.colors.spec.ts src/lib/state/mark-scene`
Expected: FAIL (missing exports, flipped colours, recolour on reorder).

- [ ] **Step 3: Implement** in `composition.ts`, following decisions 2 to 7:
  - remove `applyColorMode` and `reshuffle`;
  - `newRing(curveId)` keeps `color: '#000000'`;
  - `addRingWithCurve` sets `color: nextRingColor()`;
  - `duplicateRing`, `removeRingFromComposition` and `reorderRings` lose the recolour;
  - palette actions follow decision 4;
  - `mark-scene.ts` uses `nextRingColor()` for the candidate.

- [ ] **Step 4: Run them to verify they pass, then the state suite**

Run: `bunx vitest --run src/lib/state src/lib/color`
Expected: PASS.

- [ ] **Step 5: Commit**

`feat(color): colours change only when the designer asks; a new ring continues the scheme`

### Task 3: Via "Manuale": conversione dei salvataggi

**Files:**
- Modify:
  - `src/lib/types.ts` (`ColorMode`);
  - `src/lib/state/stored-shapes.ts` (`COLOR_MODES`);
  - `src/lib/state/composition.ts` (`colorMode` version 2);
  - `src/lib/state/composition-persistence.svelte.ts` (version 4, `manualColorsAsExceptions`, valid `colorOverride`).
- Test: `src/lib/state/composition-persistence.svelte.spec.ts`, `src/lib/state/stored-shapes.spec.ts` (or wherever `normalizeColorMode` is tested), and the spec files that expect composition version 3 (`grep -rn "\$version" src --include=*.spec.ts`).

**Interfaces:**
- Produces:
  - `manualColorsAsExceptions(c: Composition, palette: number): Composition` (exported, pure);
  - `COMPOSITION_STORAGE_VERSION = 4`.

- [ ] **Step 1: Write the failing tests**
  - `manualColorsAsExceptions`: mono palette black/white, 3 rings with colours `['#ff0000', '#000000', '#00ff00']`. The scheme (outermost primary) gives `['#000000', '#ffffff', '#000000']`. Expected:
    - `color` becomes the scheme colours;
    - `colorOverride` becomes `['#ff0000', '#000000', '#00ff00']` (ring 1's colour differs from the scheme's `#ffffff`, so it becomes an exception);
    - a ring whose colour equals the scheme colour gets no `colorOverride`;
    - a ring that already has `colorOverride` is unchanged;
    - running it twice gives the same result;
    - palette index 9 is clamped to the last mono palette.
  - `normalizeComposition` drops `colorOverride: 'red'` and `colorOverride: 3`, and keeps `'#ff0000'`.
  - `normalizeColorMode({mode:'manual', palette:1})` gives `{mode:'monochrome', palette:1}`.
  - In the persistence spec (browser, fresh import as in M1):
    - setup: `localStorage['color-mode'] = {$version:1,data:{mode:'manual',palette:0}}` and a v3 composition with free colours;
    - after loading, the rings have the exceptions;
    - `bettona-backup:composition:v3` exists;
    - the stored `$version` is 4.

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/state/composition-persistence.svelte.spec.ts src/lib/state/stored-shapes`
Expected: FAIL.

- [ ] **Step 3: Implement**
  - `createPersistedComposition`'s `normalize` reads `localStorage.getItem('color-mode')` (in try/catch, parsing envelope or bare data). When the mode is `'manual'`, it applies `manualColorsAsExceptions(saved, palette)` before `linkToLibrary`.
  - `normalizeComposition` filters out invalid `colorOverride` values.
  - Update the version-3 expectations to 4: the specs and `curves.e2e.ts`, `mark.e2e.ts` where they read `$version`.

- [ ] **Step 4: Run them to verify they pass; then `bun run check`**

Expected: PASS. Check errors remain only in the `.svelte` files that still name `'manual'`, and Task 4 removes them. Record that as a ruling if it happens.

- [ ] **Step 5: Commit**

`feat(color): Manual mode becomes per-ring colour exceptions, same look`

### Task 4: Interfaccia: blocco Colori, editor Tavolozza, colore nella scheda anello

**Files:**
- Modify:
  - `src/lib/components/ColorsSection.svelte`;
  - `src/lib/components/FullPaletteEditor.svelte`;
  - `src/lib/components/MonochromePaletteEditor.svelte`;
  - `src/lib/components/RingEditor.svelte`;
  - `messages/it.json` and `messages/en.json`.
- Create: `src/lib/components/InheritableColor.svelte`
- Test:
  - create `src/lib/components/ColorsSection.svelte.spec.ts`;
  - create `src/lib/components/InheritableColor.svelte.spec.ts`;
  - create `src/lib/components/FullPaletteEditor.svelte.spec.ts`;
  - modify `src/lib/components/RingEditor.svelte.spec.ts`.

**Interfaces:**
- Consumes (Task 2): `activePaletteIndex`, `reapplyScheme`, `setRingColorOverride`, `resolveRingColor`.
- Produces:
  - `InheritableColor` props: `label`, `inherited: string`, `override: string | null | undefined`, `onchange(color: string)`, `onreset()`, `testid`.
  - testids: `{testid}-input` (type=color), `{testid}-state` ("eredita"/"\*"), `{testid}-reset` (only with an exception; aria-label `colors_reset`).
  - In RingEditor: `testid="ring-color-{index}"`, always visible.
  - In ColorsSection: `colors-mode-monochrome`, `colors-mode-palette`, `colors-reapply` (Monocromatico, text `colors_reapply`), `colors-reshuffle` (Tavolozza, text `colors_reshuffle`).
  - In FullPaletteEditor: `palette-colors-input`.

- [ ] **Step 1: Write the failing tests**
  - ColorsSection:
    - only two mode buttons, and no "Manual" button;
    - "Reapply scheme" in Monochrome, "Reshuffle" in Palette;
    - a click calls `reapplyScheme` (real state: after the click a ring with a wrong colour gets the scheme colour, and the exception stays).
  - InheritableColor:
    - shows "inherits" with no override, and "\*" plus a reset button with one;
    - an input event calls `onchange` with the value;
    - reset calls `onreset`.
  - FullPaletteEditor:
    - after typing `#ff0000, #00f` and before Enter, the ring colours are unchanged;
    - after Enter the palette is updated;
    - Escape restores the text;
    - a palette `['#000000','#000000']` renders two swatches without error.
  - RingEditor: `ring-color-0-input` exists in Monochrome; choosing a colour sets `colorOverride`; `ring-color-0-reset` removes it.

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/components/ColorsSection src/lib/components/InheritableColor src/lib/components/FullPaletteEditor src/lib/components/RingEditor`
Expected: FAIL.

- [ ] **Step 3: Implement**
  - The components above. The editors use `activePaletteIndex()` instead of `colorMode.palette`.
  - ColorsSection: label `colors_scheme`, two buttons, the palette editor, and the reapply/reshuffle button (the Shuffle icon for Rimescola).
  - Delete `editor_color_manual` and update `colors_reshuffle`.
  - Run the autofixer on every touched `.svelte` file.

- [ ] **Step 4: Run them to verify they pass; then `bun run check` (0 errors) and the full unit suite**

Run: `bun run check && bunx vitest --run`
Expected: 0 errors; all tests pass.

- [ ] **Step 5: Commit**

`feat(ui): Colours block with two schemes, and a ring colour that can be an exception`

### Task 5: End-to-end

**Files:**
- Create: `src/routes/(app)/colors.e2e.ts`
- Modify: e2e files that set `color-mode` to `manual` or read `$version` 3 (`grep -rn "manual\|\$version" src/routes --include=*.e2e.ts`)

- [ ] **Step 1: Write the e2e tests** (in Italian, seeding storage as in `mark.e2e.ts`)
  - `adding a ring keeps the others' colours`: start from the Bettona mark; add a ring from Tracciati ("Usa in un anello nuovo"); the stored colours of the first 4 rings are unchanged.
  - `reordering in Tavolozza keeps colours`: Tavolozza; drag ring 1 below ring 3; the colours by ring id are unchanged.
  - `a ring colour exception and ↺`:
    - open ring 2 and set the colour (via `fill` on the color input) → `*` appears and the canvas changes;
    - ↺ → "eredita" comes back;
    - ↶ brings the exception back.
  - `Riapplica schema keeps exceptions`.
  - `a Manual save opens with the same look`:
    - save A: composition v3 with free colours, `color-mode` v1 `manual`;
    - screenshot the canvas after loading save B;
    - save B: the same colours as the expected v4 with exceptions, `color-mode` v2 `monochrome`;
    - reload save A: the screenshot is byte-identical; ↶ is off;
    - backups `bettona-backup:composition:v3` and `bettona-backup:color-mode:v1` exist;
    - the stored mode is `monochrome`.

- [ ] **Step 2: Run them**

Run: `bun run test:e2e`
Expected: the new tests pass, and so do all the others (fix version expectations if missed in Task 3).

- [ ] **Step 3: Commit**

`test(color): end-to-end checks for colours without automatic changes`

### Task 6: Gate e verifica nel browser

- [ ] `bun run check` (0 errori) · `bunx vitest --run` · `bun run test:e2e` (separati). Eslint sui file toccati: niente errori nuovi.
- [ ] Browser (`bun run dev`):
  - Marchio Bettona → aggiungi un anello da Tracciati: gli altri non cambiano;
  - Tavolozza → riordina: nessun cambio;
  - eccezione colore + ↺;
  - "Riapplica schema" e "Rimescola";
  - EN;
  - console pulita.
