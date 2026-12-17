# F2 · Annulla / Ripristina e avvisi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Annulla e Ripristina su tutto il progetto (bottoni ↶ ↷ in intestazione, Cmd/Ctrl+Z e Shift+Cmd/Ctrl+Z), un trascinamento = un passo, Play che non aggiunge passi, avvisi in basso con azione; eliminare un anello o una curva non chiede conferma ma mostra un avviso con "Annulla". In più si chiude il punto 6 della roadmap: l'app parte anche con lo storage del browser bloccato.

**Architecture:** Una cronologia a istantanee (`history.svelte.ts`): ogni archivio registrato espone `snapshot()`/`restore()`; un effetto per archivio confronta l'istantanea con la base e accumula le differenze in un passo pendente, che si chiude dopo 400 ms di quiete o al rilascio del puntatore. Annulla/Ripristina rimettono le istantanee "prima"/"dopo" di tutti gli archivi toccati dal passo. `createPersisted` (F1) registra ogni archivio da solo (opzione `undoable`), quindi tutto ciò che si salva è annullabile per costruzione. Il Play sospende la cronologia (`suspendHistoryWhile`) e alla ripresa ribasa senza creare passi. Avvisi: un archivio `toasts` + `Toaster` nel layout radice. Gli ultimi archivi ancora su rune-sync passano a `createPersisted`; la lingua usa una strategia paraglide personalizzata con accesso allo storage protetto.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paraglide-js 2, bits-ui/shadcn, phosphor-svelte, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§5 regola 1 "Annulla / Ripristina", §8 "Cronologia Annulla per la sessione…") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **F2**, punti d'attenzione 2 e 6).

## Global Constraints

- Lavoro nel worktree `.claude/worktrees/f2-annulla-avvisi` (branch `feat/f2-annulla-avvisi`). Mai `git push`: lo fa il controller alla fine. Un percorso con `+` blocca i test browser: non spostare il worktree.
- Gate: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Lint: ~246 errori preesistenti nel repo, nessuno nuovo nei file toccati (`bunx eslint <file>` + `bunx prettier --check <file>`).
- Ogni `.svelte` toccato passa da `mcp__svelte__svelte-autofixer` finché senza issues (i suggerimenti su codice preesistente non toccato si possono ignorare, dicendolo nel report).
- Test con DOM/localStorage/PointerEvent → `*.svelte.spec.ts` (browser); logica pura → `*.spec.ts` (node). `expect.requireAssertions` attivo. Ogni file di test browser parte da localStorage vuoto (`src/vitest-setup-client.ts`), ma i test dello stesso file lo condividono.
- Nel progetto di test browser `vi.resetModules()` non ricarica i moduli: per avere un'istanza nuova di un modulo (e dei suoi archivi) importalo con una query che cambia a ogni test, per esempio `let generation = 0;` e `import(/* @vite-ignore */ \`./history.svelte.ts?fresh=${++generation}\`)`. I moduli che quel file importa restano condivisi.
- Testi solo in `messages/en.json` + `messages/it.json` con le stesse chiavi (test di parità `src/lib/messages-parity.spec.ts`); mai nei file generati in `src/lib/paraglide`.
- Cronologia: solo per la sessione (non si salva). Limite `HISTORY_LIMIT = 100` passi; quiete `HISTORY_SETTLE_MS = 400`.
- Fuori dall'Annulla (§8 della spec): caricamento file audio, permesso microfono (quindi `animationState.audioSource`), posizione della timeline, pannelli aperti/chiusi (`composition-ui`). Le modifiche arrivate da un'altra scheda non sono passi di questa scheda.
- Durante il Play: nessun passo; Annulla/Ripristina disattivati; alla ripresa ciò che il Play ha cambiato non diventa un passo (anche le modifiche fatte mentre suonava non sono annullabili: prezzo accettato). Eliminare un anello o una curva mette prima in pausa, così l'eliminazione resta annullabile.
- Annulla/Ripristina applicano allo stato attuale solo ciò che il passo ha cambiato: il lavoro arrivato da un'altra scheda o fatto durante il Play resta.
- Scorciatoie: Cmd/Ctrl+Z annulla; Shift+Cmd/Ctrl+Z e Ctrl+Y ripristinano; ignorate solo quando il fuoco è in un campo di testo (`textarea`, `contenteditable`, `input` di tipo testuale: lì vale l'annulla del campo); dopo cursori, caselle, colori e menu a tendina valgono per il progetto.
- Avvisi: in basso, 6 s (`TOAST_DURATION_MS = 6000`), al massimo 3 visibili; l'"Annulla" di un avviso annulla solo il suo passo e solo finché è l'ultimo.
- Archivi spostati su `createPersisted`: chiavi invariate (`color-mode`, `canvas-format`, `composition-ui`, `path-library`), versione 1; i dati di oggi (senza busta) vengono convertiti con copia di sicurezza dallo strumento di F1.
- Lingua: strategia paraglide `['custom-safeLocalStorage', 'preferredLanguage', 'baseLocale']`, stessa chiave `PARAGLIDE_LOCALE`.

## Review Focus

1. **Fuoco in un campo di testo**: Cmd+Z mentre si scrive il nome di un anello o di una curva non deve annullare il progetto; finita la modifica, la scrittura diventa al massimo un passo. → test in Task 6 e Task 9.
2. **Modifiche da un'altra scheda**: non diventano passi, quindi Annulla non disfa il lavoro fatto altrove. → test in Task 2.
3. **Play e cronologia**: il Play non aggiunge passi, Annulla è inattivo mentre suona, alla pausa nessun passo "fantasma". → test in Task 2 e Task 9.
4. **Annulla dopo un cambio di sezione**: elimino un anello in Anelli, vado in Tracciati, premo ↶: l'anello torna. → test in Task 9.
5. **Input continui senza puntatore** (tasti freccia tenuti su un cursore, selettore colore): si fondono in un passo finché arrivano entro la finestra di quiete. → test in Task 1.

---

## File Structure

- `src/lib/state/history.svelte.ts` — **nuovo**: cronologia (registrazione archivi, passi, Annulla/Ripristina, sospensione).
- `src/lib/state/persisted.svelte.ts` — opzione `undoable` + registrazione nella cronologia + ribase sugli aggiornamenti da altre schede.
- `src/lib/state/animation-persistence.ts` — proiezione per la cronologia senza `audioSource`.
- `src/lib/state/animation.svelte.ts` — `undoable` e `suspendHistoryWhile(isPlaying)`.
- `src/lib/state/stored-shapes.ts` — **nuovo**, puro: normalizzatori di `color-mode`, `canvas-format`, `composition-ui`, `path-library`.
- `src/lib/state/composition.ts`, `src/lib/state/path-library.ts` — archivi su `createPersisted`.
- `src/lib/state/locale-storage.ts` — **nuovo**: lettura/scrittura protetta della lingua; `src/lib/state/locale.svelte.ts` la registra come strategia; `vite.config.ts` la usa; `src/routes/+layout.svelte` carica il modulo lingua per primo.
- `src/lib/state/toasts.svelte.ts` + `src/lib/components/Toaster.svelte` — **nuovi**: avvisi.
- `src/lib/state/undo-toast.ts` — **nuovo**: avviso con "Annulla" legato a un passo.
- `src/lib/components/UndoRedoControls.svelte` + `src/lib/components/AppHeader.svelte` — **nuovi**: ↶ ↷, scorciatoie, intestazione unica per `(app)/+layout.svelte` e `routes/paths/+page.svelte`.
- `src/lib/components/RingEditor.svelte`, `src/lib/components/CustomCurveItem.svelte` — eliminazione con avviso.
- `messages/en.json`, `messages/it.json` — testi nuovi.
- Test: `history.svelte.spec.ts`, `persisted.svelte.spec.ts`, `animation-persistence.spec.ts`, `animation.persistence.svelte.spec.ts`, `stored-shapes.spec.ts`, `composition.svelte.spec.ts`, `path-library.svelte.spec.ts`, `locale-storage.svelte.spec.ts`, `toasts.svelte.spec.ts`, `Toaster.svelte.spec.ts`, `UndoRedoControls.svelte.spec.ts`, `RingEditor.svelte.spec.ts`, `CustomCurveItem.svelte.spec.ts`, `src/routes/(app)/history.e2e.ts`, `src/routes/(app)/blocked-storage.e2e.ts`.

---

### Task 1: Cronologia (nucleo)

**Files:**

- Create: `src/lib/state/history.svelte.ts`
- Test: `src/lib/state/history.svelte.spec.ts` (browser)

**Interfaces:**

- Produces:
  - `type UndoableHandle = { key: string; snapshot: () => string; restore: (json: string) => void }`
  - `type UndoableRegistration = { rebase: () => void }` — la base dell'archivio diventa il valore attuale, senza passo.
  - `HISTORY_SETTLE_MS = 400`, `HISTORY_LIMIT = 100`
  - `registerUndoable(handle: UndoableHandle): UndoableRegistration` — senza `window` restituisce una registrazione che non fa nulla.
  - `suspendHistoryWhile(predicate: () => boolean): () => void` — restituisce la funzione che rimuove la sospensione.
  - `withoutHistory(fn: () => void): void` — esegue `fn`, poi (in `untrack`) rimette la base di ogni archivio registrato al suo valore attuale: i cambiamenti che l'app fa da sola (curve di base, tracce create in modo pigro, testina della timeline, Stop) non diventano mai passi.
  - `history`: oggetto con getter reattivi `canUndo: boolean`, `canRedo: boolean`, `suspended: boolean`, `latestStepId: number | null` e metodi `commit(): number | null`, `undo(): boolean`, `redo(): boolean`, `undoIfLatest(stepId: number): boolean`.

**Comportamento (decisioni che il codice deve rispettare):**

1. Ogni archivio registrato ha una **base** (`snapshot()` alla registrazione) e un `$effect` (dentro `$effect.root`) che:
   - se `history.suspended` è vero: segna l'archivio come "sospeso", chiude il passo pendente (`commit()` in `untrack`) e fa `return` **prima** di leggere l'archivio;
   - altrimenti legge `snapshot()`; se l'archivio era "sospeso" toglie il segno, mette base = istantanea attuale e fa `return` (ciò che è cambiato durante la sospensione non diventa un passo);
   - se l'istantanea è uguale alla base non fa nulla; altrimenti, in `untrack`: nel passo pendente `before[key] ??= base`, `after[key] = istantanea`, base = istantanea, e riavvia il timer di quiete.
2. **Timer di quiete**: unico, `HISTORY_SETTLE_MS`, riavviato a ogni cambiamento; allo scadere chiama `commit()` solo se nessun puntatore è premuto.
3. **Gesto**: ascoltatori su `window` in cattura: `pointerdown` → puntatore premuto; `pointerup` e `pointercancel` → non premuto, e `commit()` immediato. Così un trascinamento lungo resta un passo.
4. `commit()`: senza passo pendente restituisce `null`; altrimenti assegna un id crescente, mette il passo in cima alla pila Annulla, svuota la pila Ripristina, tiene al massimo `HISTORY_LIMIT` passi (scarta i più vecchi) e restituisce l'id.
5. `undo()`: se sospesa → `false`. Altrimenti `flushSync()`, `commit()`; se la pila è vuota → `false`; toglie il passo in cima, per ogni chiave `restore(before[key])` e subito base = `snapshot()` (letto dopo il restore: così l'effetto che seguirà troverà base = istantanea e non registrerà il ripristino); sposta il passo nella pila Ripristina; `true`. `redo()` è simmetrico con `after`.
6. `undoIfLatest(id)`: `flushSync()`, `commit()`; se `latestStepId === id` → `undo()`, altrimenti `false`.
7. `canUndo`/`canRedo` sono falsi mentre la cronologia è sospesa. `latestStepId` = id in cima alla pila Annulla o `null`.
8. `withoutHistory(fn)`: prima di `fn()`, in `untrack` e solo se la cronologia non è sospesa, registra nel passo pendente ogni archivio non sospeso la cui istantanea differisce dalla base (una modifica dell'utente che il suo effetto non ha ancora visto: senza questo verrebbe assorbita e non sarebbe annullabile); poi chiama `fn()`; poi per ogni archivio registrato base = `snapshot()` (dentro `untrack`, così chiamarla da un `$effect` non ne allarga le dipendenze). Un passo pendente resta com'è: tiene il suo `before`/`after`.

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/state/history.svelte.spec.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';

type HistoryModule = typeof import('./history.svelte');

// Fresh module per test: history is a module singleton, and vi.resetModules() does not
// re-evaluate modules in the browser project, so a cache-busting query gives a new instance.
let generation = 0;
async function freshHistory(): Promise<HistoryModule> {
	return import(/* @vite-ignore */ `./history.svelte.ts?fresh=${++generation}`);
}

function fakeStore(h: HistoryModule, key: string, initial: Record<string, number>) {
	const state = $state({ ...initial });
	const registration = h.registerUndoable({
		key,
		snapshot: () => JSON.stringify(state),
		restore: (json) => Object.assign(state, JSON.parse(json))
	});
	flushSync();
	return { state, registration };
}

function settle(h: HistoryModule) {
	flushSync();
	vi.advanceTimersByTime(h.HISTORY_SETTLE_MS);
}

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('history', () => {
	it('records a settled change as one step that undo reverts and redo reapplies', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		expect(h.history.canUndo).toBe(true);
		expect(h.history.undo()).toBe(true);
		expect(state.v).toBe(0);
		expect(h.history.canRedo).toBe(true);
		expect(h.history.redo()).toBe(true);
		expect(state.v).toBe(1);
	});

	it('merges changes arriving within the settle window into one step', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		vi.advanceTimersByTime(h.HISTORY_SETTLE_MS - 1);
		state.v = 2;
		settle(h);
		h.history.undo();
		expect(state.v).toBe(0);
		expect(h.history.canUndo).toBe(false);
	});

	it('keeps a pointer gesture as one step however long it lasts', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		window.dispatchEvent(new PointerEvent('pointerdown'));
		state.v = 1;
		flushSync();
		vi.advanceTimersByTime(1000);
		state.v = 2;
		flushSync();
		vi.advanceTimersByTime(1000);
		expect(h.history.canUndo).toBe(false);
		window.dispatchEvent(new PointerEvent('pointerup'));
		expect(h.history.canUndo).toBe(true);
		h.history.undo();
		expect(state.v).toBe(0);
		expect(h.history.canUndo).toBe(false);
	});

	it('undoes changes made together to several stores as one step', async () => {
		const h = await freshHistory();
		const a = fakeStore(h, 'a', { v: 0 });
		const b = fakeStore(h, 'b', { w: 0 });
		a.state.v = 1;
		b.state.w = 1;
		settle(h);
		h.history.undo();
		expect([a.state.v, b.state.w]).toEqual([0, 0]);
		expect(h.history.canUndo).toBe(false);
	});

	it('does not record the restore as a new step', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		h.history.undo();
		settle(h);
		expect(h.history.canUndo).toBe(false);
		expect(h.history.canRedo).toBe(true);
	});

	it('drops the redo steps when a new change follows an undo', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		h.history.undo();
		state.v = 5;
		settle(h);
		expect(h.history.canRedo).toBe(false);
	});

	it('records nothing for what changes while suspended', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { v: 0 });
		gate.on = true;
		flushSync();
		state.v = 9;
		settle(h);
		gate.on = false;
		settle(h);
		expect(h.history.canUndo).toBe(false);
		expect(state.v).toBe(9);
	});

	it('closes the pending step when the suspension starts', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		gate.on = true;
		flushSync();
		gate.on = false;
		flushSync();
		expect(h.history.canUndo).toBe(true);
		expect(h.history.undo()).toBe(true);
		expect(state.v).toBe(0);
	});

	it('refuses undo and redo while suspended', async () => {
		const h = await freshHistory();
		const gate = $state({ on: false });
		h.suspendHistoryWhile(() => gate.on);
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		settle(h);
		gate.on = true;
		flushSync();
		expect(h.history.canUndo).toBe(false);
		expect(h.history.undo()).toBe(false);
		expect(state.v).toBe(1);
	});

	it('keeps at most HISTORY_LIMIT steps', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		for (let i = 1; i <= h.HISTORY_LIMIT + 5; i++) {
			state.v = i;
			settle(h);
		}
		let undone = 0;
		while (h.history.undo()) undone++;
		expect(undone).toBe(h.HISTORY_LIMIT);
		expect(state.v).toBe(5);
	});

	it('commit closes the pending step and undoIfLatest undoes only that step while latest', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		state.v = 1;
		flushSync();
		const id = h.history.commit();
		expect(id).not.toBeNull();
		expect(h.history.latestStepId).toBe(id);
		state.v = 2;
		flushSync();
		h.history.commit();
		expect(h.history.undoIfLatest(id!)).toBe(false);
		expect(state.v).toBe(2);
		h.history.undo();
		expect(h.history.undoIfLatest(id!)).toBe(true);
		expect(state.v).toBe(0);
	});

	it('never turns changes made inside withoutHistory into steps', async () => {
		const h = await freshHistory();
		const { state } = fakeStore(h, 'a', { v: 0 });
		h.withoutHistory(() => {
			state.v = 4;
		});
		settle(h);
		expect(h.history.canUndo).toBe(false);
		expect(state.v).toBe(4);
	});

	it('rebase makes the current value the new baseline without a step', async () => {
		const h = await freshHistory();
		const { state, registration } = fakeStore(h, 'a', { v: 0 });
		state.v = 3;
		registration.rebase();
		settle(h);
		expect(h.history.canUndo).toBe(false);
	});
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/history.svelte.spec.ts`
Expected: FAIL — `./history.svelte` non risolto.

- [ ] **Step 3: implementa** `src/lib/state/history.svelte.ts` secondo Interfaces e Comportamento (stato reattivo con `$state`; registro archivi in una `Map`; ascoltatori `pointerdown`/`pointerup`/`pointercancel` registrati una volta al caricamento del modulo, solo se `window` esiste).

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/history.svelte.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/history.svelte.ts src/lib/state/history.svelte.spec.ts
git commit -m "feat(state): session undo history over registered stores"
```

---

### Task 2: Ogni archivio salvato è annullabile; il Play sospende la cronologia

**Files:**

- Modify: `src/lib/state/persisted.svelte.ts` (opzione `undoable`, registrazione, ribase nel gestore `storage`)
- Modify: `src/lib/state/animation-persistence.ts` (+ `historyAnimationState`)
- Modify: `src/lib/state/animation.svelte.ts` (opzione `undoable`, `suspendHistoryWhile`, `scrubTo`/`stopAnimation` dentro `withoutHistory`)
- Modify: `src/lib/state/keyframes.svelte.ts` (`ensureTrack` dentro `withoutHistory`)
- Test: `src/lib/state/persisted.svelte.spec.ts`, `src/lib/state/animation-persistence.spec.ts`, `src/lib/state/animation.persistence.svelte.spec.ts`, `src/lib/state/keyframes.svelte.spec.ts`

**Interfaces:**

- Consumes: Task 1 (`registerUndoable`, `suspendHistoryWhile`, `history`).
- Produces:
  - `PersistedOptions<T>` + `undoable?: boolean | ((state: T) => Partial<T>)` — predefinito `true` (istantanea = `serialize`); `false` = fuori dalla cronologia; funzione = cosa entra nella cronologia. Con `window` e `undoable !== false`, `createPersisted` registra `{ key, snapshot: () => JSON.stringify(proiezione($state.snapshot(state))), restore: (json) => Object.assign(state, JSON.parse(json)) }` e, nel gestore `storage`, dopo aver applicato i dati remoti chiama `registration.rebase()`.
  - `historyAnimationState(state: AnimationState): Omit<PersistedAnimationState, 'audioSource'>` in `animation-persistence.ts`.
  - In `animation.svelte.ts`: `undoable: historyAnimationState` nelle opzioni di `animationState`; subito dopo `holdWritesWhile(...)`, anche `suspendHistoryWhile(() => animationState.isPlaying)`. Il corpo di `scrubTo` e quello di `stopAnimation` girano dentro `withoutHistory` (la testina, i valori che i keyframe vi applicano e l'azzeramento della miscela allo Stop non sono passi). `refreshPreview` invece no: i valori che riapplica dopo una modifica ai keyframe entrano nello stesso passo della modifica.
  - In `animation.svelte.ts` (solo con `window`): un `$effect.root` a livello di modulo che, quando nessuno strato pilota (`DRIVER_LAYERS`) è acceso, chiama `untrack(() => audioSource.stop())`. Così un Annulla/Ripristina che spegne l'ultimo effetto audio chiude anche il microfono, come fa `setLayerEnabled` (il ripristino passa da `Object.assign`, non dai setter). Test: spia su `audioSource.stop`, accendi Onda audio come passo, Annulla, `flushSync` → `stop` chiamato. Test dello Stop: Stop a timeline **in pausa** su un anello con morph (`createRingMorph(0)`, Play, attesa, Pausa) non aggiunge passi.
  - In `keyframes.svelte.ts`: `ensureTrack` crea la traccia mancante dentro `withoutHistory` (la crea in modo pigro ogni cursore animabile che compare); se la traccia c'è già non fa nulla.

- [ ] **Step 1: scrivi i test che falliscono.**

  In `src/lib/state/persisted.svelte.spec.ts` (importa `history` da `./history.svelte`; ogni test chiude prima i passi lasciati aperti da altri test con `flushSync(); history.commit();`):

```ts
describe('createPersisted: undo history', () => {
	it('registers every store with the undo history', () => {
		flushSync();
		history.commit();
		const state = make(freshKey());
		flushSync(() => (state.n = 5));
		history.commit();
		history.undo();
		expect(state.n).toBe(0);
	});
	it('keeps a store out of history with undoable: false', () => {
		flushSync();
		history.commit();
		const state = make(freshKey(), { undoable: false });
		flushSync(() => (state.n = 5));
		history.commit();
		history.undo();
		expect(state.n).toBe(5);
	});
	it('leaves fields outside the undoable projection untouched by undo', () => {
		flushSync();
		history.commit();
		const state = make(freshKey(), { undoable: ({ n }) => ({ n }) });
		flushSync(() => {
			state.n = 1;
			state.label = 'x';
		});
		history.commit();
		history.undo();
		expect(state.n).toBe(0);
		expect(state.label).toBe('x');
	});
	it('does not turn a change from another tab into an undo step', () => {
		const key = freshKey();
		const state = make(key);
		flushSync();
		history.commit();
		const before = history.latestStepId;
		window.dispatchEvent(
			new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'remote' }) })
		);
		flushSync();
		expect(state.n).toBe(7);
		expect(history.commit()).toBeNull();
		expect(history.latestStepId).toBe(before);
	});
});
```

In `src/lib/state/animation-persistence.spec.ts`:

```ts
it('leaves the audio source out of the undo projection', () => {
	const projected = historyAnimationState({ ...structuredClone(D), audioSource: 'off' });
	expect(projected).not.toHaveProperty('audioSource');
	expect(projected.durationSec).toBe(D.durationSec);
});
```

In `src/lib/state/animation.persistence.svelte.spec.ts` (riusa la preparazione del test "writes nothing while playing…": traccia di rotazione del caleidoscopio armata):

```ts
it('adds no undo step while playing and none on pause', async () => {
	setLayerEnabled('kaleidoscope', true);
	keyframes.ensureTrack(ROT);
	keyframes.addKeyframe(ROT, { time: 0, value: 0 });
	keyframes.addKeyframe(ROT, { time: 1, value: 360 });
	keyframes.setTrackEnabled(ROT, true);
	setAnimationDurationSec(2);
	flushSync();
	history.commit();
	const before = history.latestStepId;
	togglePlay();
	flushSync();
	expect(history.canUndo).toBe(false);
	await new Promise((resolve) => setTimeout(resolve, 300));
	togglePlay(); // pause
	flushSync();
	expect(history.commit()).toBeNull();
	expect(history.latestStepId).toBe(before);
});

it('adds no undo step for scrubbing the playhead or pressing Stop', () => {
	setLayerEnabled('kaleidoscope', true);
	keyframes.ensureTrack(ROT);
	keyframes.addKeyframe(ROT, { time: 0, value: 0 });
	keyframes.addKeyframe(ROT, { time: 1, value: 360 });
	keyframes.setTrackEnabled(ROT, true);
	flushSync();
	history.commit();
	const before = history.latestStepId;
	scrubTo(0.5);
	flushSync();
	stopAnimation();
	flushSync();
	expect(history.commit()).toBeNull();
	expect(history.latestStepId).toBe(before);
});

it('keeps the audio source out of undo', async () => {
	flushSync();
	history.commit();
	await setAudioSource('off');
	flushSync();
	history.commit();
	history.undo();
	expect(animationState.audioSource).toBe('off');
});
```

In `src/lib/state/keyframes.svelte.spec.ts` (importa `flushSync` e `history`):

```ts
it('creating an empty track lazily is not an undo step', () => {
	flushSync();
	history.commit();
	keyframes.ensureTrack('test.lazy.track');
	flushSync();
	expect(history.commit()).toBeNull();
	expect(keyframes.tracks['test.lazy.track']).toBeDefined();
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/persisted.svelte.spec.ts src/lib/state/animation-persistence.spec.ts src/lib/state/animation.persistence.svelte.spec.ts src/lib/state/keyframes.svelte.spec.ts`
Expected: FAIL — opzione `undoable` ignorata, `historyAnimationState` inesistente, nessuna sospensione durante il Play, testina/Stop/traccia pigra registrati come passi.

- [ ] **Step 3: implementa** come da Interfaces.

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/persisted.svelte.spec.ts src/lib/state/animation-persistence.spec.ts src/lib/state/animation.persistence.svelte.spec.ts src/lib/state/animation.svelte.spec.ts src/lib/state/history.svelte.spec.ts src/lib/state/keyframes.svelte.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/persisted.svelte.ts src/lib/state/persisted.svelte.spec.ts src/lib/state/animation-persistence.ts src/lib/state/animation-persistence.spec.ts src/lib/state/animation.svelte.ts src/lib/state/animation.persistence.svelte.spec.ts src/lib/state/keyframes.svelte.ts src/lib/state/keyframes.svelte.spec.ts
git commit -m "feat(state): make persisted stores undoable and suspend history during playback"
```

---

### Task 3: Gli ultimi archivi su rune-sync passano allo strumento

**Files:**

- Create: `src/lib/state/stored-shapes.ts`
- Test: `src/lib/state/stored-shapes.spec.ts` (node)
- Modify: `src/lib/state/composition.ts` (righe 1 e 20-28, 69-71: `colorMode`, `canvasFormat`, `uiState`)
- Modify: `src/lib/state/path-library.ts` (righe 1 e 5: `pathLibrary`)
- Modify: `src/lib/state/composition.svelte.spec.ts`, `src/lib/state/path-library.svelte.spec.ts` (via i mock di `rune-sync/localstorage`, localStorage pulito prima di ogni test)

**Interfaces:**

- Consumes: Task 2 (`createPersisted` con `undoable`); F1 `isRecord` da `./persisted-codec`.
- Produces, in `stored-shapes.ts` (puro):
  - `normalizeColorMode(data: unknown): ColorModeState` — `mode` ∈ `monochrome | palette | manual`, altrimenti `'monochrome'`; `palette` intero ≥ 0, altrimenti `0`.
  - `type CanvasFormatState = { printFormat: PrintFormatId | null; orientation: Orientation }` e `normalizeCanvasFormat(data: unknown): CanvasFormatState` — `printFormat` tra gli id di `PRINT_FORMATS`, altrimenti `null`; `orientation` ∈ `portrait | landscape`, altrimenti `'portrait'`.
  - `type CompositionUiState = { expandedRings: Record<number, boolean> }` e `normalizeUiState(data: unknown): CompositionUiState` — tiene solo i valori booleani.
  - `normalizePathLibrary(data: unknown): PathLibrary` — tiene solo le voci oggetto con `id` stringa non vuota e `path` valido (`cmds` array di `'M' | 'L' | 'Q' | 'C' | 'Z'`, `crds` array di numeri finiti); per le voci tenute: `name` stringa o `''`, `createdAt` numero finito o `0`, `secondaryPath` valido o `null`, `builtin: true` solo se era `true` (altrimenti la chiave non c'è), `gridOptions` tenuto solo se `{ visible: boolean, snap: boolean, density: numero finito }` (altrimenti la chiave non c'è).
- Archivi (stesse esportazioni e stesse forme di oggi):
  - `colorMode = createPersisted({ key: 'color-mode', version: 1, initial: { mode: 'monochrome', palette: 0 }, normalize: normalizeColorMode })`
  - `canvasFormat = createPersisted({ key: 'canvas-format', version: 1, initial: { printFormat: null, orientation: 'portrait' }, normalize: normalizeCanvasFormat })`
  - `uiState = createPersisted({ key: 'composition-ui', version: 1, initial: { expandedRings: {} }, normalize: normalizeUiState, undoable: false })` (pannelli aperti/chiusi: fuori dall'Annulla)
  - `pathLibrary = createPersisted({ key: 'path-library', version: 1, initial: { entries: [] }, normalize: normalizePathLibrary })`
  - `seedBuiltinCurves()` inserisce le curve di base mancanti dentro `withoutHistory` (Task 1): seminare la libreria al primo ingresso in Tracciati non è un passo. Se non manca nulla non fa nulla.

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/state/stored-shapes.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
	normalizeCanvasFormat,
	normalizeColorMode,
	normalizePathLibrary,
	normalizeUiState
} from './stored-shapes';

const path = { cmds: ['M', 'L'], crds: [0, 0, 10, 10] };

describe('stored shapes', () => {
	it('repairs the color mode', () => {
		expect(normalizeColorMode({ mode: 'palette', palette: 2 })).toEqual({
			mode: 'palette',
			palette: 2
		});
		expect(normalizeColorMode({ mode: 'neon', palette: -1 })).toEqual({
			mode: 'monochrome',
			palette: 0
		});
		expect(normalizeColorMode(null)).toEqual({ mode: 'monochrome', palette: 0 });
	});
	it('repairs the canvas format', () => {
		expect(normalizeCanvasFormat({ printFormat: 'a4', orientation: 'landscape' })).toEqual({
			printFormat: 'a4',
			orientation: 'landscape'
		});
		expect(normalizeCanvasFormat({ printFormat: 'a0', orientation: 'up' })).toEqual({
			printFormat: null,
			orientation: 'portrait'
		});
	});
	it('keeps only boolean expanded flags', () => {
		expect(normalizeUiState({ expandedRings: { 0: true, 1: 'yes', 2: false } })).toEqual({
			expandedRings: { 0: true, 2: false }
		});
		expect(normalizeUiState(5)).toEqual({ expandedRings: {} });
	});
	it('keeps valid library entries and repairs their optional fields', () => {
		const out = normalizePathLibrary({
			entries: [
				{ id: 'a', name: 'Petali', createdAt: 1, path, secondaryPath: null, builtin: true },
				{ id: 'b', path, secondaryPath: { cmds: ['X'], crds: [] }, gridOptions: { visible: 1 } },
				{ id: '', path },
				{ id: 'c', path: { cmds: ['M'], crds: ['x'] } },
				'junk'
			]
		});
		expect(out.entries).toEqual([
			{ id: 'a', name: 'Petali', createdAt: 1, path, secondaryPath: null, builtin: true },
			{ id: 'b', name: '', createdAt: 0, path, secondaryPath: null }
		]);
		expect(normalizePathLibrary(null)).toEqual({ entries: [] });
	});
});
```

In `src/lib/state/path-library.svelte.spec.ts`: togli il `vi.mock('rune-sync/localstorage', …)`, aggiungi in cima ai `describe` un `beforeEach(() => localStorage.clear())` (prima di `vi.resetModules()`), e il test:

```ts
describe('path library storage', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
	});
	it('loads a library saved before versioning and keeps a backup', async () => {
		const raw = JSON.stringify({
			entries: [
				{
					id: 'u1',
					name: 'Mia',
					createdAt: 1,
					path: { cmds: ['M', 'L'], crds: [0, 0, 1, 1] },
					secondaryPath: null
				}
			]
		});
		localStorage.setItem('path-library', raw);
		const mod: typeof import('./path-library') = await import(
			/* @vite-ignore */ `./path-library.ts?fresh=${++generation}`
		);
		expect(mod.pathLibrary.entries.map((e) => e.id)).toEqual(['u1']);
		expect(localStorage.getItem('bettona-backup:path-library:v0')).toBe(raw);
	});
	it('seeding the builtin curves is not an undo step', async () => {
		const { history } = await import('./history.svelte');
		const mod: typeof import('./path-library') = await import(
			/* @vite-ignore */ `./path-library.ts?fresh=${++generation}`
		);
		flushSync();
		history.commit();
		mod.seedBuiltinCurves();
		flushSync();
		expect(history.commit()).toBeNull();
		expect(mod.pathLibrary.entries.filter((e) => e.builtin)).toHaveLength(10);
	});
});
```

(Importa `flushSync` da `svelte` in quel file e dichiara `let generation = 0;` in cima al file: ogni import con `?fresh=` crea un archivio `pathLibrary` nuovo, che legge lo storage appena preparato; `./history.svelte` resta condiviso.)

In `src/lib/state/composition.svelte.spec.ts`: togli il `vi.mock('rune-sync/localstorage', …)` (resta il mock di `./composition-persistence.svelte`) e aggiungi `localStorage.clear()` al `beforeEach` che già chiama `vi.resetModules()`.

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/stored-shapes.spec.ts src/lib/state/path-library.svelte.spec.ts src/lib/state/composition.svelte.spec.ts`
Expected: FAIL — `./stored-shapes` inesistente; nessuna copia di sicurezza per `path-library`.

- [ ] **Step 3: implementa** `stored-shapes.ts` e sposta i quattro archivi come da Interfaces (togli gli import di `rune-sync/localstorage` da `composition.ts` e `path-library.ts`).

- [ ] **Step 4: verifica che passino** (anche gli altri spec che usano questi archivi)

Run: `bunx vitest --run src/lib/state src/lib/components/ColorsSection.svelte.spec.ts src/lib/components/CustomCurveItem.svelte.spec.ts src/routes/paths`
Expected: PASS (se un file indicato non esiste, toglilo dal comando).

- [ ] **Step 5: commit**

```bash
git add src/lib/state/stored-shapes.ts src/lib/state/stored-shapes.spec.ts src/lib/state/composition.ts src/lib/state/path-library.ts src/lib/state/composition.svelte.spec.ts src/lib/state/path-library.svelte.spec.ts
git commit -m "refactor(state): move color mode, canvas format, ui state and library onto the versioned store"
```

---

### Task 4: L'app parte anche con lo storage bloccato

**Files:**

- Create: `src/lib/state/locale-storage.ts`
- Test: `src/lib/state/locale-storage.svelte.spec.ts` (browser)
- Modify: `src/lib/state/locale.svelte.ts` (registra la strategia prima di `getLocale()`)
- Modify: `vite.config.ts` (`strategy` del plugin paraglide)
- Modify: `src/routes/+layout.svelte` (import del modulo lingua per effetto collaterale)
- Create: `src/routes/(app)/blocked-storage.e2e.ts`

**Interfaces:**

- Produces:
  - `LOCALE_STRATEGY = 'custom-safeLocalStorage'`
  - `safeLocaleStorage: { getLocale(): string | undefined; setLocale(locale: string): void }` — legge/scrive `localStorageKey` (da `$lib/paraglide/runtime`, oggi `'PARAGLIDE_LOCALE'`) dentro `try`; lettura che lancia → `undefined`; scrittura che lancia → ignorata.
  - In `locale.svelte.ts`, come prima istruzione: `defineCustomClientStrategy(LOCALE_STRATEGY, safeLocaleStorage)`.
  - `vite.config.ts`: `strategy: ['custom-safeLocalStorage', 'preferredLanguage', 'baseLocale']`.
  - `src/routes/+layout.svelte`: `import '$lib/state/locale.svelte';` così la strategia è registrata prima di qualunque testo tradotto.

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/state/locale-storage.svelte.spec.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { localStorageKey } from '$lib/paraglide/runtime';
import { safeLocaleStorage } from './locale-storage';

afterEach(() => vi.restoreAllMocks());

describe('safeLocaleStorage', () => {
	it('reads and writes the saved language', () => {
		safeLocaleStorage.setLocale('it');
		expect(localStorage.getItem(localStorageKey)).toBe('it');
		expect(safeLocaleStorage.getLocale()).toBe('it');
	});
	it('reports no saved language when storage cannot be read', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('denied', 'SecurityError');
		});
		expect(safeLocaleStorage.getLocale()).toBeUndefined();
	});
	it('ignores a write that storage refuses', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('full', 'QuotaExceededError');
		});
		expect(() => safeLocaleStorage.setLocale('en')).not.toThrow();
	});
});
```

E `src/routes/(app)/blocked-storage.e2e.ts`:

```ts
import { expect, test } from '@playwright/test';

test('the app opens and works with browser storage blocked', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await page.addInitScript(() => {
		const deny = () => {
			throw new DOMException('denied', 'SecurityError');
		};
		for (const method of ['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const) {
			Storage.prototype[method] = deny as never;
		}
	});
	await page.goto('/paths');
	await expect(page.getByTestId('tracciati-base-list')).toBeVisible();
	await page.getByTestId('nav-editor').click();
	await expect(page.getByTestId('nav-editor')).toHaveAttribute('aria-current', 'page');
	expect(errors).toEqual([]);
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/locale-storage.svelte.spec.ts` → Expected: FAIL (`./locale-storage` inesistente).
Run: `bunx playwright test blocked-storage` → Expected: FAIL (la pagina non si apre: errori di storage dagli archivi rimasti e da paraglide). Se Task 3 è già fatto, l'errore residuo è quello di paraglide.

- [ ] **Step 3: implementa** come da Interfaces.

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/locale-storage.svelte.spec.ts src/lib/state/locale.svelte.spec.ts src/lib/components/LanguageSwitcher.svelte.spec.ts` (togli i file che non esistono) → Expected: PASS.
Run: `bunx playwright test blocked-storage` → Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/locale-storage.ts src/lib/state/locale-storage.svelte.spec.ts src/lib/state/locale.svelte.ts vite.config.ts src/routes/+layout.svelte "src/routes/(app)/blocked-storage.e2e.ts"
git commit -m "fix(locale): keep the app usable when browser storage is blocked"
```

---

### Task 5: Avvisi

**Files:**

- Create: `src/lib/state/toasts.svelte.ts`, `src/lib/components/Toaster.svelte`
- Modify: `src/routes/+layout.svelte` (`<Toaster />` dopo `{@render children()}`)
- Modify: `messages/en.json`, `messages/it.json` (`toast_dismiss`: "Dismiss" / "Chiudi")
- Test: `src/lib/state/toasts.svelte.spec.ts`, `src/lib/components/Toaster.svelte.spec.ts` (browser)

**Interfaces:**

- Produces:
  - `type ToastAction = { label: string; run: () => void }`; `type Toast = { id: number; message: string; action?: ToastAction }`
  - `TOAST_DURATION_MS = 6000`, `TOAST_LIMIT = 3`
  - `toasts: { readonly items: Toast[] }` (lista reattiva, dal più vecchio al più nuovo)
  - `showToast(input: { message: string; action?: ToastAction; durationMs?: number }): number` — aggiunge in fondo, scarta i più vecchi oltre `TOAST_LIMIT`, si chiude da solo dopo `durationMs ?? TOAST_DURATION_MS`.
  - `dismissToast(id: number): void`
  - `Toaster.svelte`: contenitore fisso in basso al centro, `aria-live="polite"`; per ogni avviso `data-testid="toast"` con il testo, il bottone azione `data-testid="toast-action"` (esegue `run()` e chiude l'avviso) e il bottone chiudi `data-testid="toast-dismiss"` con `aria-label={m.toast_dismiss()}`.

- [ ] **Step 1: scrivi i test che falliscono.** `src/lib/state/toasts.svelte.spec.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ToastsModule = typeof import('./toasts.svelte');
let generation = 0;
async function fresh(): Promise<ToastsModule> {
	return import(/* @vite-ignore */ `./toasts.svelte.ts?fresh=${++generation}`);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('toasts', () => {
	it('shows a notice and closes it after six seconds', async () => {
		const t = await fresh();
		t.showToast({ message: 'Anello 1 eliminato' });
		expect(t.toasts.items.map((x) => x.message)).toEqual(['Anello 1 eliminato']);
		vi.advanceTimersByTime(t.TOAST_DURATION_MS - 1);
		expect(t.toasts.items).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('closes a notice on request', async () => {
		const t = await fresh();
		const id = t.showToast({ message: 'x' });
		t.dismissToast(id);
		expect(t.toasts.items).toHaveLength(0);
	});
	it('keeps at most three notices, dropping the oldest', async () => {
		const t = await fresh();
		for (const message of ['a', 'b', 'c', 'd']) t.showToast({ message });
		expect(t.toasts.items.map((x) => x.message)).toEqual(['b', 'c', 'd']);
	});
});
```

`src/lib/components/Toaster.svelte.spec.ts`:

```ts
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Toaster from './Toaster.svelte';
import { showToast, toasts } from '$lib/state/toasts.svelte';

describe('Toaster', () => {
	it('runs the action and closes the notice', async () => {
		const run = vi.fn();
		render(Toaster);
		showToast({ message: 'Curva eliminata', action: { label: 'Annulla', run } });
		await expect.element(page.getByTestId('toast')).toHaveTextContent('Curva eliminata');
		await page.getByTestId('toast-action').click();
		expect(run).toHaveBeenCalledOnce();
		expect(toasts.items).toHaveLength(0);
	});
	it('closes the notice with the dismiss button', async () => {
		render(Toaster);
		showToast({ message: 'Ciao' });
		await page.getByTestId('toast-dismiss').click();
		expect(toasts.items).toHaveLength(0);
	});
});
```

- [ ] **Step 2: verifica che falliscano** — Run: `bunx vitest --run src/lib/state/toasts.svelte.spec.ts src/lib/components/Toaster.svelte.spec.ts` → Expected: FAIL (moduli inesistenti).

- [ ] **Step 3: implementa** come da Interfaces; `Toaster.svelte` con lo stile dei componenti shadcn esistenti (`Button` per azione e chiudi), passato da `svelte-autofixer`.

- [ ] **Step 4: verifica che passino** — stesso comando + `bunx vitest --run src/lib/messages-parity.spec.ts` → Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/toasts.svelte.ts src/lib/state/toasts.svelte.spec.ts src/lib/components/Toaster.svelte src/lib/components/Toaster.svelte.spec.ts src/routes/+layout.svelte messages/en.json messages/it.json
git commit -m "feat(ui): bottom notices with an optional action"
```

---

### Task 6: ↶ ↷ in intestazione e scorciatoie

**Files:**

- Create: `src/lib/components/UndoRedoControls.svelte`, `src/lib/components/AppHeader.svelte`
- Modify: `src/routes/(app)/+layout.svelte` (righe 29-41 → `<AppHeader />`), `src/routes/paths/+page.svelte` (righe 134-146 → `<AppHeader />`; togli gli import non più usati)
- Modify: `messages/en.json`, `messages/it.json` (`header_undo`: "Undo" / "Annulla"; `header_redo`: "Redo" / "Ripristina")
- Test: `src/lib/components/UndoRedoControls.svelte.spec.ts` (browser)

**Interfaces:**

- Consumes: Task 1 `history`.
- Produces:
  - `UndoRedoControls.svelte`: due `Button` `variant="ghost" size="icon"` con icone `ArrowCounterClockwise` / `ArrowClockwise` (phosphor-svelte), `data-testid="history-undo"` / `"history-redo"`, `aria-label` e `title` = `m.header_undo()` / `m.header_redo()`, `disabled={!history.canUndo}` / `{!history.canRedo}`, click → `history.undo()` / `history.redo()`. `<svelte:window onkeydown>`: con `metaKey || ctrlKey` e tasto `z` (maiuscolo o minuscolo) → se il bersaglio è `input`, `textarea`, `select` o `isContentEditable` non fa nulla; altrimenti `preventDefault()` e `shiftKey ? redo() : undo()`; `ctrlKey` + `y` → `redo()`.
  - `AppHeader.svelte`: l'intestazione di oggi (stessa classe `flex items-center gap-2 border-b p-4`, `SidebarUI.SidebarTrigger`, poi a destra `UndoRedoControls`, `LanguageSwitcher`, link About con `data-testid="header-about-link"`).

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/components/UndoRedoControls.svelte.spec.ts`:

```ts
import { page, userEvent } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import UndoRedoControls from './UndoRedoControls.svelte';
import { history, registerUndoable } from '$lib/state/history.svelte';

const store = $state({ v: 0 });
registerUndoable({
	key: 'test-undo-redo',
	snapshot: () => JSON.stringify(store),
	restore: (json) => Object.assign(store, JSON.parse(json))
});

function change(v: number) {
	store.v = v;
	flushSync();
	history.commit();
}

describe('UndoRedoControls', () => {
	it('undoes and redoes from the buttons', async () => {
		render(UndoRedoControls);
		change(1);
		await page.getByTestId('history-undo').click();
		expect(store.v).toBe(0);
		await page.getByTestId('history-redo').click();
		expect(store.v).toBe(1);
	});
	it('undoes with Cmd/Ctrl+Z and redoes with Shift+Cmd/Ctrl+Z', async () => {
		render(UndoRedoControls);
		change(2);
		await userEvent.keyboard('{Control>}z{/Control}');
		expect(store.v).toBe(1);
		await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
		expect(store.v).toBe(2);
	});
	it('leaves Cmd/Ctrl+Z to a focused text field', async () => {
		render(UndoRedoControls);
		const input = document.createElement('input');
		document.body.appendChild(input);
		change(3);
		input.focus();
		await userEvent.keyboard('{Control>}z{/Control}');
		expect(store.v).toBe(3);
		input.remove();
	});
	it('disables undo when there is nothing to undo', async () => {
		render(UndoRedoControls);
		flushSync();
		history.commit();
		while (history.undo()) {
			/* empty the stack */
		}
		await expect.element(page.getByTestId('history-undo')).toBeDisabled();
	});
});
```

- [ ] **Step 2: verifica che falliscano** — Run: `bunx vitest --run src/lib/components/UndoRedoControls.svelte.spec.ts` → Expected: FAIL (componente inesistente).

- [ ] **Step 3: implementa** i due componenti e sostituisci le due intestazioni; `svelte-autofixer` su tutti i `.svelte` toccati.

- [ ] **Step 4: verifica che passino** — Run: `bunx vitest --run src/lib/components/UndoRedoControls.svelte.spec.ts "src/routes/(app)" src/routes/paths src/lib/messages-parity.spec.ts` → Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/components/UndoRedoControls.svelte src/lib/components/UndoRedoControls.svelte.spec.ts src/lib/components/AppHeader.svelte "src/routes/(app)/+layout.svelte" src/routes/paths/+page.svelte messages/en.json messages/it.json
git commit -m "feat(ui): undo and redo in the header with keyboard shortcuts"
```

---

### Task 7: Eliminare un anello mostra un avviso con "Annulla"

**Files:**

- Create: `src/lib/state/undo-toast.ts`
- Modify: `src/lib/components/RingEditor.svelte` (bottone elimina, righe 158-166: aggiungi `data-testid="ring-delete-{index}"` e l'avviso)
- Modify: `messages/en.json`, `messages/it.json` (`toast_undo`: "Undo" / "Annulla"; `toast_ring_deleted`: "{name} deleted" / "{name} eliminato")
- Test: `src/lib/components/RingEditor.svelte.spec.ts`

**Interfaces:**

- Consumes: Task 1 `history`; Task 5 `showToast`.
- Produces: `showUndoToast(message: string): void` in `undo-toast.ts` — `flushSync()`, `const id = history.commit()`, poi `showToast({ message, action: id === null ? undefined : { label: m.toast_undo(), run: () => history.undoIfLatest(id) } })`. In `RingEditor`: nome = `ring.name?.trim() || m.editor_ring_label({ index: index + 1 })`; `removeRing(index)`; `showUndoToast(m.toast_ring_deleted({ name }))`.

- [ ] **Step 1: scrivi il test che fallisce** in `src/lib/components/RingEditor.svelte.spec.ts` (usa il `morphRing()` del file, id `'test-ring'`; importa `flushSync` da `svelte`, `keyframes` da `$lib/state/keyframes.svelte`, `toasts` da `$lib/state/toasts.svelte`, `history` da `$lib/state/history.svelte`):

```ts
it('deleting a ring shows a notice whose Undo brings back the ring and its tracks', async () => {
	composition.rings = [morphRing()];
	const track = 'ring.test-ring.morphT';
	keyframes.ensureTrack(track);
	keyframes.addKeyframe(track, { time: 0, value: 0 });
	// Close the setup as its own step, so the deletion is a step of its own.
	flushSync();
	history.commit();
	render(RingEditor, { ring: composition.rings[0], index: 0 });
	await page.getByTestId('ring-delete-0').click();
	expect(composition.rings).toHaveLength(0);
	expect(keyframes.tracks[track]).toBeUndefined();
	const notice = toasts.items.at(-1)!;
	expect(notice.message).toContain('Ring 1');
	notice.action!.run();
	expect(composition.rings.map((r) => r.id)).toEqual(['test-ring']);
	expect(keyframes.tracks[track]?.keyframes).toHaveLength(1);
});
```

- [ ] **Step 2: verifica che fallisca** — Run: `bunx vitest --run src/lib/components/RingEditor.svelte.spec.ts` → Expected: FAIL (`ring-delete-0` non trovato / nessun avviso).

- [ ] **Step 3: implementa** come da Interfaces; `svelte-autofixer` su `RingEditor.svelte`.

- [ ] **Step 4: verifica che passi** — Run: `bunx vitest --run src/lib/components/RingEditor.svelte.spec.ts src/lib/messages-parity.spec.ts "src/routes/(app)/editor"` → Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/undo-toast.ts src/lib/components/RingEditor.svelte src/lib/components/RingEditor.svelte.spec.ts messages/en.json messages/it.json
git commit -m "feat(rings): deleting a ring offers Undo instead of nothing"
```

---

### Task 8: Eliminare una curva: niente conferma, avviso con "Annulla"

**Files:**

- Modify: `src/lib/components/CustomCurveItem.svelte` (via `pendingDelete` e i bottoni conferma/annulla, righe 30 e 100-128)
- Modify: `messages/en.json`, `messages/it.json` (`toast_curve_deleted`: "Curve “{name}” deleted" / "Curva «{name}» eliminata")
- Test: `src/lib/components/CustomCurveItem.svelte.spec.ts` (sostituisce il test "deletes only after confirm")

**Interfaces:**

- Consumes: Task 3 (`pathLibrary` annullabile), Task 7 `showUndoToast`.
- Produces: il bottone `custom-delete-{id}` elimina subito: `removeEntry(entry.id)` poi `showUndoToast(m.toast_curve_deleted({ name: entry.name }))`.

- [ ] **Step 1: sostituisci il test** "deletes only after confirm" con:

```ts
it('deletes at once and offers Undo', async () => {
	// Close the setup as its own step, so the deletion is a step of its own.
	flushSync();
	history.commit();
	render(CustomCurveItem, { entry: ENTRY, selected: true, onselect: vi.fn() });
	await page.getByTestId('custom-delete-u1').click();
	expect(pathLibrary.entries.find((e) => e.id === 'u1')).toBeUndefined();
	const notice = toasts.items.at(-1)!;
	notice.action!.run();
	expect(pathLibrary.entries.find((e) => e.id === 'u1')).toBeDefined();
});
```

(Importa `flushSync` da `svelte`, `toasts` da `$lib/state/toasts.svelte`, `history` da `$lib/state/history.svelte`. Se `ENTRY` non è già nella libreria all'inizio del test, il file lo inserisce già nel suo `beforeEach`: verificalo e mantienilo.)

- [ ] **Step 2: verifica che fallisca** — Run: `bunx vitest --run src/lib/components/CustomCurveItem.svelte.spec.ts` → Expected: FAIL (la curva resta: serve la conferma).

- [ ] **Step 3: implementa**; `svelte-autofixer` su `CustomCurveItem.svelte`.

- [ ] **Step 4: verifica che passi** — Run: `bunx vitest --run src/lib/components/CustomCurveItem.svelte.spec.ts src/lib/messages-parity.spec.ts src/routes/paths` → Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/components/CustomCurveItem.svelte src/lib/components/CustomCurveItem.svelte.spec.ts messages/en.json messages/it.json
git commit -m "feat(paths): deleting a curve offers Undo instead of a confirmation"
```

---

### Task 9: Verifica end-to-end della cronologia

**Files:**

- Modify: `src/lib/components/RingEditor.svelte` (`data-testid="ring-height-{index}"` sul `Slider` dell'altezza)
- Create: `src/routes/(app)/history.e2e.ts`

**Interfaces:**

- Consumes: Tasks 1–8 (`history-undo`, `toast`, `toast-action`, `ring-delete-{i}`, `ring-duplicate-{i}`, `ring-name-{i}`, `ring-height-{i}`, `timeline-play`, `nav-*`).

Regola già nota da F1: l'app carica gli archivi dopo l'evento `load`; dopo ogni `goto`/`reload` aspetta un elemento dell'interfaccia prima di leggere o scrivere lo storage.

- [ ] **Step 1: aggiungi il `data-testid`** e passa `RingEditor.svelte` da `svelte-autofixer`.

- [ ] **Step 2: scrivi l'e2e** `src/routes/(app)/history.e2e.ts` con questi cinque test (seed via `localStorage` nel formato senza busta, che l'app converte da sola):
  - **seed comune**: composizione con un anello `id: 'r1'` (prendi la forma da `DEFAULT_COMPOSITION` in `src/lib/state/default.ts`, ma con `secondaryTemplatePath` uguale a `templatePath`) e keyframe `{ tracks: { 'ring.r1.morphT': { paramId: 'ring.r1.morphT', enabled: true, keyframes: [k0 a time 0 value 0, k1 a time 1 value 1] } } }` (handle `{dx: 0.33, dy: 0}` / `{dx: -0.33, dy: 0}`); funzione `seed(page)` = `goto('/editor')`, attesa di `nav-editor`, `localStorage.clear()` + i due `setItem` (`composition`, `bettona-keyframes`), `reload`, attesa di `ring-delete-0`.
  - `'deleting a ring offers Undo, which brings it back with its animation'`: click `ring-delete-0` → `toast` visibile → click `toast-action` → `ring-delete-0` di nuovo visibile; in `localStorage` (`bettona-keyframes`, campo `data.tracks`) c'è ancora `ring.r1.morphT` (usa `expect.poll`).
  - `'one drag on the height slider is one undo step'`: apri la scheda dell'anello (click sul nome dell'anello se chiusa), leggi `aria-valuenow` del thumb in `ring-height-0` (`[role=slider]`), trascina col mouse da 20% a 80% della larghezza in 10 passi, rilascia → valore cambiato; click `history-undo` → `aria-valuenow` torna al valore iniziale; `history-undo` disabilitato (era l'unico passo).
  - `'playing adds no undo steps'`: `goto('/animate')` sul progetto appena seminato (nessun passo) → `history-undo` disabilitato → `timeline-play` → attesa 2 s → `history-undo` disabilitato → `timeline-play` (pausa) → `history-undo` ancora disabilitato.
  - `'Cmd/Ctrl+Z in a text field is left to the field'`: click `ring-duplicate-0` (un passo: ora 2 anelli) → apri la scheda e metti il fuoco in `ring-name-0` → `page.keyboard.press('ControlOrMeta+z')` → ancora 2 anelli (`ring-delete-1` visibile) → `page.locator('body').click()` per togliere il fuoco → `ControlOrMeta+z` → 1 anello (`ring-delete-1` assente).
  - `'undo works after moving to another section'`: click `ring-delete-0` → click `nav-paths` → click `history-undo` → click `nav-editor` → `ring-delete-0` visibile.
  - `'visiting every section adds no undo step'`: profilo pulito (`goto('/paths')`, `localStorage.clear()`, `reload`) → attesa di `tracciati-base-list` → `nav-editor` → `nav-composition` → `nav-animate` (attesa di `timeline-play`) → `history-undo` disabilitato.

- [ ] **Step 3: esegui** — Run: `bunx playwright test history` → Expected: PASS (6 test).

- [ ] **Step 4: prova che l'e2e protegge il gesto** — commenta temporaneamente in `history.svelte.ts` il `commit()` sul `pointerup` e il controllo "puntatore premuto" nel timer di quiete (o fai fallire in altro modo l'unione del gesto), riesegui `bunx playwright test history` → Expected: FAIL su "one drag…" (servono più Annulla). Ripristina e riesegui → PASS. Non committare la versione modificata.

- [ ] **Step 5: commit**

```bash
git add src/lib/components/RingEditor.svelte "src/routes/(app)/history.e2e.ts"
git commit -m "test(e2e): undo history across deletes, drags, playback, text fields and sections"
```

---

## Chiusura della PR (dopo i task)

- Gate completo: `bun run check`, `bunx vitest --run`, `bun run test:e2e`; `bunx eslint` + `bunx prettier --check` sui file del branch.
- Verifica nel browser (skill `run`): elimina un anello → avviso → Annulla; trascina un cursore → un solo ↶; Play 10 s → ↶ resta spento; Cmd+Z in un campo di testo non tocca il progetto.
- Revisione finale indipendente sull'intero branch, un giro di correzioni, poi push e link della PR.
