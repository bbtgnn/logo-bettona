# M1 · Marchio ed eccezioni uniformi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (metodo nativo, deciso dall'utente). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Anelli il blocco "Marchio" regola con cursore e numero Copie, Raggio base, Spaziatura e una nuova Altezza globale (0,12). Ogni anello eredita Copie, Spaziatura e Altezza dal Marchio oppure ha un'eccezione, con lo stesso controllo ovunque: valore, "eredita" o "\*", cursore, ↺ per tornare al Marchio. I progetti salvati si convertono senza cambiare aspetto: le altezze diverse da quella globale diventano eccezioni.

**Architecture:** La composizione salva un'altezza globale (`ringHeight`); l'anello salva solo un'eventuale eccezione (`ringHeightOverride`), come già fa per copie e spaziatura. `resolveRingHeight` dà l'altezza effettiva; `resolveRing` la mette nell'anello disegnabile (`DrawableRing.ringHeight`), così la geometria (`bend.ts`) non cambia. La conversione v2 → v3 sta nella normalizzazione della composizione, con la copia di sicurezza di F1. Due componenti nuovi: `SliderField` (cursore + numero) e `InheritableControl` (eredita / eccezione / ↺).

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (nodo B "il marchio decide, l'anello può fare eccezione"; §6 "#2 Anelli — sidebar" blocco Marchio e "#2 Scheda anello aperta (avanzato)"; §8 "Altezza globale default 0,12; altezze diverse nei salvataggi → eccezioni", "Incremento → Spaziatura", "Override → eccezione") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **M1**, punto d'attenzione 1).

## Global Constraints

- Lavoro in `.claude/worktrees/m1-marchio` (branch `feat/m1-marchio`). `git push` solo a fine lavoro, per consegnare il branch; mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme**. Lint: nessun errore nuovo nei file toccati.
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues.
- Test con DOM/localStorage → `*.svelte.spec.ts`; logica pura → `*.spec.ts`. Componenti in inglese e senza CSS; `target` dentro `props`.
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi; una chiave rimasta senza usi si elimina.
- Parole: Marchio, Anello, Copie, Raggio base, Spaziatura, Altezza, eccezione, eredita. Mai "Override", "Incremento" nei testi.
- Un salvataggio esistente si apre con lo stesso aspetto; prima di riscriverlo c'è la copia di sicurezza di F1 (`bettona-backup:composition:v2`). La conversione non è un passo di Annulla.
- Ogni modifica è un passo di Annulla; un trascinamento di cursore = un passo (cronologia di F2).
- Fuori da M1: colori ed eccezione colore (M2); lista anelli con miniature (M3).
- Commenti in inglese, brevi, al presente. Commit convenzionali in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **Modello:** `Composition.ringHeight: number` (globale, 0,12); `RingBase.ringHeightOverride?: number | null` (assente/null = eredita), accanto a `copiesOverride` e `incrementOverride`; l'anello salvato non ha più `ringHeight`. `DrawableRing.ringHeight: number` resta ed è l'altezza effettiva. `DrawableComposition` non porta l'altezza globale (`Omit<Composition, 'rings' | 'ringHeight'>`).
2. **Risoluzione:** `resolveRingHeight(ring, globalHeight)` in `geometry/ring-height.ts` (come `ring-copies.ts`); `resolveRing(ring, curves, globalHeight)` la usa. `RingWaveConfigItem` e `RingZoneConfigItem` passano l'altezza effettiva.
3. **Conversione v2 → v3** (`COMPOSITION_STORAGE_VERSION = 3`): altezza globale = `ringHeight` salvato nella composizione se c'è, altrimenti 0,12; ogni anello con un `ringHeight` numerico diverso dal globale (scarto > 1e-9) riceve `ringHeightOverride` = quel valore, gli altri nessuna eccezione; `ringHeight` sparisce dall'anello. Idempotente (gira a ogni caricamento).
4. **Anello nuovo** (`newRing`): nessuna eccezione. **Marchio Bettona:** altezza globale 0,12, Anello 1 con eccezione 0,2.
5. **Intervalli dei cursori** (il campo numerico accetta anche valori fuori dal cursore, con i limiti dei setter): Copie 1–24 passo 1 (intero ≥ 1); Raggio base 1–20 passo 0,5 (> 0); Spaziatura 0–10 passo 0,5 (≥ 0); Altezza 0,02–1 passo 0,01 (limitata a 0,01–1).
6. **`InheritableControl`:** etichetta; valore effettivo; "eredita" in grigio se senza eccezione, "\*" se con eccezione; `SliderField` che, mosso, crea o aggiorna l'eccezione; ↺ (solo con eccezione) che la toglie. La Spaziatura non c'è sull'anello più interno (come oggi).
7. **Blocco Marchio:** `MarkSection.svelte` sostituisce `SettingsSection.svelte` (titolo "Marchio"), con Copie, Raggio base, Spaziatura, Altezza (`SliderField`) e sotto "Carica marchio Bettona" · "Svuota marchio" (S4).
8. **Setter nuovi** in `composition.ts`: `setRingHeight(value)` (globale) e `setRingHeightOverride(index, value | null)`; quelli esistenti restano. Un'eccezione uguale al valore del Marchio resta un'eccezione finché non si preme ↺ (scelta esplicita del designer).

## Testi nuovi o cambiati

| Chiave             | it                            | en                         |
| ------------------ | ----------------------------- | -------------------------- |
| `mark_title`       | `Marchio`                     | `Mark`                     |
| `mark_ring_height` | `Altezza`                     | `Height`                   |
| `mark_spacing`     | `Spaziatura`                  | `Spacing`                  |
| `mark_inherits`    | `eredita`                     | `inherits`                 |
| `mark_exception`   | `eccezione`                   | `exception`                |
| `mark_reset`       | `Torna al valore del Marchio` | `Back to the mark's value` |

`editor_base_radius` ("Raggio base") e `editor_copies` ("Copie") restano. Da eliminare se senza usi: `editor_settings`, `editor_ring_increment`, `editor_ring_height`, `editor_copies_override`, `editor_copies_global_hint` e le chiavi dell'eccezione di spaziatura che la scheda non usa più.

## Review Focus

1. **Salvataggio vecchio con altezze miste** (marchio di giugno: 0,2 / 0,12 / 0,12 / 0,12): dopo il caricamento stesse altezze disegnate, Anello 1 con eccezione 0,2, gli altri ereditano; copia di sicurezza presente; ↶ spento. → Task 2 e Task 6.
2. **Altezza del Marchio cambiata:** cambiano tutti gli anelli tranne quelli con eccezione; un solo ↶ la riporta. → Task 1 e Task 6.
3. **↺ su un'eccezione:** l'anello torna al valore del Marchio e "eredita" ricompare; ↶ riporta l'eccezione. → Task 5.
4. **Valori fuori dal cursore scritti nel campo** (Copie 40, Altezza 2, Spaziatura −1): limitati dai setter, nessun errore di disegno. → Task 1 e Task 3.
5. **Anello più interno:** niente Spaziatura nella scheda; un'eccezione di spaziatura già salvata su di lui non cambia il disegno (come oggi). → Task 5.

---

### Task 1: Altezza globale ed eccezione per anello

**Files:**

- Create: `src/lib/geometry/ring-height.ts`, `src/lib/geometry/ring-height.spec.ts`, `src/lib/state/composition.height-override.spec.ts`
- Modify: `src/lib/types.ts`, `src/lib/state/ring-curves.ts` (`resolveRing`), `src/lib/state/curve-links.ts` (`drawableRing`), `src/lib/state/composition.ts` (`newRing`, setter), `src/lib/state/default.ts`, `src/lib/state/presets.ts`, `src/lib/state/mark-scene.ts`, `src/lib/components/RingWaveConfigItem.svelte`, `RingZoneConfigItem.svelte`, fixture e spec con anelli letterali (`fixtures/curve-project.ts` e quelli che `bun run check` segnala)

**Interfaces:**

- Produces: `resolveRingHeight(ring: Pick<RingBase, 'ringHeightOverride'>, globalHeight: number): number`; `resolveRing(ring: Ring, curves: readonly PathLibraryEntry[], globalHeight: number): DrawableRing`; `setRingHeight(value: number): void`; `setRingHeightOverride(index: number, value: number | null): void`; `RING_HEIGHT_RANGE = { min: 0.01, max: 1 }` in `ring-height.ts`.

- [ ] **Step 1: Test che falliscono**

```ts
// ring-height.spec (node)
it('a ring without an exception takes the mark height', ...)   // ({}, 0.12) → 0.12; ({ ringHeightOverride: null }, 0.3) → 0.3
it('an exception wins over the mark height', ...)               // ({ ringHeightOverride: 0.2 }, 0.12) → 0.2
// composition.height-override.spec (browser: composition persisted)
it('changing the mark height changes every ring but the exceptions', ...) // 3 anelli, il 2° con eccezione 0.3; setRingHeight(0.5) → altezze disegnate [0.5, 0.3, 0.5]
it('the mark height stays between 0.01 and 1', ...)            // setRingHeight(2) → 1; setRingHeight(-1) → 0.01; NaN → invariata
it('an exception is set, kept and removed', ...)               // setRingHeightOverride(0, 0.4) → 0.4; (0, null) → eredita; valori limitati come sopra
it('a new ring inherits the height', ...)                      // addRingWithCurve → ringHeightOverride assente/null
it('the Bettona mark keeps its thicker innermost ring', ...)   // startFromBettona → altezze disegnate [0.2, 0.12, 0.12, 0.12]; globale 0.12
```

- [ ] **Step 2:** FAIL → implementa: tipi, risoluzione, setter, valori iniziali; sistema i letterali `Ring` nei test che il controllo dei tipi segnala (togli `ringHeight`, aggiungi `ringHeightOverride` dove l'altezza era diversa da 0,12). → PASS.
- [ ] **Step 3:** `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(mark): a mark height every ring inherits, with exceptions`

### Task 2: Conversione dei salvataggi (v3)

**Files:**

- Modify: `src/lib/state/composition-persistence.svelte.ts`
- Test: `src/lib/state/composition-persistence.svelte.spec.ts`

**Interfaces:**

- Produces: `COMPOSITION_STORAGE_VERSION = 3`; `normalizeComposition` porta le altezze al nuovo modello.

- [ ] **Step 1: Test che falliscono**

```ts
it('a save with mixed heights opens with the same heights, as exceptions', ...)
// salvataggio v2 con altezze 0.2/0.12/0.12/0.12 → ringHeight 0.12, override [0.2, null, null, null],
// altezze disegnate uguali; esiste bettona-backup:composition:v2; nessun ringHeight negli anelli salvati
it('a save whose rings all have another height keeps it as their exceptions', ...) // 0.3/0.3 → globale 0.12, override [0.3, 0.3]
it('converting is idempotent', ...)                            // normalizzare due volte = una
it('converting is not an undo step', ...)
```

Un salvataggio v2 non ha altezza globale: vale 0,12, e un anello a un'altra altezza riceve un'eccezione anche se tutti hanno la stessa (stesso aspetto, eccezioni esplicite).

- [ ] **Step 2:** FAIL → implementa → PASS.
- [ ] **Step 3:** `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(mark): saved heights become the mark height and its exceptions`

### Task 3: `SliderField` e `InheritableControl`

**Files:**

- Create: `src/lib/components/SliderField.svelte`, `SliderField.svelte.spec.ts`, `InheritableControl.svelte`, `InheritableControl.svelte.spec.ts`
- Modify: `messages/*.json`

**Interfaces:**

- Produces:
  - `SliderField` prop `{ label: string; value: number; min: number; max: number; step: number; onchange: (v: number) => void; testid: string; decimals?: number }`; test id `{testid}-slider`, `{testid}-input`.
  - `InheritableControl` prop `{ label: string; inherited: number; override: number | null | undefined; min; max; step; onchange: (v: number) => void; onreset: () => void; testid: string; decimals?: number }`; mostra `override ?? inherited`; test id `{testid}-state` ("inherits"/"\*"), `{testid}-reset`.

- [ ] **Step 1: Test che falliscono**

```ts
// SliderField
it('shows the value in the slider and the number field', ...)
it('typing a number reports it', ...)          // fill "7" + Enter/blur → onchange(7)
it('a value outside the slider is reported as typed', ...) // fill "40" → onchange(40) (i limiti li mette il setter)
// InheritableControl
it('without an exception it shows the mark value and "inherits", with no reset', ...)
it('with an exception it shows it with "*" and a reset', ...) // click reset → onreset
it('changing the value reports it as the exception', ...)
```

- [ ] **Step 2:** FAIL → implementa (testi della tabella) → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(ui): slider with number, and a control that inherits or makes an exception`

### Task 4: Blocco Marchio

**Files:**

- Create: `src/lib/components/MarkSection.svelte`, `MarkSection.svelte.spec.ts` (da `SettingsSection.svelte.spec.ts`)
- Delete: `src/lib/components/SettingsSection.svelte`, `SettingsSection.svelte.spec.ts`
- Modify: `src/routes/(app)/editor/+page.svelte`, `messages/*.json`

- [ ] **Step 1: Test che falliscono**

```ts
it('sets copies, base radius, spacing and height of the mark', ...) // input testid mark-copies/-radius/-spacing/-height → composition aggiornata
it('names the block Mark and the spacing Spacing', ...)
it('loads the Bettona mark', ...)                  // (da SettingsSection)
it('clears the mark, and is off when it is empty', ...)
```

- [ ] **Step 2:** FAIL → implementa; elimina chiavi rimaste senza usi → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(mark): Mark block with sliders for copies, radius, spacing and height`

### Task 5: Eccezioni nella scheda anello

**Files:**

- Modify: `src/lib/components/RingEditor.svelte`, `messages/*.json`
- Test: `src/lib/components/RingEditor.svelte.spec.ts`

**Interfaces:**

- Consumes: `InheritableControl` (Task 3), `setRingHeightOverride`, `setRingCopiesOverride`, `setRingIncrementOverride`.
- Produces: test id `ring-height-{i}`, `ring-copies-{i}`, `ring-spacing-{i}` (prefissi di `InheritableControl`).

- [ ] **Step 1: Test che falliscono** (sostituiscono quelli sulle vecchie caselle "Override")

```ts
it('height, copies and spacing inherit from the mark until changed', ...) // tre "inherits"
it('changing the height makes an exception, and reset brings the mark value back', ...) // * → reset → inherits; ↶ → eccezione di nuovo
it('the innermost ring has no spacing', ...)        // indice 0: nessun ring-spacing-0; indice 1: presente
```

- [ ] **Step 2:** FAIL → implementa; elimina testi e codice delle caselle "Override" → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(rings): height, copies and spacing inherit from the mark or make an exception`

### Task 6: Prove nell'app, gate e verifica

**Files:**

- Create: `src/routes/(app)/mark.e2e.ts`

- [ ] **Step 1: e2e** (lingua `it`):
  1. `an old save keeps its look`: salvataggio v2 del marchio di giugno → screenshot del canvas uguale a quello dello stesso marchio salvato in v3 con le eccezioni esplicite; nessun avviso; ↶ spento.
  2. `the mark height changes every ring but the exceptions`: Altezza del Marchio a 0,3 → nel salvataggio gli anelli senza eccezione disegnano 0,3 (anello 1 resta 0,2); ↶ torna a 0,12.
  3. `an exception goes back to the mark`: scheda Anello 1 → ↺ Altezza → "eredita".
- [ ] **Step 2:** `bunx playwright test mark` → PASS; `--repeat-each=3` → PASS; poi gate completo.
- [ ] **Step 3: Commit** `test(mark): end-to-end checks for the mark block and exceptions`
- [ ] **Step 4:** Verifica nel browser con la skill `run` (Playwright da script, 1280×720): blocco Marchio, cursori, eccezioni con \* e ↺, IT/EN, un salvataggio di giugno. Poi revisione finale indipendente + un giro di correzioni.
