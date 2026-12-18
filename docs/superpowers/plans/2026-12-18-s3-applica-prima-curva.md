# S3 · Applica, prima curva, avvisi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (metodo nativo, deciso dall'utente). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Usare una curva in Tracciati diventa chiaro e annullabile: con il marchio vuoto la prima curva crea subito Anello 1; dalla seconda il pannello "Applica" propone "Nuovo anello", mostra forma attuale → nuova per ogni anello, avvisa "! morph" e fa vedere il risultato; ogni anello creato dà l'avviso "Anello N creato · Annulla · Vai ad Anelli".

**Architecture:** Un modulo `mark-scene.ts` decide cosa disegna "Nel marchio" (curva in Tracciati, oppure risultato di un'applicazione) e `MarkPreview` lo disegna; `arrivalWouldDrop` in `curve-links.ts` dice in anticipo se un anello perderebbe la forma di arrivo. Gli avvisi accettano una seconda azione; `useCurveInNewRing` in `curve-actions.ts` crea l'anello come un solo passo di Annulla con le due azioni.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (D1; §5 flusso e regola 1; §6 "Barra e avvisi", "#1 Tracciati — area principale" primo avvio, "#1 Pannello Applica") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **S3**, punto d'attenzione 3).

## Global Constraints

- Lavoro in `.claude/worktrees/s3-applica` (branch `feat/s3-applica`). `git push` solo a fine lavoro, per consegnare il branch; mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme**. Lint: nessun errore nuovo nei file toccati (`bunx eslint <file>` + `bunx prettier --check <file>`).
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues (i suggerimenti su codice preesistente si possono ignorare, dicendolo).
- Test con DOM/canvas/localStorage → `*.svelte.spec.ts` (browser); logica pura → `*.spec.ts` (node). I test dei componenti girano in inglese e senza CSS (visibilità via attributo `hidden`, non `toBeVisible`).
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi. Mai toccare `src/lib/paraglide`. Una chiave rimasta senza usi per questa PR si elimina.
- Parole: Curva, Anello, forma di arrivo, marchio. Mai "path", "slot", "template".
- Ogni azione che crea o toglie qualcosa è **un** passo di Annulla, con avviso e "Annulla" (spec §5 regola 1). Avvisi in basso, 6 s.
- Fuori da S3: le due porte e "Parti dal marchio Bettona" (S4); scheda anello con Cambia/Modifica/Stacca (S5); colori senza automatismi (M2: l'anello nuovo oggi ricolora gli altri con `applyColorMode`, resta così).
- Commenti in inglese, brevi, al presente. Commit convenzionali in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **Seconda azione negli avvisi:** `Toast` riceve `secondaryAction?: ToastAction`, mostrata dopo "Annulla"; eseguirla chiude l'avviso come l'azione principale. `withUndoNotice(action, options?: { secondaryAction?: ToastAction })`.
2. **"Vai ad Anelli"** apre la scheda dell'anello creato (`setRingExpanded(index, true)`) e va a `/editor` (`goto(resolve('/editor'))`). La navigazione la passa la pagina: lo stato non importa `$app/navigation`.
3. **Marchio vuoto:** "Usa questa curva" crea Anello 1 senza pannello; sotto il bottone il testo "Diventa Anello 1". Le due porte arrivano in S4.
4. **Pannello Applica:** "Nuovo anello" in cima e sempre preselezionato (oggi è Anello 1); per ogni anello: nome ("Anello 1 «Cuore»" se ha un nome, "Anello 2" se no), miniatura della forma attuale → miniatura della nuova, "! morph" quando la forma di arrivo verrebbe tolta. Sotto: "Anteprima del risultato" = `MarkPreview` con la scelta corrente. Spariscono le miniature-anello per riga (sostituite dalle miniature delle forme e dall'anteprima del risultato).
5. **Anteprima del risultato:** scelta un anello → quell'anello con la forma nuova, in evidenza, gli altri attenuati; senza la forma di arrivo se verrebbe tolta. Scelto "Nuovo anello" → la curva tratteggiata in coda, come in Tracciati (il colore dell'anello nuovo lo decide lo schema colori, non noto prima).
6. **`newRing(curveId)`** in `composition.ts` è l'unica fonte dei valori di un anello nuovo (`color '#000000'`, `morphT 0`, `ringHeight 0.12`, senza arrivo): la usano `addRingWithCurve` e l'anello tratteggiato. Chiude l'imperfezione rimandata da S2 ("il candidato ripete i valori dell'anello nuovo").
7. **`arrivalWouldDrop(index, curveId)`** è falso se l'anello non ha forma di arrivo, se la curva è già la sua, o se curva o arrivo mancano; vero se `validatePathCompatibility(curva, arrivo)` fallisce. È la stessa regola di `dropMismatchedArrivals`.
8. Applicare a un anello esistente resta `applyCurveToRing` (un passo; avviso con Annulla solo se toglie la forma di arrivo, come oggi). Nessun avviso quando non cambia niente.

## Testi nuovi o cambiati

| Chiave                         | it                                                                      | en                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `apply_title` (cambia)         | `Applica «{name}»`                                                      | `Apply “{name}”`                                                   |
| `apply_desc` (cambia)          | `Dove la usi?`                                                          | `Where do you use it?`                                             |
| `apply_target_new_detail`      | `diventa Anello {index} (esterno)`                                      | `becomes Ring {index} (outer)`                                     |
| `apply_ring_named`             | `Anello {index} «{name}»`                                               | `Ring {index} “{name}”`                                            |
| `apply_morph_warning`          | `! morph`                                                               | `! morph`                                                          |
| `apply_morph_warning_hint`     | `La forma di arrivo non è compatibile e verrà tolta (si può annullare)` | `The arrival shape doesn't fit and will be removed (you can undo)` |
| `apply_result_preview`         | `Anteprima del risultato`                                               | `Preview of the result`                                            |
| `toast_ring_created`           | `{ring} creato`                                                         | `{ring} created`                                                   |
| `toast_go_to_rings`            | `Vai ad Anelli`                                                         | `Go to Rings`                                                      |
| `tracciati_becomes_first_ring` | `Diventa Anello 1`                                                      | `Becomes Ring 1`                                                   |

## Review Focus

1. **Annulla dopo "Usa questa curva" su marchio vuoto:** un solo ↶ toglie l'anello e la libreria non cambia; un secondo clic ricrea Anello 1 (non Anello 2). → Task 1 e Task 5.
2. **"Vai ad Anelli" dopo che l'anello è stato annullato:** non apre una scheda che non c'è e non dà errori (porta comunque ad Anelli). → Task 4.
3. **"! morph" per un anello che usa già la curva scelta, o senza forma di arrivo:** nessun avviso. → Task 2.
4. **Il pannello si riapre dopo un'applicazione:** di nuovo su "Nuovo anello", con il numero dell'anello nuovo aggiornato. → Task 3.
5. **Avviso mentre l'animazione è in Play:** la creazione mette in pausa e Annulla funziona (comportamento di `withUndoNotice`). → Task 1.

---

### Task 1: Avvisi con due azioni e anello creato da una curva

**Files:**

- Modify: `src/lib/state/toasts.svelte.ts`, `src/lib/components/Toaster.svelte`, `src/lib/state/undo-toast.ts`, `src/lib/state/curve-actions.ts`, `messages/*.json`
- Test: `src/lib/state/undo-toast.svelte.spec.ts`, `src/lib/state/curve-actions.svelte.spec.ts`, `src/lib/components/Toaster.svelte.spec.ts` (se manca, crealo)

**Interfaces:**

- Produces: `Toast.secondaryAction?: ToastAction`; `showToast({ message, action?, secondaryAction?, durationMs? })`; `withUndoNotice(action: () => string | null, options?: { secondaryAction?: ToastAction }): void`; `useCurveInNewRing(curveId: string, openRing: (index: number) => void): void` in `curve-actions.ts`. Test id: `toast-secondary-action`.

- [ ] **Step 1: Test che falliscono**

```ts
// Toaster
it('shows the second action after Undo and closes the notice when it runs', ...)
// showToast con action + secondaryAction → due bottoni nell'ordine [action, secondary];
// click su toast-secondary-action → run chiamato, toasts.items vuoto
// undo-toast
it('offers a second action next to Undo', ...) // withUndoNotice(..., { secondaryAction }) → toast con entrambe
// curve-actions
it('a curve used in a new ring is one undo step with a notice', ...)
// project([]) ; useCurveInNewRing('builtin-0', open) → 1 anello su builtin-0; toast "Ring 1 created";
// action.run() → 0 anelli; libreria invariata
it('the second action opens the ring it created', ...) // con 2 anelli → secondaryAction.run() → open(2)
it('pauses playback before creating, so Undo works', ...) // togglePlay(); useCurveInNewRing → animationState.playing false; action disponibile
```

- [ ] **Step 2:** FAIL → implementa; testi `toast_ring_created`, `toast_go_to_rings` (tabella). → PASS.
- [ ] **Step 3:** autofixer su `Toaster.svelte`; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(notices): second action, and a notice for a ring made from a curve`

### Task 2: Scena del marchio e forma di arrivo a rischio

**Files:**

- Create: `src/lib/state/mark-scene.ts`
- Modify: `src/lib/state/composition.ts` (`newRing`, usata da `addRingWithCurve`), `src/lib/state/curve-links.ts` (`arrivalWouldDrop`), `src/lib/components/MarkPreview.svelte`
- Test: nuovo `src/lib/state/mark-scene.svelte.spec.ts`, `src/lib/state/curve-links.svelte.spec.ts`, `src/lib/state/composition.add-ring-with-curve.spec.ts`, `src/lib/components/MarkPreview.svelte.spec.ts`

**Interfaces:**

- Produces:
  - `newRing(curveId: string | null): Ring` in `composition.ts`.
  - `arrivalWouldDrop(index: number, curveId: string): boolean` in `curve-links.ts`.
  - `markScene(curveId: string, target?: ApplyTarget): { mark: DrawableComposition; highlighted: Set<string> }` in `mark-scene.ts` (`ApplyTarget` da `path-library.ts`).
  - `MarkPreview` prop nuova `target?: ApplyTarget`.

- [ ] **Step 1: Test che falliscono**

```ts
// composition.add-ring-with-curve
it('a new ring has the shared new-ring values', ...) // addRingWithCurve('builtin-3') → toMatchObject(newRing('builtin-3') senza id)
// curve-links
it('an arrival that does not fit the new curve would drop', ...)   // anello 'u1'(PETAL)+arrivo 'u2'(WIDE), curva THREE_POINTS → true
it('nothing drops without an arrival, with a fitting curve, or with the same curve', ...) // false ×3
// mark-scene
it('in Tracciati, highlights the rings using the curve', ...)      // markScene('u1') → highlighted {id anelli su u1}, nessun candidato
it('in Tracciati, adds an unused curve as a dashed new ring', ...) // ultimo id CANDIDATE_RING_ID, valori come newRing
it('applied to a ring, shows that ring with the new shape', ...)   // target existing 1 → ring 1 templatePath = curva, highlighted {ring 1}
it('applied to a ring whose arrival would drop, shows it without it', ...) // secondaryTemplatePath null
it('applied to a new ring, adds it dashed and highlights none', ...)
// MarkPreview (pipeline mockata, come oggi)
it('shows the result of applying when given a target', ...) // target existing 0 → ring 0 disegnato con la forma della curva
```

- [ ] **Step 2:** FAIL → implementa. `markScene` contiene la logica che oggi è in `MarkPreview.markWithCurve`; `MarkPreview` chiama `markScene(curveId, target)`. → PASS (anche i test di `MarkPreview` esistenti).
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): mark scene for a curve, alone or applied to a ring`

### Task 3: Pannello Applica

**Files:**

- Modify: `src/lib/components/ApplyToRingSheet.svelte`, `messages/*.json`
- Test: `src/lib/components/ApplyToRingSheet.svelte.spec.ts`

**Interfaces:**

- Consumes: `markScene` via `MarkPreview target` (Task 2), `arrivalWouldDrop` (Task 2), `drawableRing`, `PathThumbnail`, `curveName`.
- Produces: test id `apply-target-new` (primo), `apply-target-existing-{i}`, `apply-shape-now-{i}`, `apply-shape-next-{i}`, `apply-morph-warning-{i}`, `apply-result-preview`, `apply-confirm`. Prop invariate (`open`, `entry`, `rings`, `onapply`).

- [ ] **Step 1: Test che falliscono** (adatta quelli esistenti che presuppongono Anello 1 preselezionato)

```ts
it('offers a new ring first, and chooses it', ...)  // primo radio = new, checked; testo "becomes Ring 3 (outer)" con 2 anelli
it('names rings by position and name', ...)         // "Ring 1 “Cuore”", "Ring 2"
it('shows the current shape and the new one for each ring', ...) // apply-shape-now-0 e apply-shape-next-0 presenti
it('warns when a ring would lose its arrival shape', ...) // apply-morph-warning-1 con title apply_morph_warning_hint; nessuno per l'anello 0
it('previews the result of the choice', ...)       // MarkPreview riceve target {kind:'new'} poi {kind:'existing', index:1} dopo il click
it('opens again on a new ring after applying', ...) // scegli Ring 1 → Apply → riapri → new checked
```

- [ ] **Step 2:** FAIL → implementa: titolo `apply_title({ name: curveName(entry) })`, sottotitolo `apply_desc`; riga "Nuovo anello → diventa Anello N (esterno)"; righe anello con `PathThumbnail` 28 px (forma attuale o vuota) → `PathThumbnail` della curva; `! morph` con `title`; `MarkPreview curveId={entry.id} target={…} size={260}` sotto le righe. Elimina i testi rimasti senza usi. → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): apply panel with new ring first, shapes, morph warning and result`

### Task 4: Pagina Tracciati: prima curva e anello nuovo con avviso

**Files:**

- Modify: `src/routes/paths/+page.svelte`, `messages/*.json`
- Test: `src/routes/paths/page.svelte.spec.ts`

**Interfaces:**

- Consumes: `useCurveInNewRing` (Task 1), `setRingExpanded` da `composition.ts`, `goto` da `$app/navigation`, `resolve` da `$app/paths`.

- [ ] **Step 1: Test che falliscono**

```ts
it('on an empty mark, the first curve makes Ring 1 at once', ...)
// composition.rings = [] → testo "Becomes Ring 1"; click tracciati-apply → 1 anello, nessun apply-confirm, toast "Ring 1 created"
it('with rings, it opens the apply panel on a new ring', ...)   // 1 anello → click → apply-target-new checked
it('a new ring from the panel gives the notice with Undo', ...) // Apply su new → 2 anelli; action.run() → 1 anello
it('Go to Rings opens the new ring', ...) // vi.mock('$app/navigation') goto; secondaryAction.run() → isRingExpanded(n) true, goto('/editor' risolto)
it('Go to Rings after Undo still goes to Rings without errors', ...)
```

Adatta i test esistenti che aprono il pannello con il marchio vuoto (`opens the apply sheet…`, `applying to a new ring appends…`).

- [ ] **Step 2:** FAIL → implementa: `handleUse()` → marchio vuoto: `useCurveInNewRing(selected.id, openRing)`; altrimenti apre il pannello. `handleApply` per `new` → `useCurveInNewRing`. `openRing(i)` → `setRingExpanded(i, true)` se l'anello c'è, poi `goto(resolve('/editor'))`. → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(paths): first curve makes Ring 1, new rings come with Undo and Go to Rings`

### Task 5: Prove nell'app, gate e verifica

**Files:**

- Create: `src/routes/paths/first-curve.e2e.ts`
- Modify: `src/routes/(app)/names.e2e.ts` solo se il pannello lo richiede

- [ ] **Step 1: e2e** (lingua `it`, seme come `path-manager.e2e.ts`):
  1. `the first curve makes Ring 1 with one click`: marchio vuoto → "Diventa Anello 1" → clic → avviso "Anello 1 creato"; ↶ (o "Annulla" dell'avviso) → marchio vuoto; di nuovo → ancora "Anello 1 creato".
  2. `Go to Rings opens the new ring`: dal pannello, "Nuovo anello" → Applica → "Vai ad Anelli" → URL `/editor`, scheda di Anello 2 aperta.
  3. `a curve that breaks the morph is flagged and can be undone`: anello con forma di arrivo a 2 punti, curva a 3 punti → "! morph" sulla riga; Applica → forma di arrivo tolta, avviso con "Annulla" → torna.
- [ ] **Step 2:** `bunx playwright test first-curve names path-manager curves` → PASS; `--repeat-each=3` su `first-curve` → PASS; poi gate completo (check, unità, e2e, separati).
- [ ] **Step 3: Commit** `test(paths): end-to-end checks for the first curve and the apply panel`
- [ ] **Step 4:** Verifica nel browser con la skill `run` (Playwright da script, 1280×720): marchio vuoto, pannello con anteprima, avviso con due azioni, IT/EN. Poi revisione finale indipendente + un giro di correzioni.
