# S5 · Scheda anello: riga Forma, editor in pannello — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (metodo nativo, deciso dall'utente). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nella scheda di un anello la forma diventa una riga: miniatura, nome della curva, "usata anche da…", e [Cambia] [Modifica] [Stacca]. "Modifica" apre l'editor punti in un pannello che copre la sidebar, così il marchio resta tutto visibile e cambia mentre si trascina. Dalla scheda spariscono editor punti, "Carica dalla libreria" e "Importa SVG".

**Architecture:** `RingCurveInfo` diventa la riga Forma (miniatura, nome, usi, azioni passate dal chiamante, Stacca); `RingEditor` le aggiunge Cambia (selettore libreria) e Modifica. Un nuovo `CurveEditorPanel.svelte` mostra `CurveEditor` per la forma di partenza dell'anello, sopra la sidebar, e scrive con `editRingCurveWithNotice` (le curve di base si copiano al primo trascinamento, come oggi). Il selettore della libreria segna la curva in uso.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (D2 = A; §5 regola 3; §6 "#2 Scheda anello aperta (avanzato)": riga Forma e "Modifica apre lo stesso editor di Tracciati in un pannello laterale; il canvas resta visibile e si aggiorna") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **S5**).

## Global Constraints

- Lavoro in `.claude/worktrees/s5-scheda-anello` (branch `feat/s5-scheda-anello`). `git push` solo a fine lavoro, per consegnare il branch; mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme**. Lint: nessun errore nuovo nei file toccati.
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues.
- Test con DOM → `*.svelte.spec.ts`; i test dei componenti girano in inglese e senza CSS (visibilità via `hidden`); `target` va dentro `props` di `render`.
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi. Mai toccare `src/lib/paraglide`. Una chiave rimasta senza usi per questa PR si elimina.
- Parole: Curva, Anello, forma, curva di base, marchio. Mai "path", "slot", "template".
- Comportamento dell'editor invariato (§7): griglia, aggancio, Shift = 45°, un trascinamento = un passo di Annulla; curva di base modificata da un anello → copia per quell'anello + avviso (S1).
- Fuori da S5: scheda Morph (A3: forma di arrivo dalla libreria, via editor/import dalla scheda Morph); eccezioni uniformi Altezza/Copie/Spaziatura/Colore con ↺ (M1, M2); lista anelli con miniature e selezione collegata (M3).
- Commenti in inglese, brevi, al presente. Commit convenzionali in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **Pannello sopra la sidebar:** `CurveEditorPanel` è un pannello fisso a sinistra, largo quanto la sidebar (`--sidebar-width`, 28rem), alto tutta la finestra, sopra di essa. Il canvas al centro resta tutto visibile e vivo. Si chiude con [Fatto], con la × o con Esc. Non è modale: niente sfondo scuro.
2. **Contenuto del pannello:** titolo "Modifica «Curva 3»" (nome della curva in uso, aggiornato se diventa una copia), riga "Anello 2 «Petali»"; avviso fisso se la curva è usata da altri anelli ("Usata anche da Anello 4: le modifiche valgono anche lì") o se è di base ("Curva di base: la prima modifica crea una copia per questo anello"); `CurveEditor size={360}` con le opzioni griglia della curva (`updateEntryGridOptions`, come in Tracciati). Le modifiche passano da `editRingCurveWithNotice(index, 'shape', path)`; un errore (`ringPathErrorText`) compare sotto l'editor.
3. **Riga Forma:** `RingCurveInfo` mostra miniatura (`PathThumbnail` 28 px), nome e usi; sotto, i bottoni: quelli che il chiamante passa nello snippet `actions` e poi [Stacca]. Nella scheda Morph (`curveSlot="arrival"`) non si passano azioni: resta com'è, più la miniatura.
4. **Anello senza curva** (curva mancante o mai assegnata): la riga Forma dice "Nessuna forma" e offre solo [Cambia].
5. **Cambia** apre `LibraryPickerSheet` (come il vecchio "Carica dalla libreria"); il selettore riceve `currentId` e segna quella curva ("in uso", bordo evidenziato). Applicare passa da `applyCurveToRing` (un passo, avviso se toglie la forma di arrivo), come oggi.
6. **Via dalla scheda:** editor punti in linea, stato `gridOptions` locale, "Carica dalla libreria", "Importa SVG" (si importa in Tracciati, S2). Eliminare i testi rimasti senza usi.
7. **Un pannello alla volta:** lo stato "quale anello sta modificando la forma" è locale alla pagina Anelli (`editingRing: number | null` in `(app)/editor/+page.svelte`), passato alle schede con un callback `onedit`. Cambiare pagina chiude il pannello (è dentro la pagina).

## Testi nuovi o cambiati

| Chiave               | it                                                                  | en                                                      |
| -------------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| `curve_change`       | `Cambia`                                                            | `Change`                                                |
| `curve_edit`         | `Modifica`                                                          | `Edit`                                                  |
| `curve_none`         | `Nessuna forma`                                                     | `No shape`                                              |
| `curve_panel_title`  | `Modifica «{name}»`                                                 | `Edit “{name}”`                                         |
| `curve_panel_shared` | `Usata anche da {rings}: le modifiche valgono anche lì`             | `Also used by {rings}: edits apply there too`           |
| `curve_panel_base`   | `Curva di base: la prima modifica crea una copia per questo anello` | `Base curve: the first edit makes a copy for this ring` |
| `curve_panel_done`   | `Fatto`                                                             | `Done`                                                  |
| `library_in_use`     | `in uso`                                                            | `in use`                                                |

`curve_in_use_label` ("Forma") resta. Da eliminare se senza usi: `editor_load_from_library`.

## Review Focus

1. **Trascinare una curva di base nel pannello:** al primo movimento l'anello passa a "Curva N (copia)", il titolo del pannello si aggiorna, il trascinamento continua sulla copia; un solo ↶ torna alla curva di base. → Task 3 e Task 5.
2. **Il pannello aperto mentre l'anello sparisce** (eliminato, Annulla, Svuota marchio): il pannello si chiude senza errori. → Task 4.
3. **Curva condivisa con un anello che ha il morph:** Modifica cambia entrambi, il morph resta se i punti sono gli stessi, sparisce con avviso se cambiano (S1). → Task 3.
4. **Esc nel pannello** mentre il focus è in un campo della sidebar sotto: chiude il pannello, non fa altro. → Task 3.
5. **Lingua cambiata con il pannello aperto:** nessun errore; il pannello si chiude o resta coerente. → Task 5 (verifica nel browser).

---

### Task 1: Riga Forma in `RingCurveInfo`

**Files:**

- Modify: `src/lib/components/RingCurveInfo.svelte`, `messages/*.json`
- Test: `src/lib/components/RingCurveInfo.svelte.spec.ts`

**Interfaces:**

- Produces: `RingCurveInfo` prop nuova `actions?: Snippet`; test id `ring-curve-thumbnail-{i}` (e `morph-curve-thumbnail-{i}`). Test id esistenti invariati (`{ring|morph}-curve-info-{i}`, `{ring|morph}-detach-{i}`).

- [ ] **Step 1: Test che falliscono**

```ts
it('shows the curve with its thumbnail', ...)       // ring-curve-thumbnail-0 presente
it('puts the given actions before Detach', ...)     // createRawSnippet con <button>X</button> → ordine [X, Detach]
```

- [ ] **Step 2:** FAIL → implementa: prima riga miniatura + nome + usi; seconda riga `{@render actions?.()}` + Stacca. → PASS (anche i test esistenti).
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(rings): shape row with thumbnail and room for actions`

### Task 2: Il selettore segna la curva in uso

**Files:**

- Modify: `src/lib/components/LibraryPickerSheet.svelte`, `messages/*.json`
- Test: `src/lib/components/LibraryPickerSheet.svelte.spec.ts`

**Interfaces:**

- Produces: `LibraryPickerSheet` prop nuova `currentId?: string | null`; la voce in uso ha `aria-current="true"` e il testo `library_in_use`.

- [ ] **Step 1: Test che falliscono**

```ts
it('marks the curve in use', ...) // currentId = id di 'Mine' → library-picker-entry-<id> con aria-current true e testo "in use"; le altre senza
```

- [ ] **Step 2:** FAIL → implementa → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(library): the picker marks the curve in use`

### Task 3: Pannello editor `CurveEditorPanel`

**Files:**

- Create: `src/lib/components/CurveEditorPanel.svelte`, `src/lib/components/CurveEditorPanel.svelte.spec.ts`
- Modify: `messages/*.json`

**Interfaces:**

- Consumes: `CurveEditor` (S2), `editRingCurveWithNotice`, `findCurve`, `curveUses`, `ringNames`, `ringLabel`, `curveName`, `updateEntryGridOptions`, `ringPathErrorText`.
- Produces: `CurveEditorPanel` prop `{ index: number; onclose: () => void }` (legge `composition.rings[index]`); test id `curve-editor-panel`, `curve-editor-panel-done`; dentro, il `CurveEditor` standard (`curve-editor`, `grid-*`).

- [ ] **Step 1: Test che falliscono** (stesse coordinate dei test di trascinamento di oggi: curva 200 × 100, size del pannello 360 → scala `(360-32)/200`)

```ts
it('titles the panel with the curve and the ring', ...)       // "Edit “A”", "Ring 1"
it('says when other rings share the curve', ...)               // 2 anelli su 'a' → "Also used by Ring 2: edits apply there too"
it('says that a base curve is copied at the first edit', ...)  // anello su builtin-0 → testo curve_panel_base
it('a drag reshapes the curve the ring uses', ...)             // trascina il vertice → findCurve('a').path cambiato; l'altro anello su 'a' cambia con lei
it('a drag on a base curve moves the ring to a copy, and the title follows', ...) // titolo "Edit “Curve 1 (copy)”"; builtin-0 invariata
it('a drag keeps the morph of a ring that shares the curve', ...) // anello 2 su 'a' con arrivo 'c' (stessi punti) → dopo il trascinamento arrivalCurveId 'c', nessun avviso
it('closes with Done and with Escape', ...)                    // onclose chiamato
it('closes when its ring is gone', ...)                        // composition.rings = [] → onclose chiamato
```

Il caso "punti diversi → forma di arrivo tolta con avviso" è già coperto da `editRingCurveWithNotice` (S1): il pannello lo usa così com'è.

- [ ] **Step 2:** FAIL → implementa: `<aside>` fisso (`fixed inset-y-0 left-0 z-40 w-(--sidebar-width)`), intestazione con titolo, × (`aria-label` `curve_panel_done`), riga anello, avviso condiviso/base, `CurveEditor size={360}`, errore, [Fatto]; `svelte:window onkeydown` per Esc; `$effect` che chiama `onclose()` se l'anello non c'è più. → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(rings): curve editor in a panel over the sidebar`

### Task 4: Scheda anello: Cambia, Modifica, Stacca

**Files:**

- Modify: `src/lib/components/RingEditor.svelte`, `src/routes/(app)/editor/+page.svelte`, `messages/*.json`
- Test: `src/lib/components/RingEditor.svelte.spec.ts`, `src/routes/(app)/editor/page.svelte.spec.ts`

**Interfaces:**

- Consumes: `RingCurveInfo actions` (Task 1), `LibraryPickerSheet currentId` (Task 2), `CurveEditorPanel` (Task 3).
- Produces: `RingEditor` prop nuova `onedit?: (index: number) => void`; test id `ring-shape-change-{i}`, `ring-shape-edit-{i}`.

- [ ] **Step 1: Test che falliscono** (adatta quelli esistenti)

```ts
// RingEditor
it('changes the shape from the library', ...)            // ring-shape-change-0 → picker con la curva in uso segnata → scegli → anello collegato
it('asks the page to edit the shape', ...)               // ring-shape-edit-0 → onedit(0)
it('a ring without a shape offers only Change', ...)     // curveId null → "No shape", ring-shape-change-0, nessun ring-shape-edit-0
it('has no points editor, library button or SVG import in the card', ...)
// editor page
it('opens the panel for the ring being edited, one at a time', ...) // 2 anelli: edit 0 → panel "Ring 1"; edit 1 → panel "Ring 2"; Done → nessun panel
it('closes the panel when its ring is deleted', ...)
```

Togli i test della scheda su import SVG e sui trascinamenti nell'editor in linea: i trascinamenti sono coperti in `CurveEditorPanel` (Task 3) e in `CurveEditor`.

- [ ] **Step 2:** FAIL → implementa; elimina `editor_load_from_library` se resta senza usi. → PASS.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(rings): change, edit and detach from the shape row`

### Task 5: Prove nell'app, gate e verifica

**Files:**

- Modify: `src/routes/(app)/curves.e2e.ts` (scenario "dragging a point of a base curve in a ring": apre il pannello con Modifica e trascina nel suo canvas)
- Create: `src/routes/(app)/ring-shape.e2e.ts`

- [ ] **Step 1: e2e** (lingua `it`, seme di due anelli su una curva personalizzata):
  1. `Edit opens the editor beside the mark, and the mark follows`: Modifica su Anello 1 → pannello visibile, canvas `app-canvas` visibile e non coperto (il suo riquadro non si sovrappone al pannello); screenshot del canvas prima/dopo un trascinamento diversi; Fatto chiude.
  2. `Detach keeps the other ring as it was`: Stacca su Anello 1 → Modifica → trascina → la curva di Anello 2 nel salvataggio è invariata.
  3. `Change shows the curve in use and applies another`.
- [ ] **Step 2:** `bunx playwright test ring-shape curves` → PASS; `--repeat-each=3` su `ring-shape` → PASS; poi gate completo (check, unità, e2e, separati).
- [ ] **Step 3: Commit** `test(rings): end-to-end checks for the shape row and the editor panel`
- [ ] **Step 4:** Verifica nel browser con la skill `run` (Playwright da script, 1280×720): riga Forma, pannello sopra la sidebar con il marchio visibile, curva di base → copia, Esc, cambio lingua col pannello aperto, IT/EN. Poi revisione finale indipendente + un giro di correzioni.
