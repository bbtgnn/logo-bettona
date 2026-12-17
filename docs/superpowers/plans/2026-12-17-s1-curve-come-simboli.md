# S1 · Curve come simboli — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ogni anello usa una curva della libreria (`curveId`, più `arrivalCurveId` per il morph) invece di tenerne una copia: modificare una curva aggiorna tutti gli anelli che la usano, e i progetti già salvati si convertono senza cambiare aspetto.

**Architecture:** Gli anelli salvano solo gli id delle curve; un modulo puro (`ring-curves.ts`) li risolve in forme disegnabili (`DrawableRing`) per la geometria e le anteprime, che restano come sono, e converte i salvataggi vecchi. Un modulo di stato (`curve-links.ts`) è l'unica porta per collegare, modificare, staccare ed eliminare; un modulo di azioni (`curve-actions.ts`) aggiunge gli avvisi con Annulla. La composizione si scrive solo dopo la libreria (`savedAfter`), così un salvataggio non cita mai curve non salvate.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide-js 2, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (D2 = A; §5 regole 1, 3, 5, 6; wireframe Tracciati e scheda anello) e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **S1**, punti d'attenzione 1–3).

## Global Constraints

- Lavoro in `.claude/worktrees/s1-curve-simboli` (branch `feat/s1-curve-simboli`). Mai `git push`, mai `git stash`.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Unità ed e2e **mai insieme** (falsi timeout); `bun run check` può girare insieme alle unità. Lint: nessun errore nuovo nei file toccati (`bunx eslint <file>` + `bunx prettier --check <file>`).
- Ogni `.svelte` toccato passa da `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5` finché senza issues (i suggerimenti su codice preesistente si possono ignorare, dicendolo nel report).
- Test con DOM/localStorage → `*.svelte.spec.ts` (browser); logica pura → `*.spec.ts` (node). `expect.requireAssertions` attivo. Nei test browser `vi.resetModules()` non ricarica i moduli: usa `import(/* @vite-ignore */ \`./modulo.ts?fresh=${++n}\`)`.
- Testi solo in `messages/it.json` + `messages/en.json`, stesse chiavi (`src/lib/messages-parity.spec.ts`). Mai toccare `src/lib/paraglide`. Una chiave che resta senza usi per colpa di questa PR si elimina.
- Parole nei testi: Curva, Anello, forma di partenza, forma di arrivo, curva di base, "(copia)". Mai "path", "slot", "template".
- L'aspetto di un progetto salvato non cambia con la conversione. Prima di ogni riscrittura automatica c'è la copia di sicurezza di F1 (`bettona-backup:<chiave>:v<n>`).
- Curve di base (`builtin: true`): mai modificate, rinominate, eliminate.
- La conversione e la semina delle curve di base non sono passi di Annulla. Il Play non scrive né in Annulla né nel salvataggio.
- Ogni operazione di questa PR (curva + anello + traccia) è **un solo** passo di Annulla.
- Commenti nel codice in inglese, brevi, al presente; niente storia ("prima era…").
- Commit: messaggio convenzionale in inglese, ultima riga `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisioni prese qui

1. **L'arco dell'anello di partenza diventa l'11ª curva di base** (`builtin-10`, "Curva 11"). Oggi non è in libreria ed è irrecuperabile se sostituito; l'anello iniziale deve pur usare una curva.
2. **Conversione per uguaglianza:** una forma identica a una curva già in libreria si collega a quella; altrimenti nasce una curva col nome dell'anello. La forma di arrivo non si collega mai alla stessa curva della forma di partenza (oggi "Crea forma morph" parte da una copia identica: modificarla non deve toccare la partenza).
3. **Compatibilità del morph = stesso numero di punti**, non stessi comandi: L, Q e C si interpolano come cubiche. Serve perché l'editor scrive L o C secondo le maniglie: trascinando una maniglia a zero la forma di arrivo sparirebbe. Chiude anche il caso "Crea curva" rifiutata come arrivo (F3).
4. **Eliminare una curva in uso:** ogni uso riceve una copia propria (spec §5.3), "Nome (copia)", "Nome (copia) 2"…
5. **Importa SVG dalla scheda** crea una curva nuova col nome del file e la collega; non riscrive la curva condivisa.
6. **"Salva in libreria"** nella scheda anello non ha più senso: al suo posto una riga col nome della curva, "usata anche da…", e **[Stacca]**. La scheda definitiva arriva in S5.
7. Togliere il morph o un anello lascia le curve in libreria.

## Review Focus

1. **Due anelli sulla stessa curva, uno con morph**: modificare la curva aggiorna entrambi e il morph resta; applicare al secondo una curva con un altro numero di punti toglie solo la sua forma di arrivo. → Task 5.
2. **Libreria non scrivibile durante la conversione** (spazio pieno): la composizione salvata resta quella vecchia e si riconverte alla visita dopo, invece di citare curve perse. → Task 2 e Task 5.
3. **Anello che cita una curva inesistente** (eliminata in un'altra scheda del browser): nessun crash, l'anello non si disegna, modificarlo o applicargli una curva lo ripara. → Task 5.
4. **Annulla dopo l'eliminazione di una curva in uso**: tornano la curva e i collegamenti, spariscono le copie. → Task 6.
5. **Trascinamento su curva di base dalla scheda**: una sola copia e un solo passo, anche se il trascinamento manda decine di modifiche. → Task 6 (unità) e Task 7 (e2e).

## File Structure

- `src/lib/geometry/path-morph.ts` — compatibilità per struttura, interpolazione di tratti misti.
- `src/lib/state/persisted.svelte.ts` — opzione `savedAfter`.
- `src/lib/types.ts` — `Ring` con gli id; `DrawableRing`/`DrawableComposition` per la geometria; `PathLibraryEntry` senza `secondaryPath`.
- `src/lib/state/ring-curves.ts` — **nuovo**, puro: risoluzione anello → forma, conversione degli anelli vecchi.
- `src/lib/state/path-library.ts`, `stored-shapes.ts`, `builtin-curves.ts` — libreria versione 2: solo curve singole, curve di base sempre presenti.
- `src/lib/state/curve-name.ts` — **nuovo**: nome mostrato di una curva (quelle di base tradotte).
- `src/lib/state/curve-links.ts` — **nuovo**: collegare, modificare, staccare, eliminare, contare gli usi.
- `src/lib/state/curve-actions.ts` — **nuovo**: le stesse operazioni con avvisi e Annulla, per i componenti.
- `src/lib/state/composition-persistence.svelte.ts`, `composition.ts`, `default.ts`, `animation.svelte.ts`, `animatable-params.ts` — passano agli id.
- `src/lib/components/RingCurveInfo.svelte` — **nuovo**: riga "Curva … · usata anche da … [Stacca]".
- `RingEditor`, `RingMorphConfigItem`, `LibraryPickerSheet`, `CustomCurveItem`, `ApplyToRingSheet`, `RingWaveConfigItem`, `RingZoneConfigItem`, `RingPreview`, `PathThumbnail`, `preview-presenter.svelte.ts`, `routes/paths/+page.svelte` — leggono le forme risolte.

---

### Task 1: Morph tra curve con lo stesso numero di punti

**Files:**

- Modify: `src/lib/geometry/path-morph.ts`, `messages/it.json`, `messages/en.json`
- Test: `src/lib/geometry/path-morph.svelte.spec.ts`, `src/lib/geometry/compose-ring.spec.ts`

**Interfaces:**

- Produces: `validatePathCompatibility(primary: Path, secondary: Path): PathCompatibilityResult` e `interpolatePath(primary: Path, secondary: Path, t: number): Path`, firme invariate. Compatibili quando i comandi sono tanti quanti e a ogni indice sono uguali oppure entrambi in {L, Q, C}. `'commands-mismatch'` altrimenti; `'coordinates-mismatch'` se le coordinate non bastano/avanzano rispetto ai comandi.

- [ ] **Step 1: Test che falliscono**

```ts
const arc: Path = { cmds: ['M', 'Q', 'Q'], crds: [0, 0, 5, 10, 10, 10, 15, 10, 20, 0] };
const cubic: Path = {
	cmds: ['M', 'C', 'C'],
	crds: [0, 0, 3, 6, 7, 10, 10, 10, 13, 10, 17, 6, 20, 0]
};
const straight: Path = { cmds: ['M', 'L', 'L'], crds: [0, 0, 10, 10, 20, 0] };

it('accepts segments of different kinds when the points are as many', () => {
	expect(validatePathCompatibility(arc, cubic)).toEqual({ ok: true });
	expect(validatePathCompatibility(straight, cubic)).toEqual({ ok: true });
});
it('rejects a different number of points, and a closed path against an open one', () => {
	expect(validatePathCompatibility(straight, { cmds: ['M', 'L'], crds: [0, 0, 1, 1] })).toEqual({
		ok: false,
		reason: 'commands-mismatch'
	});
	expect(
		validatePathCompatibility({ cmds: ['M', 'L', 'Z'], crds: [0, 0, 1, 1] }, straight)
	).toEqual({ ok: false, reason: 'commands-mismatch' });
});
it('keeps the shape of each end when segments are of different kinds', () => {
	// A straight segment as a cubic has its controls on its ends; Q uses the 2/3 rule.
	expect(interpolatePath(straight, cubic, 0)).toEqual({
		cmds: ['M', 'C', 'C'],
		crds: [0, 0, 0, 0, 10, 10, 10, 10, 10, 10, 20, 0, 20, 0]
	});
	expect(interpolatePath(straight, cubic, 1)).toEqual(cubic);
	const atArc = interpolatePath(arc, cubic, 0);
	[0, 0, 10 / 3, 20 / 3, 20 / 3, 10, 10, 10, 40 / 3, 10, 50 / 3, 20 / 3, 20, 0].forEach((v, i) =>
		expect(atArc.crds[i]).toBeCloseTo(v, 10)
	);
});
it('leaves pairs with the same commands exactly as they are', () => {
	expect(
		interpolatePath(straight, { cmds: ['M', 'L', 'L'], crds: [0, 0, 20, 20, 40, 0] }, 0.5)
	).toEqual({ cmds: ['M', 'L', 'L'], crds: [0, 0, 15, 15, 30, 0] });
});
```

I test esistenti che si aspettano un rifiuto solo per L contro C/Q vanno aggiornati a un numero di punti diverso, senza perdere il caso "incompatibile".

- [ ] **Step 2:** `bunx vitest --run src/lib/geometry/path-morph.svelte.spec.ts` → FAIL sui casi misti.
- [ ] **Step 3: Implementa.** Si elevano a cubica solo gli indici in cui i due comandi differiscono; gli altri restano com'erano. Il punto corrente per la regola dei 2/3 è quello del proprio tracciato.
- [ ] **Step 4: Testo** `error_morph_incompatible` — it: `"Questa forma non è compatibile con il morph: deve avere lo stesso numero di punti della forma di partenza."` · en: `"This shape does not work with the morph: it must have as many points as the starting shape."`
- [ ] **Step 5:** `bunx vitest --run src/lib/geometry src/lib/messages-parity.spec.ts` → PASS. Aggiorna gli altri test che contavano sul rifiuto L/C (`bunx vitest --run`).
- [ ] **Step 6: Commit** `feat(morph): shapes with as many points can morph, whatever their segments`

---

### Task 2: Un archivio si salva dopo quelli da cui dipende

**Files:**

- Modify: `src/lib/state/persisted.svelte.ts`
- Test: `src/lib/state/persisted.svelte.spec.ts`

**Interfaces:**

- Produces: opzione `savedAfter?: object[]` di `createPersisted` (stati restituiti da altre chiamate a `createPersisted`). Prima di ogni scrittura di questo archivio (riscrittura automatica al caricamento, effetto, `flushPersistedWrites`) ogni archivio elencato viene scritto, anche durante una sospensione; se uno non riesce a salvarsi, questo non scrive e ci riprova alla prossima modifica o al prossimo flush. La copia di sicurezza della riscrittura automatica si fa comunque, per prima.

- [ ] **Step 1: Test che falliscono** (chiavi uniche per test, come nel resto del file)

```ts
it('writes the stores it depends on first', ...)
// dep e store con savedAfter: [dep]; nello stesso flushSync si cambia store e poi dep;
// spia su Storage.prototype.setItem: la chiave di dep compare prima di quella di store.
it('does not write while a store it depends on cannot be saved, and catches up later', ...)
// setItem lancia solo per la chiave di dep: dopo una modifica a entrambi, localStorage di store è invariato
// e lo stato in memoria è quello nuovo; tolto il blocco, flushPersistedWrites() salva entrambi.
it('keeps an old save as stored, with its backup, while a store it depends on cannot be saved', ...)
// store salvato senza busta (versione 0); normalize di store modifica dep (dep.items = [...]);
// setItem lancia per dep: getItem(store) === valore grezzo originale, getItem(`bettona-backup:${store}:v0`) === grezzo.
it('a store whose content is already saved does not stop the ones that depend on it', ...)
// dep mai modificato e mai scritto: la modifica a store si salva normalmente.
```

- [ ] **Step 2:** `bunx vitest --run src/lib/state/persisted.svelte.spec.ts` → FAIL.
- [ ] **Step 3: Implementa.** `Store.flush` restituisce `boolean` ("ricaricando adesso si otterrebbe questo valore"): `true` se niente da scrivere o scrittura riuscita, `false` se la scrittura fallisce o l'archivio è superato da una versione più nuova. Gli archivi si trovano dallo stato con una `WeakMap<object, Store>`. La lettura degli archivi da cui si dipende non deve diventare una dipendenza reattiva dell'effetto di scrittura. Documenta l'opzione nel commento del tipo.
- [ ] **Step 4:** stesso comando → PASS; poi `bunx vitest --run src/lib/state` → PASS.
- [ ] **Step 5: Commit** `feat(persistence): a store can wait for the stores it refers to`

---

### Task 3: Libreria di sole curve singole, con le curve di base sempre presenti

**Files:**

- Create: `src/lib/state/curve-name.ts`, `src/lib/state/curve-name.svelte.spec.ts`
- Modify: `src/lib/types.ts`, `src/lib/state/stored-shapes.ts`, `src/lib/state/builtin-curves.ts`, `src/lib/state/path-library.ts`, `src/lib/state/default.ts`, `src/lib/components/{LibraryPickerSheet,CustomCurveItem,ApplyToRingSheet,RingEditor,RingMorphConfigItem,RingPreview,PathThumbnail}.svelte`, `src/routes/paths/+page.svelte`, `messages/*.json`
- Test: `stored-shapes.spec.ts`, `builtin-curves.spec.ts`, `path-library*.svelte.spec.ts`, `LibraryPickerSheet`, `PathThumbnail`, `routes/paths/*.spec.ts`

**Interfaces:**

- Produces:
  - `PathLibraryEntry` senza `secondaryPath`.
  - `BUILTIN_CURVES`: 11 voci; la nuova è `id: 'builtin-10'`, path = `DEFAULT_RING_PATH` di `default.ts` (attenzione ai cicli di import: sposta la costante dove serve, `default.ts` continua a esportarla).
  - `normalizePathLibrary(data: unknown, arrivalName: (name: string) => string): PathLibrary` — pura; una voce salvata con `secondaryPath` valido e diverso da `path` diventa due voci consecutive: l'originale e `{ id: \`${id}-arrival\`, name: arrivalName(name), createdAt: <stesso>, path: secondaryPath }`. Mai due voci con lo stesso id.
  - `withBuiltinCurves(entries: PathLibraryEntry[]): PathLibraryEntry[]` in `builtin-curves.ts` — pura: antepone le curve di base mancanti, lascia il resto nell'ordine.
  - `pathLibrary`: `version: 2`, `initial: { entries: BUILTIN_CURVES }`, `normalize` = `withBuiltinCurves` dopo `normalizePathLibrary`.
  - `addCurve(curve: { name: string; path: Path }): PathLibraryEntry` in `path-library.ts`: copia profonda, id nuovo, nome reso unico ("Petali", "Petali 2"…), in coda. `saveEntry(path: Path)`, `duplicateEntry(source)`, `createCurveFromArc()` la usano.
  - `curveName(entry: PathLibraryEntry): string` in `curve-name.ts` — curva di base `builtin-N` → `m.library_base_curve_name({ index: N + 1 })`; le altre → `entry.name`. La usano tutti i punti che mostrano il nome di una curva (compresi avvisi e nome delle copie).
  - `LibraryPickerSheet`: prop `onapply: (entry: PathLibraryEntry) => void`; spariscono `slots`, la scelta "Applica a" e i tipi `ApplySlot`/funzione `applyEntryToRing`. Dopo la scelta della curva resta la conferma di oggi.
- Elimina: `seedBuiltinCurves` e l'effetto in `routes/paths/+page.svelte`; prop `secondaryPath` (e `morphT`) di `RingPreview` e `secondaryPath` di `PathThumbnail` se senza più chiamanti.

- [ ] **Step 1: Test che falliscono**

```ts
// stored-shapes.spec.ts
it('splits a curve saved with an arrival shape into two curves', () => {
	const lib = normalizePathLibrary({ entries: [{ id: 'a', name: 'Petali', createdAt: 5, path: P, secondaryPath: Q }] }, (n) => `${n} · arrivo`);
	expect(lib.entries).toEqual([
		{ id: 'a', name: 'Petali', createdAt: 5, path: P },
		{ id: 'a-arrival', name: 'Petali · arrivo', createdAt: 5, path: Q }
	]);
});
it('adds no second curve when the arrival shape is missing, broken or the same', ...) // 3 casi → 1 voce senza chiave secondaryPath
// builtin-curves.spec.ts
it('offers the starting ring shape as the 11th base curve', ...) // BUILTIN_CURVES[10].id === 'builtin-10', path uguale a DEFAULT_RING_PATH
it('puts back only the missing base curves, before the others', ...) // withBuiltinCurves([{…'builtin-3'}, u1]) → 11 di base una volta sola, 'u1' ultimo
// path-library.svelte.spec.ts (modulo fresco con ?fresh=)
it('has the base curves from the first visit, without an undo step', ...) // storage vuoto: 11 builtin, history.canUndo === false dopo flushSync + history.commit()
it('converts a library saved by the previous version, keeping a backup', ...) // busta $version 1 con una coppia → 2 voci utente + 11 di base; 'bettona-backup:path-library:v1' === grezzo; localStorage ora $version 2
it('gives copies a name of their own', ...) // duplicate due volte 'Petali' → 'Petali (copia)', 'Petali (copia) 2' (locale it)
// curve-name.svelte.spec.ts: in 'en' la curva di base 1 è "Curve 1", in 'it' "Curva 1"; una curva dell'utente resta com'è
```

- [ ] **Step 2:** `bunx vitest --run src/lib/state` → FAIL.
- [ ] **Step 3: Implementa.** `path-library.ts` importa `./locale.svelte` come prima riga (effetto collaterale: la lingua deve essere registrata prima che la conversione traduca i nomi). Testi nuovi:

| chiave                    | it                    | en                  |
| ------------------------- | --------------------- | ------------------- |
| `library_base_curve_name` | `Curva {index}`       | `Curve {index}`     |
| `library_new_curve_name`  | `Nuova curva {index}` | `New curve {index}` |
| `library_copy_name`       | `{name} (copia)`      | `{name} (copy)`     |
| `library_arrival_name`    | `{name} · arrivo`     | `{name} · arrival`  |

`createCurveFromArc` usa il primo indice libero da 1. In `RingMorphConfigItem` la curva scelta diventa la forma di arrivo. Elimina le chiavi rimaste senza usi (`common_slot`, `slot_*`…, dopo `grep`).

- [ ] **Step 4:** autofixer sui `.svelte` toccati; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 5: Commit** `feat(library): single curves only, base curves always present`

---

### Task 4: Anelli come riferimenti: tipi, risoluzione, conversione (puro)

**Files:**

- Create: `src/lib/state/ring-curves.ts`, `src/lib/state/ring-curves.spec.ts`, `src/lib/state/fixtures/saved-projects.ts`
- Modify: `src/lib/types.ts`, `src/lib/geometry/{render-pipeline,compose-ring,bend,ring-radii,ring-copies,compose}.ts`, `src/lib/components/{RingPreview,RingMorphPreview,WavePreview,ZonePreview,AboutHeroRing}.svelte`, i loro spec (solo tipi)

**Interfaces:**

- Consumes: `PathLibraryEntry` e `BUILTIN_CURVES` (Task 3).
- Produces:

```ts
// types.ts — in questa task Ring resta con le forme dentro: il cambio è nel Task 5
type RingBase = {
	/* ogni campo di Ring tranne le due forme */
};
export type DrawableRing = RingBase & {
	templatePath: Path | null;
	secondaryTemplatePath: Path | null;
};
export type Ring = DrawableRing;
export type DrawableComposition = Omit<Composition, 'rings'> & { rings: DrawableRing[] };
// ring-curves.ts
export type LinkedRing = RingBase & { curveId: string | null; arrivalCurveId: string | null }; // diventa Ring nel Task 5; esporta RingBase
export function resolveRing(ring: LinkedRing, curves: readonly PathLibraryEntry[]): DrawableRing;
export function linkRings(
	rings: readonly Record<string, unknown>[],
	curves: readonly PathLibraryEntry[],
	names: {
		shape: (ring: { name?: string }, index: number) => string;
		arrival: (startingCurve: PathLibraryEntry) => string;
	},
	now: number
): { rings: LinkedRing[]; added: PathLibraryEntry[] };
```

Geometria e anteprime accettano `DrawableRing`/`DrawableComposition` (`ring-copies` e `ring-radii` solo i campi che leggono). Nessun comportamento cambia.

- `resolveRing`: id `null` o sconosciuto → forma `null`; il risultato non ha `curveId`/`arrivalCurveId`.
- `linkRings`, per ogni anello nell'ordine:
  1. Ha la proprietà `curveId` (stringa o `null`) → già collegato: passa com'è (`arrivalCurveId` non stringa → `null`), senza eventuali `templatePath`/`secondaryTemplatePath`.
  2. Altrimenti la forma valida è quella accettata da `validPath` (esportala da `stored-shapes.ts`), non vuota e con coordinate in numero giusto per i comandi (riusa la tabella di `path-to-svg.ts`). Non valida → `curveId: null, arrivalCurveId: null`.
  3. `curveId` = la prima curva uguale tra `curves` e quelle già aggiunte; altrimenti una nuova: id `ring-curve-<ring.id>`, nome `names.shape(ring, index)`, `createdAt: now`.
  4. `arrivalCurveId` = `null` se manca, non è valida, o non ha gli **stessi comandi e tante coordinate quante** la forma (la versione di oggi la ignorava nel disegno: collegarla cambierebbe l'aspetto). Altrimenti la prima curva uguale **diversa da `curveId`**, o una nuova: id `ring-arrival-<ring.id>`, nome `names.arrival(<curva di partenza>)`.
  5. Id o nome già presi → suffisso (`-2`, ` 2`…). Gli altri campi dell'anello passano intatti.

- [ ] **Step 1: Salvataggi di prova** in `saved-projects.ts`, esattamente come li scrive la versione di oggi: `ONE_RING` (la `DEFAULT_COMPOSITION` attuale, con `templatePath`), `FOUR_RINGS_WITH_MORPH` (i 4 anelli di `git show bf55239:src/lib/state/default.ts`, `copies` già globale = 8), `MORPH_JUST_CREATED` (un anello di nome "Petali" la cui forma di arrivo è identica alla partenza, forma non presente in libreria).
- [ ] **Step 2: Test che falliscono**

```ts
const looks = (rings, curves) => linkRings(...) poi resolveRing su [...curves, ...added]
it.each([ONE_RING, FOUR_RINGS_WITH_MORPH, MORPH_JUST_CREATED])('a saved project resolves to the very same shapes', ...) // toEqual(anelli salvati)
it('links the June mark to base curves 1-8, adding none', ...) // curveId builtin-0,2,4,6 · arrivalCurveId builtin-1,3,5,7 · added []
it('links the starting ring to base curve 11', ...)
it('gives an arrival shape equal to the starting one a curve of its own', ...) // MORPH_JUST_CREATED: added 2 voci "Petali", "Petali · arrivo", id diversi
it('links two rings with the same new shape to one curve', ...)
it('converting again adds nothing', ...) // linkRings sugli stessi anelli vecchi con le curve già aggiunte → added [] e stessi id
it('leaves rings already linked alone', ...)
it('drops an arrival shape the drawing ignored', ...) // comandi diversi → arrivalCurveId null
it('an unreadable or empty shape leaves the ring without a curve', ...)
it('a ring pointing to an unknown curve has no shape', ...)
```

- [ ] **Step 3:** `bunx vitest --run src/lib/state/ring-curves.spec.ts` → FAIL; implementa; → PASS.
- [ ] **Step 4:** `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 5: Commit** `feat(curves): resolve rings from library curves and convert saved ones`

---

### Task 5: Il cambio: gli anelli usano le curve della libreria

**Files:**

- Create: `src/lib/state/curve-links.ts`, `src/lib/state/curve-links.svelte.spec.ts`
- Modify: `src/lib/types.ts`, `src/lib/state/{default,composition-persistence.svelte,composition,animation.svelte,animatable-params}.ts`, `src/lib/components/{preview-presenter.svelte.ts,ring-path-error.ts}`, `src/lib/components/{RingEditor,RingMorphConfigItem,RingWaveConfigItem,RingZoneConfigItem,CustomCurveItem,ApplyToRingSheet}.svelte`, `src/routes/paths/+page.svelte`, `messages/*.json`
- Test: gli spec di questi file e quelli che costruiscono `Ring`

**Interfaces:**

- Consumes: `resolveRing`, `linkRings` (Task 4); `addCurve`, `duplicateEntry`, `updateEntryPath`, `pathLibrary`, `curveName` (Task 3); `savedAfter` (Task 2); `validatePathCompatibility` (Task 1).
- Produces:

```ts
// types.ts
export type Ring = RingBase & { curveId: string | null; arrivalCurveId: string | null }; // LinkedRing sparisce
// composition.ts
export function addRingWithCurve(curveId: string): void; // al posto di addRingWithPath; morphT 0, arrivalCurveId null, altezza 0,12
// duplicateRing: la copia usa le stesse curve · removeRingMorphTarget: arrivalCurveId null, morphT 0
// curve-links.ts
export type CurveSlot = 'shape' | 'arrival';
export type RingCurveError =
	| PathMismatch
	| 'ring-not-found'
	| 'curve-not-found'
	| 'primary-missing';
export type RingCurveResult =
	| { ok: true; arrivalRemovedFrom: string[]; copied: PathLibraryEntry | null } // id degli anelli che hanno perso la forma di arrivo; copia creata da una curva di base
	| { ok: false; reason: RingCurveError };
export function findCurve(id: string | null): PathLibraryEntry | null;
export function drawableRing(ring: Ring): DrawableRing;
export function drawableComposition(): DrawableComposition;
export function setRingCurve(index: number, slot: CurveSlot, curveId: string): RingCurveResult;
export function addRingCurve(
	index: number,
	slot: CurveSlot,
	curve: { name: string; path: Path }
): RingCurveResult;
export function editRingCurve(index: number, slot: CurveSlot, path: Path): RingCurveResult;
export function editCurve(id: string, path: Path): RingCurveResult;
export function createArrivalCurve(index: number): boolean;
```

`animation.svelte.ts`: `createRingMorph`, `removeRingMorph`, `removeRing` con le firme di oggi.

- Elimina: `addRingWithPath`, `createRingMorphTarget`, `updateRingPathVariant`, `RingPathError`, `UpdateRingPathVariantResult`; i motivi `primary-needed-by-morph` e `arrival-needs-remove` con i loro testi (`error_morph_needs_primary`, `error_morph_use_remove`); `ringPathErrorText` prende `RingCurveError` (`curve-not-found` → nuovo testo `error_curve_not_found`: it `Questa curva non è più in libreria.` · en `This curve is no longer in the library.`).

Regole:

- **Salvataggio.** `COMPOSITION_STORAGE_VERSION = 2`; `savedAfter: [pathLibrary]`. `normalizeStoredComposition` resta pura; `createPersistedComposition` poi applica `linkRings` (nomi: `ringLabel`, `m.library_arrival_name` con `curveName(curva di partenza)`) e aggiunge le curve nuove a `pathLibrary` dentro `withoutHistory`. Vale anche per i dati arrivati da un'altra scheda del browser.
- **`DEFAULT_COMPOSITION`**: `curveId: 'builtin-10'`, `arrivalCurveId: null`.
- **`setRingCurve`** su `shape`: collega; se la forma di arrivo non è più compatibile la toglie (`arrivalCurveId: null`, `morphT: 0`) insieme alla traccia `ring.<id>.morphT`. Su `arrival`: serve una forma di partenza (`primary-missing`) e una curva compatibile, altrimenti errore senza toccare nulla.
- **`addRingCurve`**: controlli di `setRingCurve` prima di creare: se rifiutata la libreria non cambia.
- **`editCurve`**: aggiorna la curva dell'utente e, per ogni anello che la usa in uno dei due ruoli, toglie la forma di arrivo diventata incompatibile. Curva di base → `{ ok: true, … }` senza effetti.
- **`editRingCurve`**: curva dell'utente → `editCurve`; curva di base → copia (`duplicateEntry`, poi la forma nuova) collegata **solo a quell'anello e ruolo**, `copied` = la copia; nessuna curva o curva sconosciuta → curva nuova col nome dell'anello (o `… · arrivo`), collegata. Su `arrival` una forma incompatibile con la partenza è rifiutata.
- **`createArrivalCurve`**: curva nuova uguale alla partenza, nome `m.library_arrival_name({ name: curveName(partenza) })`, collegata, `morphT` invariato (limitato a 0–1). Senza forma di partenza → `false`, e `createRingMorph` non crea tracce.
- `curve-links.ts` non importa `animation`: usa `keyframes.deleteTrack`. Gli import circolari vanno evitati.
- "Ha un morph" = `arrivalCurveId != null` (`getMorphRingIndices`, `buildRingMorphParams`).
- Canvas, tessera del caleidoscopio ed export disegnano `drawableComposition()`; l'effetto che rifà la tessera ferma deve reagire anche alle modifiche delle curve.
- `RingEditor`: editor punti → `editRingCurve(index, 'shape', …)`; "Carica da libreria" → `setRingCurve`; "Importa SVG" → `addRingCurve` col nome del file senza estensione. `RingMorphConfigItem`: uguale con `'arrival'`. `CustomCurveItem` → `editCurve`. Tracciati "Applica" → `addRingWithCurve(selected.id)` o `setRingCurve(index, 'shape', selected.id)`. "Salva in libreria" resta fino al Task 6 (salva una copia della forma).

- [ ] **Step 1: Test che falliscono** — `curve-links.svelte.spec.ts`:

```ts
it('editing a curve changes every ring that uses it', ...)            // 2 anelli su 'u1' → drawableRing uguale alla forma nuova per entrambi
it('editing a base curve from a ring moves only that ring to a copy', ...) // anelli 0 e 1 su builtin-0: edit(0) → 0 su "Curva 1 (copia)", 1 su builtin-0, curva di base intatta; secondo edit(0) → nessuna seconda copia, copied null
it('a curve shared by a ring with morph keeps the morph when its points move', ...)
it('applying a curve with other points removes only that ring arrival and its track', ...) // arrivalRemovedFrom = [id]; traccia morphT sparita; curva di arrivo ancora in libreria; l'altro anello intatto
it('an arrival curve with other points is refused and nothing changes', ...) // setRingCurve e addRingCurve: stesso entries.length
it('a ring whose curve is gone is not drawn, and editing it gives it a new curve', ...)
it('creating a morph gives the ring a separate arrival curve', ...)   // modificarla non cambia la partenza
it('creating a morph on a ring without a shape creates no track', ...)
it('one operation is one undo step', ...) // setRingCurve che toglie l'arrivo: flushSync + commit, undo → arrivo e traccia tornati, canUndo false
```

`composition-persistence.svelte.spec.ts`:

```ts
it('a project saved by the previous version looks the same and keeps a backup', ...) // busta v1 con FOUR_RINGS_WITH_MORPH e con MORPH_JUST_CREATED: anelli risolti uguali; backup 'v1' === grezzo; salvato $version 2 senza 'templatePath'
it('keeps the old save while the library cannot be written', ...)      // setItem lancia per 'path-library': composition resta v1 in localStorage, in memoria la forma è giusta
it('converting is not an undo step', ...)
it('links rings of an old save written by another tab', ...)          // StorageEvent con busta v1
```

Presenter: una modifica della curva ridisegna il canvas e rifà la tessera ferma del caleidoscopio.

- [ ] **Step 2:** lancia i due file → FAIL.
- [ ] **Step 3:** Implementa (tipi → persistenza → composition → curve-links → animation/params → presenter → componenti). Aggiorna gli spec che costruiscono anelli: aggiungono la curva a `pathLibrary` e usano il suo id; nessuna asserzione di comportamento si perde salvo quelle delle funzioni eliminate, sostituite dai test sopra.
- [ ] **Step 4:** `grep -rnE "templatePath|secondaryTemplatePath" src --include=*.ts --include=*.svelte` → solo geometria, anteprime, conversione, test e fixture.
- [ ] **Step 5:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS; `bun run test:e2e` → PASS (gli e2e con salvataggi vecchi sono anche prova di conversione: non cambiarne i dati; cambia solo conteggi di curve resi diversi dalla conversione, spiegandolo nel report).
- [ ] **Step 6: Commit** `feat(curves): rings use library curves`

---

### Task 6: Usi, Stacca, eliminazione e avvisi

**Files:**

- Create: `src/lib/state/curve-actions.ts`, `src/lib/state/curve-actions.svelte.spec.ts`, `src/lib/components/RingCurveInfo.svelte`, `src/lib/components/RingCurveInfo.svelte.spec.ts`
- Modify: `src/lib/state/{curve-links,undo-toast,path-library}.ts`, `src/lib/components/{RingEditor,RingMorphConfigItem,CustomCurveItem}.svelte`, `src/routes/paths/+page.svelte`, `messages/*.json`
- Test: i relativi spec

**Interfaces:**

- Consumes: `curve-links.ts` (Task 5), `deleteWithUndo(message, remove)` e `showToast` (F2).
- Produces:

```ts
// curve-links.ts
export type CurveUse = { index: number; slot: CurveSlot };
export function curveUses(id: string): CurveUse[]; // ordine degli anelli, 'shape' prima di 'arrival'
export function detachRingCurve(index: number, slot: CurveSlot): PathLibraryEntry | null; // copia collegata solo a quell'uso; null se non c'è curva
export function deleteCurve(id: string): void; // curva dell'utente; ogni uso passa a una copia propria; di base → nessun effetto
// undo-toast.ts
export function withUndoNotice(action: () => string | null): void; // come deleteWithUndo, ma il messaggio lo decide l'azione; null → nessun avviso. deleteWithUndo la riusa
// curve-actions.ts
export function applyCurveToRing(
	index: number,
	slot: CurveSlot,
	curveId: string
): RingCurveError | null;
export function importCurveToRing(
	index: number,
	slot: CurveSlot,
	curve: { name: string; path: Path }
): RingCurveError | null;
export function editRingCurveWithNotice(
	index: number,
	slot: CurveSlot,
	path: Path
): RingCurveError | null;
export function editLibraryCurve(id: string, path: Path): void;
export function deleteCurveWithUndo(entry: PathLibraryEntry): void;
```

- `RingCurveInfo.svelte`: props `{ ring: Ring; index: number; slot?: CurveSlot }` (default `'shape'`); `data-testid` `ring-curve-info-{index}` / `ring-detach-{index}` per la forma, `morph-curve-info-{index}` / `morph-detach-{index}` per l'arrivo. Mostra il nome della curva e, se altri usi esistono, gli anelli (nomi unici, senza l'anello stesso). [Stacca] è attivo quando la curva è di base o ha altri usi; spento altrimenti. Senza curva non mostra nulla.

Testi nuovi:

| chiave                       | it                                                                | en                                                                     |
| ---------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `curve_in_use_label`         | `Curva`                                                           | `Curve`                                                                |
| `curve_also_used_by`         | `usata anche da {rings}`                                          | `also used by {rings}`                                                 |
| `curve_detach`               | `Stacca`                                                          | `Detach`                                                               |
| `curve_detach_hint`          | `Crea una copia usata solo da questo anello`                      | `Make a copy only this ring uses`                                      |
| `toast_base_curve_copied`    | `«{curve}» è una curva di base: {ring} ora usa «{copy}»`          | `“{curve}” is a base curve: {ring} now uses “{copy}”`                  |
| `toast_arrival_removed`      | `Forma di arrivo tolta: aveva un altro numero di punti ({rings})` | `Arrival shape removed: it had a different number of points ({rings})` |
| `toast_curve_deleted_in_use` | `Curva «{name}» eliminata. Copia propria per: {rings}`            | `Curve “{name}” deleted. Own copy for: {rings}`                        |

Regole: avviso "forma di arrivo tolta" ed eliminazione con [Annulla]; avviso "curva di base" senza azione (la modifica è ancora in corso: basta ↶), mostrato una volta per copia. Applicare una curva senza conseguenze non mostra avvisi. `editRingCurveWithNotice` ed `editLibraryCurve` non aprono un passo proprio (il trascinamento è il passo).

- [ ] **Step 1: Test che falliscono**

```ts
it('deleting a curve in use gives every ring its own copy', ...)  // 'u1' "Petali" su anello 0 (shape) e 1 (arrival): 2 copie "Petali (copia)", "Petali (copia) 2", stesse forme disegnate, 'u1' sparita
it('undoing the deletion brings back the curve and the links, without copies', ...)
it('deleting an unused curve adds no copy', ...)
it('a base curve cannot be deleted', ...)
it('detaching separates one ring from the others', ...)           // poi editRingCurve(0) non cambia l'anello 1
it('a long drag on a base curve makes one copy, one notice and one undo step', ...) // 20 editRingCurveWithNotice, 1 toast, flushSync + commit, undo → curva di base ricollegata, copia sparita
it('applying a curve that breaks the morph says so and can be undone', ...) // toast con azione; dopo l'azione arrivalCurveId e traccia tornati
it('applying a compatible curve shows no notice', ...)
// RingCurveInfo: nome tradotto, altri anelli col loro nome, [Stacca] spento per curva propria esclusiva, acceso per curva di base
```

- [ ] **Step 2:** FAIL → implementa → PASS. Nella scheda anello `RingCurveInfo` prende il posto di "Salva in libreria"; nella scheda Morph sta sopra l'editor della forma di arrivo. Elimina `saveEntry` e i testi rimasti senza usi (`editor_save_to_library`, `editor_saved_as`, `editor_library_full`, `library_curve_name`); `library_empty` → it `Libreria vuota. Crea una curva in Tracciati.` · en equivalente.
- [ ] **Step 3:** autofixer; `bun run check` → 0; `bunx vitest --run` → PASS.
- [ ] **Step 4: Commit** `feat(curves): shared use, detach and safe deletion`

---

### Task 7: Prove nell'app e documentazione

**Files:**

- Create: `src/routes/(app)/curves.e2e.ts`
- Modify: `CONTEXT.md`, e2e esistenti solo se i conteggi lo richiedono

- [ ] **Step 1: e2e** (lingua `it`, seme dei dati come in `history.e2e.ts`)
  1. `a project saved by the previous version opens with the same picture`: composizione v1 con 2 anelli di forma identica non presente in libreria; dopo il caricamento `composition` è `$version: 2`, i due anelli hanno lo stesso `curveId`, esiste `bettona-backup:composition:v1`; ricaricando ancora la libreria ha lo stesso numero di curve e ↶ è spento.
  2. `editing a curve in Tracciati changes every ring that uses it`: stesso seme; si trascina un punto nell'editor di Tracciati; in Anelli le schede di Anello 1 e 2 mostrano la stessa curva e l'SVG esportato da Composizione è cambiato.
  3. `dragging a point of a base curve in a ring makes one copy for that ring`: due anelli su `builtin-0` (formato v2); si trascina un punto nella scheda di Anello 1: nome "Curva 1 (copia)" su Anello 1, "Curva 1" su Anello 2, un avviso; un solo ↶ riporta "Curva 1".
  4. `deleting a curve in use keeps the mark, and Undo brings the curve back`.
- [ ] **Step 2:** `bunx playwright test curves` → PASS; poi `--repeat-each=3` sul file → PASS; poi tutta la suite.
- [ ] **Step 3: `CONTEXT.md`**: aggiorna **Ring** (usa una curva della libreria), **Path** (forma di una **Curve**, non dell'anello); aggiungi **Curve** (voce della libreria, di base o dell'utente; modificarla aggiorna gli anelli che la usano; _Avoid_: path, template, slot) e **Arrival curve**. Il resto della documentazione è di Z1.
- [ ] **Step 4:** Gate completo. **Commit** `test(curves): end-to-end checks; docs: curve vocabulary`
