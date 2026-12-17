# F3 · Nomi coerenti — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ogni anello compare ovunque col nome che gli dà il designer, la scheda "Editor" si chiama "Anelli" e nessun testo della UI parla di path, slot o errori in inglese.

**Architecture:** Un solo helper `ringLabel(ring, index)` sostituisce ogni `editor_ring_label` sparso. `path-morph.ts` e `updateRingPathVariant` restituiscono codici, non frasi; `ringPathErrorText(code)` li traduce nel punto in cui si mostrano.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paraglide, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§5 regola 6 "Nomi") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **F3**). Metodo: nativo.

## Global Constraints

- Gate: `bun run check` 0 errori · `bunx vitest --run` · `bun run test:e2e`. Nessun errore eslint/prettier nuovo nei file toccati. Ogni `.svelte` toccato passa da `svelte-autofixer`.
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi. URL `/editor` e `data-testid` invariati.
- Nome vuoto o di soli spazi → "Anello N" (posizione, da 1).
- Nessuna modifica ai dati salvati: le voci già chiamate "Path N" restano come sono.
- Fuori scope: "Override", "Incremento" (M1); "Audio Bars/Zones", "Data Series", "Tessera viva" (A2); chiavi inutilizzate (Z1).

## Review Focus

1. **Nome cancellato o di soli spazi** → torna "Anello N" ovunque. → Task 1.
2. **Nome molto lungo** → si tronca, non allarga il pannello Applica né le schede di Animazione. → Task 1.
3. **Rinomina con la timeline già popolata** → la traccia cambia etichetta e conserva i keyframe. → Task 3 (e2e).
4. **Cambio lingua con un errore visibile** → l'errore segue la lingua: si salva il codice, non la frase. → Task 2.
5. **Riordino** → il nome segue l'anello, i senza nome si rinumerano. → Task 1.

---

### Task 1: Il nome dell'anello ovunque

**Files:**

- Create: `src/lib/state/ring-label.ts`, `src/lib/state/ring-label.spec.ts`
- Modify: `RingConfigShell`, `RingOverrideConfigItem`, `RingWaveConfigItem`, `RingZoneConfigItem`, `RingMorphConfigItem`, `ApplyToRingSheet`, `RingEditor` (`src/lib/components/*.svelte`), `src/lib/state/animatable-params.ts`, `src/lib/state/animation.svelte.ts`
- Test: le spec accanto + `ApplyToRingSheet.svelte.spec.ts`, `animatable-params.spec.ts`

**Interfaces — Produces:**

- `ringLabel(ring: Pick<Ring, 'name'>, index: number): string`
- `RingConfigShell` e `RingOverrideConfigItem`: prop `title: string` al posto di `index`.
- `buildRingWaveParams` / `buildRingMorphParams`: `deps.ringLabel(ring: Ring, index: number)`; nuovi `deps.labels` (`{ crests, amplitude, phase }` per l'onda, `{ morph }` per il morph), con i testi esistenti `animate_wave_crests`, `animate_amplitude_gain`, `animate_phase_speed`, `animate_layer_morph`.

- [ ] Test rossi: `ringLabel({name:' Petali '},0)` = "Petali"; `{name:'  '}` e `{}` con indice 1 = "Ring 2" (en); Applica, scheda Morph, Onda e Zone con anello "Petali" mostrano "Petali"; `getAllAnimatableParams()` con anello "Petali" dà "Petali · Morph"; dopo `reorderRings` il nome segue l'anello.
- [ ] Implementa; titoli con `min-w-0 truncate`. Test verdi. Commit.

### Task 2: Errori delle forme tradotti

**Files:**

- Create: `src/lib/components/ring-path-error.ts`, `src/lib/components/ring-path-error.spec.ts`
- Modify: `src/lib/geometry/path-morph.ts`, `src/lib/state/composition.ts`, `RingEditor.svelte`, `RingMorphConfigItem.svelte`, `WavePreview.svelte`, `ZonePreview.svelte`, messaggi
- Test: `path-morph.svelte.spec.ts`, `composition.svelte.spec.ts`, `RingMorphConfigItem.svelte.spec.ts`

**Interfaces — Produces:**

- `PathMismatch = 'commands-mismatch' | 'coordinates-mismatch'`; `PathCompatibilityResult.reason: PathMismatch`
- `RingPathError = PathMismatch | 'ring-not-found' | 'primary-needed-by-morph' | 'arrival-needs-remove' | 'primary-missing'`; `UpdateRingPathVariantResult.reason: RingPathError`
- `ringPathErrorText(error: RingPathError): string`

| Chiave                                             | it                                                                                                | en                                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `error_morph_incompatible` (i due mismatch)        | Questa forma non è compatibile con il morph: deve avere gli stessi punti della forma di partenza. | This shape can't be used for the morph: it needs the same points as the starting shape. |
| `error_ring_not_found`                             | Questo anello non esiste più.                                                                     | This ring no longer exists.                                                             |
| `error_morph_needs_primary`                        | La forma di partenza serve al morph: rimuovi prima la forma morph.                                | The morph needs the starting shape: remove the morph shape first.                       |
| `error_morph_use_remove`                           | Per togliere la forma di arrivo usa «Rimuovi forma morph».                                        | To clear the arrival shape, use “Remove morph shape”.                                   |
| `error_morph_primary_missing`                      | Dai prima una forma all'anello: il morph parte da lì.                                             | Give the ring a shape first: the morph starts from it.                                  |
| `animate_preview_no_shape` (anteprime onda e zone) | Questo anello non ha ancora una forma.                                                            | This ring has no shape yet.                                                             |

- [ ] Test rossi: codici al posto delle frasi; ogni codice ha un testo it diverso dall'en; nella scheda Morph un SVG incompatibile mostra il testo tradotto e, cambiando lingua, l'errore cambia.
- [ ] Implementa. Test verdi. Commit.

### Task 3: Testi: Anelli, guida Morph, libreria

**Files:** `messages/*.json`, `src/lib/state/path-library.ts` (`saveEntry`), spec collegate, nuovo `src/routes/(app)/names.e2e.ts`

| Chiave                                          | it                                                                        | en                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `nav_editor`                                    | Anelli                                                                    | Rings                                                                 |
| `animate_simple_empty`                          | Nessun anello. Creane uno da Tracciati, poi aggiungi qui una forma morph. | No rings yet. Create one from Paths, then add a morph shape here.     |
| `editor_no_rings`                               | Nessun anello. Creane uno da Tracciati.                                   | No rings yet. Create one from Paths.                                  |
| `editor_create_morph` / `editor_remove_morph`   | (invariati)                                                               | Create morph shape / Remove morph shape                               |
| `animate_morph_primary_label`                   | Forma di partenza                                                         | Starting shape                                                        |
| `library_desc`                                  | Scegli una curva salvata da applicare all'anello.                         | Choose a saved curve to apply to the ring.                            |
| `library_empty`                                 | Libreria vuota. Crea una curva in Tracciati o salvane una da Anelli.      | The library is empty. Create a curve in Paths or save one from Rings. |
| `common_slot`                                   | Applica a                                                                 | Apply to                                                              |
| `slot_primary` / `slot_secondary` / `slot_both` | Forma di partenza / Forma di arrivo / Entrambe                            | Starting shape / Arrival shape / Both                                 |
| `paths_page_title`                              | Tracciati — logo-bettona                                                  | Paths — logo-bettona                                                  |
| `library_curve_name` (nuova, `{index}`)         | Curva {index}                                                             | Curve {index}                                                         |

- [ ] Aggiorna le spec ai testi nuovi (rosse), poi i messaggi e `saveEntry`.
- [ ] E2E: rinomini l'anello 1 "Petali" in Anelli → lo ritrovi in Applica (Tracciati), in Animazione (Morph) e nella traccia della timeline, dopo la ricarica; nomi cancellati → "Anello 1".
- [ ] Gate completo, autofixer, commit. Poi revisione indipendente e prova nell'app vera.
