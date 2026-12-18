# S4 · Partenza vuota e marchio Bettona — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (metodo nativo, deciso dall'utente). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al primo avvio il marchio è vuoto e offre due porte: "Usa questa curva / Scegli una curva" e "Parti dal marchio Bettona" (i 4 anelli di giugno con morph, Play anima subito). Le stesse porte compaiono nelle altre sezioni quando il marchio è vuoto. In Anelli ci sono "Carica marchio Bettona" e "Svuota marchio", annullabili. Chi ha un salvataggio lo tiene.

**Architecture:** Un modulo `presets.ts` descrive il marchio Bettona (anelli sulle curve di base 1–8) e offre `startFromBettona()` e `clearMark()`, ognuna un passo di Annulla con avviso. La composizione iniziale (`DEFAULT_COMPOSITION`) non ha anelli: vale solo per chi non ha un salvataggio. Un componente `EmptyMark.svelte` mostra le due porte, in "Nel marchio" di Tracciati e al posto del canvas nelle altre sezioni.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (D1 = A; §5 flusso; §6 "#1 Tracciati — area principale" primo avvio; §8 "Parti dal marchio Bettona") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **S4**, "Dati preset").

## Global Constraints

- Lavoro in `.claude/worktrees/s4-partenza` (branch `feat/s4-partenza`). `git push` solo a fine lavoro, per consegnare il branch; mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme**. Lint: nessun errore nuovo nei file toccati.
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues.
- Test con DOM/localStorage → `*.svelte.spec.ts`; logica pura → `*.spec.ts`. I test dei componenti girano in inglese e senza CSS. Nei test, `target` va dentro `props` di `render`.
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi. Mai toccare `src/lib/paraglide`.
- Parole: Curva, Anello, marchio, morph (come nel resto dell'app). Mai "path", "slot", "template".
- Ogni azione che toglie qualcosa è un passo di Annulla con avviso e "Annulla" (spec §5 regola 1); niente finestre di conferma.
- Un salvataggio esistente non cambia: nessuna conversione, nessun anello aggiunto o tolto.
- Commenti in inglese, brevi, al presente. Commit convenzionali in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **Marchio Bettona** = 4 anelli, dall'interno: partenza → arrivo `builtin-1`→`builtin-0`, `builtin-3`→`builtin-2`, `builtin-5`→`builtin-4`, `builtin-7`→`builtin-6`; altezze 0,2 / 0,12 / 0,12 / 0,12; colori `#ffffff`, `#000000`, `#ffffff`, `#000000`; `morphT` 0; id nuovi a ogni caricamento (`newRingId`). Da fermo il marchio è quello di giugno (che mostrava gli anelli a fine morph, curve 2, 4, 6, 8): partenza e arrivo sono invertiti rispetto al salvataggio di giugno (scelta dell'utente dopo la revisione finale). Insieme al marchio si impostano Copie 8, Raggio base 5, Incremento 2 (i valori di giugno): il preset è un marchio intero, non solo anelli. Lo schema colori non si tocca.
2. **Morph animati:** per ogni anello una traccia `ring.<id>.morphT` attiva con keyframe 0→0 e 1→1 (`interp: 'bezier'`), come `createRingMorph`.
3. **"Parti dal marchio Bettona" e "Carica marchio Bettona"** sono la stessa azione `startFromBettona()`: sostituisce il marchio attuale (anelli e loro tracce) con un solo passo di Annulla e l'avviso "Marchio Bettona caricato · Annulla". Nessuna conferma: c'è Annulla.
4. **"Svuota marchio"** = `clearMark()`: toglie tutti gli anelli e le loro tracce, avviso "Marchio svuotato · Annulla"; spento con il marchio già vuoto. Le curve della libreria restano.
5. **Primo avvio vuoto:** `DEFAULT_COMPOSITION.rings = []`. `DEFAULT_RING_PATH` e la curva di base 11 restano (servono ai salvataggi convertiti in S1).
6. **Tracciati con marchio vuoto:** il riquadro "Nel marchio" mostra `EmptyMark` al posto dell'anteprima: "Il marchio è vuoto." · [Usa questa curva] "diventa Anello 1" (testid `tracciati-apply`, la stessa azione di S3) · [Parti dal marchio Bettona] "4 anelli con morph". Sotto l'area sparisce il bottone "Usa questa curva" e il suo testo (sarebbero un doppione).
7. **Altre sezioni con marchio vuoto:** al posto del canvas (`app-canvas`), `EmptyMark` con [Scegli una curva] "la prima diventa Anello 1" (va a Tracciati) e [Parti dal marchio Bettona]. La sidebar resta com'è.
8. **"Carica marchio Bettona" e "Svuota marchio"** stanno nel blocco Impostazioni della sidebar di Anelli (`SettingsSection.svelte`), sotto i campi.

## Testi nuovi

| Chiave                      | it                          | en                            |
| --------------------------- | --------------------------- | ----------------------------- |
| `empty_mark_title`          | `Il marchio è vuoto.`       | `The mark is empty.`          |
| `empty_mark_choose_curve`   | `Scegli una curva`          | `Choose a curve`              |
| `empty_mark_choose_detail`  | `la prima diventa Anello 1` | `the first becomes Ring 1`    |
| `empty_mark_bettona`        | `Parti dal marchio Bettona` | `Start from the Bettona mark` |
| `empty_mark_bettona_detail` | `4 anelli con morph`        | `4 rings with morph`          |
| `mark_load_bettona`         | `Carica marchio Bettona`    | `Load the Bettona mark`       |
| `mark_clear`                | `Svuota marchio`            | `Clear the mark`              |
| `toast_bettona_loaded`      | `Marchio Bettona caricato`  | `Bettona mark loaded`         |
| `toast_mark_cleared`        | `Marchio svuotato`          | `Mark cleared`                |

"Usa questa curva" e "Diventa Anello 1" riusano `tracciati_apply` e `tracciati_becomes_first_ring`.

## Review Focus

1. **Bettona caricato sopra un marchio con anelli animati:** un ↶ riporta anelli, tracce e Copie/Raggio/Incremento di prima; nessuna traccia orfana degli anelli tolti. → Task 1.
2. **Caricare Bettona due volte:** id nuovi, tracce solo dei 4 anelli presenti, nessuna traccia rimasta dei 4 precedenti. → Task 1.
3. **Play subito dopo Bettona:** il morph si vede muovere in Animazione. → Task 5 (e2e).
4. **Salvataggio esistente all'aggiornamento:** stessi anelli, nessun avviso, ↶ spento. → Task 2 e Task 5.
5. **Svuota durante il Play:** pausa, poi svuota; Annulla riporta tutto. → Task 1.

---

### Task 1: Marchio Bettona e Svuota marchio

**Files:**

- Create: `src/lib/state/presets.ts`, `src/lib/state/presets.svelte.spec.ts`
- Modify: `messages/*.json`

**Interfaces:**

- Consumes: `withUndoNotice` (`undo-toast.ts`), `newRingId`, `keyframes` (`ensureTrack`, `setTrackEnabled`, `addKeyframe`, `deleteTracksForRing`), `composition`, `setCopies`, `setBaseRadius`, `setRingIncrement`.
- Produces: `bettonaRings(): Ring[]` (id nuovi a ogni chiamata), `startFromBettona(): void`, `clearMark(): void`.

- [ ] **Step 1: Test che falliscono**

```ts
it('the Bettona mark is the June mark', ...)
// drawableRing di ogni anello = templatePath/secondaryTemplatePath di FOUR_RINGS_WITH_MORPH (fixtures/saved-projects.ts);
// ringHeight [0.2, 0.12, 0.12, 0.12], color alternati, morphT 1
it('starting from Bettona sets the four rings, their morphs and the mark settings', ...)
// project([]) → 4 anelli; per ognuno traccia ring.<id>.morphT attiva con keyframe [0→0, 1→1]; copies 8, baseRadius 5, ringIncrement 2
it('loading Bettona over a mark is one undo step with a notice', ...)
// 2 anelli animati + copies 12 → startFromBettona → toast "Marchio Bettona caricato" con action;
// action.run() → anelli, tracce e copies come prima
it('loading Bettona twice leaves the tracks of the four rings only', ...)
it('clearing the mark removes rings and tracks, and Undo brings them back', ...) // libreria invariata
it('clearing an empty mark does nothing', ...) // nessun avviso, nessun passo
it('clearing during playback pauses first, so Undo works', ...)
```

- [ ] **Step 2:** FAIL → implementa; testi `toast_bettona_loaded`, `toast_mark_cleared`. → PASS.
- [ ] **Step 3:** `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(mark): Bettona preset and clear mark, each one undo step`

### Task 2: Primo avvio vuoto

**Files:**

- Modify: `src/lib/state/default.ts`, `src/lib/state/default.spec.ts`, `src/lib/state/animation.persistence.svelte.spec.ts` (il test "Stop while paused mid-morph" crea prima il suo anello)
- Test: `src/lib/state/composition-persistence.svelte.spec.ts`

- [ ] **Step 1: Test che falliscono**

```ts
// default.spec
it('starts with an empty mark', ...) // DEFAULT_COMPOSITION.rings toEqual []; copies 8, baseRadius 5, ringIncrement 2
// composition-persistence
it('a saved project keeps its rings', ...) // salvataggio v2 con 1 anello → caricato identico
```

I due test di `default.spec` sull'anello iniziale si sostituiscono con il primo qui sopra.

- [ ] **Step 2:** FAIL → `rings: []` → PASS; adatta `animation.persistence` (aggiunge un anello con `addRingWithCurve('builtin-0')` dentro `withoutHistory` prima del morph).
- [ ] **Step 3:** `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(mark): a new profile starts with an empty mark`

### Task 3: Le due porte in Tracciati

**Files:**

- Create: `src/lib/components/EmptyMark.svelte`, `src/lib/components/EmptyMark.svelte.spec.ts`
- Modify: `src/routes/paths/+page.svelte`, `messages/*.json`
- Test: `src/routes/paths/page.svelte.spec.ts`

**Interfaces:**

- Consumes: `startFromBettona` (Task 1).
- Produces: `EmptyMark` con prop `{ firstDoor: { label: string; detail: string; testid: string; onclick: () => void } }`; test id `empty-mark`, `empty-mark-bettona`. Il bottone Bettona chiama `startFromBettona()` da sé.

- [ ] **Step 1: Test che falliscono**

```ts
// EmptyMark
it('offers the first door and the Bettona mark', ...) // testo "The mark is empty."; firstDoor.label/detail; click → onclick chiamato
it('the Bettona door loads the Bettona mark', ...)     // project([]) → click empty-mark-bettona → 4 anelli
// page.svelte.spec
it('on an empty mark, "In the mark" shows the two doors', ...)
// project([]) → empty-mark in tracciati-in-mark; tracciati-apply dentro empty-mark con "Becomes Ring 1"; un solo tracciati-apply nella pagina
it('with rings, "In the mark" shows the mark', ...) // nessun empty-mark; mark-preview presente
```

I test S3 su `tracciati-apply` con marchio vuoto restano validi (stesso testid, stessa azione).

- [ ] **Step 2:** FAIL → implementa (testi della tabella) → PASS.
- [ ] **Step 3:** autofixer sui `.svelte`; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): two doors on an empty mark`

### Task 4: Porte nelle altre sezioni, Carica e Svuota in Anelli

**Files:**

- Modify: `src/routes/(app)/+layout.svelte`, `src/lib/components/SettingsSection.svelte`, `messages/*.json`
- Test: `src/routes/(app)/layout.svelte.spec.ts`, nuovo `src/lib/components/SettingsSection.svelte.spec.ts`

**Interfaces:**

- Consumes: `EmptyMark` (Task 3), `startFromBettona`, `clearMark` (Task 1), `goto`/`resolve`.
- Produces: test id `mark-load-bettona`, `mark-clear`.

- [ ] **Step 1: Test che falliscono**

```ts
// layout
it('an empty mark shows the two doors instead of the canvas', ...) // project([]) → empty-mark presente, nessun canvas in app-canvas
it('Choose a curve goes to Paths', ...)                              // vi.mock goto → goto(resolve('/paths'))
it('with rings the canvas is back', ...)
// SettingsSection
it('loads the Bettona mark', ...)                       // click mark-load-bettona → 4 anelli
it('clears the mark, and is off when it is empty', ...) // click mark-clear → 0 anelli; mark-clear disabled
```

- [ ] **Step 2:** FAIL → implementa → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(mark): doors in every section, load Bettona and clear in Rings`

### Task 5: Prove nell'app, gate e verifica

**Files:**

- Create: `src/routes/(app)/empty-start.e2e.ts`
- Modify: `src/routes/(app)/names.e2e.ts`, `src/routes/demo/playwright/page.svelte.e2e.ts` (partono da un profilo pulito che aveva un anello: ora lo creano con un salvataggio)

- [ ] **Step 1: e2e** (lingua `it`):
  1. `a new profile starts empty with two doors`: profilo pulito → Tracciati "Il marchio è vuoto." con le due porte; in Anelli, Composizione e Animazione le porte al posto del canvas; "Scegli una curva" → Tracciati.
  2. `the Bettona mark plays at once`: "Parti dal marchio Bettona" → avviso; in Anelli 4 schede; in Animazione Play → due screenshot del canvas a 0,3 s di distanza sono diversi.
  3. `clearing the mark can be undone`: Bettona → Anelli "Svuota marchio" → porte; "Annulla" → 4 anelli.
  4. `a saved project keeps its rings`: salvataggio v2 con 2 anelli → dopo il caricamento 2 anelli, nessuna porta, ↶ spento.
- [ ] **Step 2:** `bunx playwright test empty-start names` → PASS; `--repeat-each=3` su `empty-start` → PASS; poi gate completo (check, unità, e2e, separati).
- [ ] **Step 3: Commit** `test(mark): end-to-end checks for the empty start and the Bettona mark`
- [ ] **Step 4:** Verifica nel browser con la skill `run` (Playwright da script, 1280×720): profilo pulito, porte nelle 4 sezioni, Bettona + Play, Svuota + Annulla, IT/EN. Poi revisione finale indipendente + un giro di correzioni.
