# F1 · Salvataggio completo e conversioni sicure — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ricaricando la pagina il progetto torna identico (caleidoscopio, effetti accesi, parametri audio, durata, fps, loop, andata-ritorno), con uno strumento unico per i dati salvati (versione + copia di sicurezza prima di ogni conversione) e nessuna scrittura nel salvataggio durante il Play.

**Architecture:** Nuovo `persisted.svelte.ts` con `createPersisted()`: uno `$state` sincronizzato con localStorage in una busta versionata `{"$version": n, "data": …}`, con conversioni a catena, copia di sicurezza del valore grezzo prima di ogni riscrittura automatica, accesso allo storage protetto da errori, sincronizzazione tra schede e sospensione delle scritture finché un predicato è vero (`holdWritesWhile`). La logica pura della busta sta in `persisted-codec.ts`. Composizione e keyframe passano allo strumento (stesse chiavi, stesso aspetto); caleidoscopio e impostazioni di animazione iniziano a salvarsi. L'animazione registra `holdWritesWhile(() => animationState.isPlaying)`: durante il Play nessuna scrittura; una sola a pausa/stop/fine e quando la pagina viene nascosta o chiusa.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§5 regola 5 "Tutto si salva da solo"; §2 riga "Salvataggio") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **F1**).

## Global Constraints

- Gate della PR: `bun run check` 0 errori · `bunx vitest --run` verde · `bun run test:e2e` verde. Lint: ~246 errori preesistenti; nessun errore nuovo nei file toccati (`bunx eslint <file>` + `bunx prettier --check <file>`).
- Ogni `.svelte` toccato passa da `mcp__svelte__svelte-autofixer` finché pulito (CLAUDE.md).
- Test con DOM o localStorage reale → `*.svelte.spec.ts` (progetto browser); logica pura → `*.spec.ts` (node). `expect.requireAssertions` è attivo: ogni `it` asserisce.
- Formato salvato: busta `{"$version": <intero>, "data": <payload>}`. Un valore senza busta (tutti i salvataggi di oggi) = versione **0**.
- Chiavi: invariate `composition` e `bettona-keyframes`; nuove `bettona-kaleidoscope` e `bettona-animation`; copie di sicurezza `bettona-backup:<chiave>:<etichetta>`, etichetta `v<versione del dato sostituito>` oppure `unreadable`.
- Versione di tutti e quattro gli archivi in questa PR: **1**.
- Si salvano: caleidoscopio (tutti i parametri + `enabled` + `liveTile`); animazione (`layers`, `audioBars`, `audioZones`, `audioSource`, `dataSeries`, `durationSec`, `fps`, `loop`, `alternate`). Mai salvati: `isPlaying`, `isPaused`, `progress`, `elapsedMs`. Microfono e File ripartono come Demo.
- Durante il Play nessuna scrittura; una scrittura a pausa/stop/fine, e su `pagehide` o `visibilitychange` → `hidden`.
- Nessun testo nuovo visibile (nessuna chiave i18n).
- Fuori scope, assegnato ad altre PR: opzioni di export (C1/C2), invito a riattivare microfono/file (A1), cronologia Annulla (F2), passaggio allo strumento di `color-mode`, `canvas-format`, `path-library`, `composition-ui` (M2, C2, S1).

## Review Focus

1. **Storage che lancia eccezioni** (navigazione privata: `getItem` → `SecurityError`; quota piena: `setItem` → `QuotaExceededError`): l'app parte con i valori predefiniti e continua a funzionare in memoria, senza crash. → test in Task 2.
2. **Dati scritti da una versione più nuova** (scheda vecchia aperta dopo un aggiornamento): mai sostituiti senza copia di sicurezza. → test in Task 2.
3. **Ricarica o chiusura durante il Play**: le modifiche fatte mentre suonava non si perdono. → test `pagehide` in Task 2.
4. **Keyframe corrotti o modificati a mano** (tipi sbagliati, valori non numerici, id duplicati): la timeline si apre senza errori; i keyframe invalidi spariscono, gli id duplicati si rigenerano (un id doppio farebbe crashare le liste con chiave). → test in Task 4.
5. **Due schede**, una in Play (scritture sospese) e l'altra che modifica: la prima applica le modifiche arrivate e alla pausa salva uno stato che le contiene. → test in Task 2.

---

## File Structure

- `src/lib/state/persisted-codec.ts` — **nuovo**, puro: busta versionata, catena di conversioni, confronto dati, chiavi delle copie di sicurezza.
- `src/lib/state/persisted.svelte.ts` — **nuovo**: `createPersisted`, `holdWritesWhile`, `flushPersistedWrites`, ascoltatori `pagehide`/`visibilitychange`.
- `src/lib/state/composition-persistence.svelte.ts` — passa a `createPersisted`; nuova `normalizeStoredComposition`.
- `src/lib/animation/keyframes.ts` — nuova `normalizeTracks` (validazione della forma).
- `src/lib/state/keyframes.svelte.ts` — passa a `createPersisted`.
- `src/lib/state/kaleidoscope.svelte.ts` — `DEFAULT_KALEIDOSCOPE`, `normalizeKaleidoscope`, salvataggio.
- `src/lib/state/animation-persistence.ts` — **nuovo**, puro: valori predefiniti, sanificazione, `normalizeAnimationState`, `serializeAnimationState`.
- `src/lib/state/animation.svelte.ts` — `animationState` su `createPersisted` + `holdWritesWhile`.
- `src/lib/components/LayoutModeSwitch.svelte`, `src/lib/components/TimelinePanel.svelte` — solo `data-testid` per l'e2e.
- Test: `persisted-codec.spec.ts`, `persisted.svelte.spec.ts`, `composition-persistence.svelte.spec.ts`, `composition.svelte.spec.ts`, `src/lib/animation/keyframes.spec.ts`, `keyframes.svelte.spec.ts`, `kaleidoscope.svelte.spec.ts`, `animation-persistence.spec.ts`, `animation.persistence.svelte.spec.ts`, `src/routes/(app)/persistence.e2e.ts`.

---

### Task 1: Busta versionata (codec puro)

**Files:**

- Create: `src/lib/state/persisted-codec.ts`
- Test: `src/lib/state/persisted-codec.spec.ts` (node)

**Interfaces:**

- Produces:
  - `type Migration = (data: unknown) => unknown`
  - `type Migrations = Readonly<Record<number, Migration>>` — `migrations[n]` porta un dato dalla versione `n` alla `n + 1`; un passo assente = identità.
  - `type Decoded = { kind: 'empty' } | { kind: 'unreadable' } | { kind: 'stored'; from: number; data: unknown }` — `from` = versione del dato salvato (0 = senza busta); `data` già convertito alla versione corrente se `from < version`, lasciato com'è se `from >= version`.
  - `decodeStored(raw: string | null, version: number, migrations?: Migrations): Decoded`
  - `encodeEnvelope(version: number, dataJson: string): string` — riceve il payload già serializzato (niente doppio `JSON.stringify`).
  - `sameData(a: unknown, b: unknown): boolean` — uguaglianza profonda di valori JSON che ignora l'ordine delle chiavi.
  - `backupKey(key: string, label: string): string` → `` `bettona-backup:${key}:${label}` ``
  - `isRecord(value: unknown): value is Record<string, unknown>` — oggetto non nullo e non array.

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/state/persisted-codec.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { backupKey, decodeStored, encodeEnvelope, isRecord, sameData } from './persisted-codec';

describe('decodeStored', () => {
	it('reports empty when nothing is stored', () => {
		expect(decodeStored(null, 1)).toEqual({ kind: 'empty' });
	});
	it('reads data stored at the current version', () => {
		expect(decodeStored(encodeEnvelope(1, '{"a":1}'), 1)).toEqual({
			kind: 'stored',
			from: 1,
			data: { a: 1 }
		});
	});
	it('treats a value without envelope as version 0 and runs every step in order', () => {
		const migrations = {
			0: (d: unknown) => ({ ...(d as object), b: 2 }),
			1: (d: unknown) => ({ ...(d as object), c: 3 })
		};
		expect(decodeStored('{"a":1}', 2, migrations)).toEqual({
			kind: 'stored',
			from: 0,
			data: { a: 1, b: 2, c: 3 }
		});
	});
	it('treats a missing step as identity', () => {
		expect(decodeStored('{"a":1}', 1)).toEqual({ kind: 'stored', from: 0, data: { a: 1 } });
	});
	it('treats a legacy array as version-0 data', () => {
		expect(decodeStored('[1,2]', 1)).toEqual({ kind: 'stored', from: 0, data: [1, 2] });
	});
	it('leaves data from a newer version untouched', () => {
		expect(decodeStored(encodeEnvelope(3, '{"z":true}'), 1)).toEqual({
			kind: 'stored',
			from: 3,
			data: { z: true }
		});
	});
	it('reports unreadable for invalid JSON', () => {
		expect(decodeStored('{not json', 1)).toEqual({ kind: 'unreadable' });
	});
	it('reports unreadable when a migration throws', () => {
		const migrations = {
			0: () => {
				throw new Error('boom');
			}
		};
		expect(decodeStored('{"a":1}', 1, migrations)).toEqual({ kind: 'unreadable' });
	});
});

describe('encodeEnvelope', () => {
	it('wraps the payload with its version', () => {
		expect(JSON.parse(encodeEnvelope(4, '{"x":[1]}'))).toEqual({ $version: 4, data: { x: [1] } });
	});
});

describe('sameData', () => {
	it('ignores key order', () => {
		expect(sameData({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
	});
	it('sees value, type, length and array-order differences', () => {
		expect(sameData({ a: 1 }, { a: '1' })).toBe(false);
		expect(sameData([1, 2], [2, 1])).toBe(false);
		expect(sameData({ a: 1 }, { a: 1, b: 2 })).toBe(false);
		expect(sameData(null, {})).toBe(false);
	});
});

describe('backupKey and isRecord', () => {
	it('namespaces backups per key and label', () => {
		expect(backupKey('composition', 'v0')).toBe('bettona-backup:composition:v0');
	});
	it('accepts only plain objects', () => {
		expect(isRecord({})).toBe(true);
		expect(isRecord([])).toBe(false);
		expect(isRecord(null)).toBe(false);
		expect(isRecord('x')).toBe(false);
	});
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/persisted-codec.spec.ts`
Expected: FAIL — `Failed to resolve import "./persisted-codec"`.

- [ ] **Step 3: implementa** `src/lib/state/persisted-codec.ts` con le firme dell'Interfaces. Busta riconosciuta solo se `isRecord(parsed)`, `Number.isInteger(parsed.$version)`, `parsed.$version >= 0` e `data` è chiave propria; qualunque altro JSON valido = versione 0 con `data = parsed`. Le conversioni girano dentro un `try` da `from` a `version - 1`; un'eccezione → `unreadable`.

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/persisted-codec.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/persisted-codec.ts src/lib/state/persisted-codec.spec.ts
git commit -m "feat(state): versioned storage envelope codec"
```

---

### Task 2: `createPersisted` — archivio salvato con copie di sicurezza, schede e sospensione

**Files:**

- Create: `src/lib/state/persisted.svelte.ts`
- Test: `src/lib/state/persisted.svelte.spec.ts` (browser)

**Interfaces:**

- Consumes: Task 1 (`decodeStored`, `encodeEnvelope`, `sameData`, `backupKey`, `Migrations`).
- Produces:
  - `type PersistedOptions<T extends object> = { key: string; version: number; initial: T; normalize: (data: unknown) => T; serialize?: (state: T) => Partial<T>; migrations?: Migrations; crossTab?: boolean }` — `serialize` predefinito = identità; `crossTab` predefinito `true`.
  - `createPersisted<T extends object>(options: PersistedOptions<T>): T` — restituisce lo `$state` (proxy). Senza `window` (test node): `$state(structuredClone(initial))`, nessuna persistenza.
  - `holdWritesWhile(predicate: () => boolean): () => void` — finché un predicato registrato è vero nessun archivio scrive; restituisce la funzione che lo rimuove. I predicati stanno in un array `$state` a livello di modulo, così registrarne uno ri-esegue gli effetti.
  - `flushPersistedWrites(): void` — scrive subito ogni archivio cambiato, anche se sospeso. Collegata a `pagehide` e a `visibilitychange` (quando `document.visibilityState === 'hidden'`), registrati una volta sola al caricamento del modulo.

**Comportamento (decisioni che il codice deve rispettare):**

1. **Caricamento sincrono** alla creazione; `getItem` dentro `try` (eccezione = niente salvato).
   - `empty` → stato = copia di `initial`; nessuna scrittura.
   - `unreadable`, oppure `normalize` che lancia → stato = copia di `initial`; etichetta `unreadable`.
   - `stored` → stato = `normalize(data)`; etichetta `v<from>` se `from !== version` **oppure** se `!sameData(JSON.parse(JSON.stringify(serialize(stato))), data)` (dato riparato da `normalize`).
   - Con un'etichetta: copia di sicurezza del valore grezzo in `backupKey(key, etichetta)`, e **solo se riuscita** riscrittura immediata nella busta corrente. Copia fallita → nessuna riscrittura automatica + `console.warn` (Ruling: un dato non si distrugge mai in automatico senza copia; una modifica dell'utente invece scrive normalmente).
2. **Effetto di scrittura** (in `$effect.root`): se un predicato di sospensione è vero → `return` **prima** di leggere lo stato (durante il Play l'effetto non si ri-esegue a ogni fotogramma). Altrimenti `JSON.stringify(serialize($state.snapshot(state)))`, confronto con l'ultimo salvato, scrittura della busta se diverso. `setItem` dentro `try`: errore → `console.warn`, l'ultimo salvato resta invariato.
3. **Schede** (`crossTab`): evento `storage` con la stessa chiave e `newValue !== null` → `decodeStored` → se `stored`, `Object.assign(state, serialize(normalize(data)))` e aggiornamento dell'ultimo salvato (nessuna riscrittura). Dati remoti malformati ignorati.

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/state/persisted.svelte.spec.ts`:

```ts
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { flushSync } from 'svelte';
import { createPersisted, holdWritesWhile, type PersistedOptions } from './persisted.svelte';

type Doc = { n: number; label: string; temp?: number };
const INITIAL: Doc = { n: 0, label: 'a' };

let counter = 0;
const freshKey = () => `test-persisted-${++counter}`;
const normalizeDoc = (data: unknown): Doc => {
	const d = (data ?? {}) as Partial<Doc>;
	return {
		n: typeof d.n === 'number' ? d.n : 0,
		label: typeof d.label === 'string' ? d.label : 'a'
	};
};
const make = (key: string, extra: Partial<PersistedOptions<Doc>> = {}) =>
	createPersisted<Doc>({ key, version: 1, initial: INITIAL, normalize: normalizeDoc, ...extra });
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const envelope = (data: unknown, version = 1) => JSON.stringify({ $version: version, data });
const writesTo = (spy: MockInstance, key: string) => spy.mock.calls.filter(([k]) => k === key);

afterEach(() => {
	vi.restoreAllMocks();
});

describe('createPersisted: loading', () => {
	it('starts from the initial value and writes nothing when storage is empty', () => {
		const key = freshKey();
		const state = make(key);
		flushSync();
		expect($state.snapshot(state)).toEqual(INITIAL);
		expect(localStorage.getItem(key)).toBeNull();
	});
	it('loads data saved at the current version', () => {
		const key = freshKey();
		localStorage.setItem(key, envelope({ n: 3, label: 'b' }));
		expect($state.snapshot(make(key))).toEqual({ n: 3, label: 'b' });
	});
	it('converts unversioned data after backing up the original', () => {
		const key = freshKey();
		const raw = JSON.stringify({ n: 5, label: 'old' });
		localStorage.setItem(key, raw);
		const state = make(key, { migrations: { 0: (d) => ({ ...(d as Doc), n: (d as Doc).n + 1 }) } });
		expect(state.n).toBe(6);
		expect(localStorage.getItem(`bettona-backup:${key}:v0`)).toBe(raw);
		expect(stored(key)).toEqual({ $version: 1, data: { n: 6, label: 'old' } });
	});
	it('backs up data written by a newer version before replacing it', () => {
		const key = freshKey();
		const raw = envelope({ n: 4, label: 'future' }, 3);
		localStorage.setItem(key, raw);
		expect(make(key).n).toBe(4);
		expect(localStorage.getItem(`bettona-backup:${key}:v3`)).toBe(raw);
		expect(stored(key).$version).toBe(1);
	});
	it('rewrites data repaired by normalize, keeping a backup', () => {
		const key = freshKey();
		const raw = envelope({ n: 'bad', label: 'x' });
		localStorage.setItem(key, raw);
		expect(make(key).n).toBe(0);
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBe(raw);
		expect(stored(key).data).toEqual({ n: 0, label: 'x' });
	});
	it('does not rewrite current data that only differs in key order', () => {
		const key = freshKey();
		localStorage.setItem(key, envelope({ label: 'x', n: 2 }));
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		make(key);
		expect(writesTo(setItem, key)).toHaveLength(0);
		expect(localStorage.getItem(`bettona-backup:${key}:v1`)).toBeNull();
	});
	it('starts from the initial value when the stored value is unreadable, keeping it as a backup', () => {
		const key = freshKey();
		localStorage.setItem(key, '{oops');
		expect($state.snapshot(make(key))).toEqual(INITIAL);
		expect(localStorage.getItem(`bettona-backup:${key}:unreadable`)).toBe('{oops');
		expect(stored(key)).toEqual({ $version: 1, data: INITIAL });
	});
	it('keeps working in memory when storage is unavailable', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('denied', 'SecurityError');
		});
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('full', 'QuotaExceededError');
		});
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const state = make(freshKey());
		expect(state.n).toBe(0);
		expect(() => flushSync(() => (state.n = 3))).not.toThrow();
		expect(state.n).toBe(3);
	});
});

describe('createPersisted: writing', () => {
	it('saves every change as a versioned envelope', () => {
		const key = freshKey();
		const state = make(key);
		flushSync(() => (state.n = 4));
		expect(stored(key)).toEqual({ $version: 1, data: { n: 4, label: 'a' } });
	});
	it('writes only what serialize returns', () => {
		const key = freshKey();
		const state = make(key, { serialize: ({ n, label }) => ({ n, label }) });
		flushSync(() => (state.temp = 9));
		expect(localStorage.getItem(key)).toBeNull();
		flushSync(() => (state.n = 2));
		expect(stored(key).data).toEqual({ n: 2, label: 'a' });
	});
	it('writes nothing while held and once when released', () => {
		const key = freshKey();
		const state = make(key);
		const gate = $state({ on: true });
		const release = holdWritesWhile(() => gate.on);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		try {
			for (let i = 1; i <= 5; i++) flushSync(() => (state.n = i));
			expect(writesTo(setItem, key)).toHaveLength(0);
			flushSync(() => (gate.on = false));
			expect(writesTo(setItem, key)).toHaveLength(1);
			expect(stored(key).data.n).toBe(5);
		} finally {
			release();
		}
	});
	it('writes held changes when the page is hidden or unloaded', () => {
		const key = freshKey();
		const state = make(key);
		const release = holdWritesWhile(() => true);
		try {
			flushSync(() => (state.n = 9));
			expect(localStorage.getItem(key)).toBeNull();
			window.dispatchEvent(new Event('pagehide'));
			expect(stored(key).data.n).toBe(9);
		} finally {
			release();
		}
	});
});

describe('createPersisted: other tabs', () => {
	it('applies an update from another tab without writing it back', () => {
		const key = freshKey();
		const state = make(key);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		window.dispatchEvent(
			new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'remote' }) })
		);
		flushSync();
		expect(state.n).toBe(7);
		expect(writesTo(setItem, key)).toHaveLength(0);
	});
	it('ignores other tabs when crossTab is false', () => {
		const key = freshKey();
		const state = make(key, { crossTab: false });
		window.dispatchEvent(
			new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'r' }) })
		);
		expect(state.n).toBe(0);
	});
	it('keeps a remote update received while held and saves it with local edits on release', () => {
		const key = freshKey();
		const state = make(key);
		const gate = $state({ on: true });
		const release = holdWritesWhile(() => gate.on);
		try {
			window.dispatchEvent(
				new StorageEvent('storage', { key, newValue: envelope({ n: 7, label: 'remote' }) })
			);
			flushSync(() => (state.label = 'local'));
			flushSync(() => (gate.on = false));
			expect(stored(key).data).toEqual({ n: 7, label: 'local' });
		} finally {
			release();
		}
	});
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/persisted.svelte.spec.ts`
Expected: FAIL — `Failed to resolve import "./persisted.svelte"`. (Se chromium manca: `bunx playwright install chromium` una volta, poi ripeti.)

- [ ] **Step 3: implementa** `src/lib/state/persisted.svelte.ts` secondo Interfaces e Comportamento.

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/persisted.svelte.spec.ts src/lib/state/persisted-codec.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/persisted.svelte.ts src/lib/state/persisted.svelte.spec.ts
git commit -m "feat(state): createPersisted store with backups, cross-tab sync and write holds"
```

---

### Task 3: Composizione sullo strumento (stessa chiave, stesso aspetto)

**Files:**

- Modify: `src/lib/state/composition-persistence.svelte.ts` (via import `untrack` e `rune-sync`; corpo di `createPersistedComposition`, righe 90-136)
- Modify: `src/lib/state/composition-persistence.svelte.spec.ts`
- Modify: `src/lib/state/composition.svelte.spec.ts` (mock)

**Interfaces:**

- Consumes: Task 2 `createPersisted`; Task 1 `isRecord`.
- Produces: `COMPOSITION_STORAGE_VERSION = 1`; `normalizeStoredComposition(data: unknown, fallback: Composition): Composition`; `createPersistedComposition(key: string, initial: Composition): Composition` (stessa firma) = `createPersisted({ key, version: COMPOSITION_STORAGE_VERSION, initial, normalize: (d) => normalizeStoredComposition(d, initial), serialize: stripTransients })`. Restano esportati `normalizeComposition`, `ensureRingIds`, `PersistedRing`, `PersistedComposition`, `composition`.

`normalizeStoredComposition(data, fallback)`: se `data` non è un oggetto o `data.rings` non è un array → copia di `fallback`. Altrimenti, **in quest'ordine**: `normalizeComposition` sul dato salvato (con `rings` filtrati a soli oggetti), **poi** unione sopra una copia di `fallback` per i campi mancanti. L'ordine conta: `normalizeComposition` ricava le `copies` globali dalle copie del primo anello solo se il dato non ha già `copies`; unendo prima il `fallback` (che ha `copies: 8`) un salvataggio vecchio con copie per-anello perderebbe il suo valore.

- [ ] **Step 1: aggiorna e aggiungi i test** in `composition-persistence.svelte.spec.ts`:
  - aggiungi `const storedData = (k: string) => JSON.parse(localStorage.getItem(k) ?? 'null')?.data;` e sostituisci ogni `JSON.parse(localStorage.getItem(key) ?? '{}')` con `storedData(key)`;
  - nuovi test nel `describe('createPersistedComposition')`:

```ts
it('converts a composition saved before versioning, keeping a backup of the original', () => {
	const saved = makeComposition();
	saved.baseRadius = 321;
	const raw = JSON.stringify(saved);
	localStorage.setItem(key, raw);
	const state = createPersistedComposition(key, makeComposition());
	expect(state.baseRadius).toBe(321);
	expect(state.rings[0].id).toBe('test-ring');
	expect(localStorage.getItem(`bettona-backup:${key}:v0`)).toBe(raw);
	expect(JSON.parse(localStorage.getItem(key) ?? 'null').$version).toBe(1);
});

it('keeps legacy per-ring copies when loading an old save', () => {
	const legacy = makeComposition() as unknown as Record<string, unknown>;
	delete legacy.copies;
	legacy.rings = [{ ...makeComposition().rings[0], copies: 12 }];
	localStorage.setItem(key, JSON.stringify(legacy));
	const state = createPersistedComposition(key, makeComposition());
	expect(state.copies).toBe(12);
});

it('saves the ids minted for legacy rings on first load', () => {
	const legacy = makeComposition() as unknown as { rings: Record<string, unknown>[] };
	delete legacy.rings[0].id;
	localStorage.setItem(key, JSON.stringify(legacy));
	const state = createPersistedComposition(key, makeComposition());
	expect(state.rings[0].id.length).toBeGreaterThan(0);
	expect(storedData(key).rings[0].id).toBe(state.rings[0].id);
});

it('fills fields missing from the saved data with the initial values', () => {
	const partial = makeComposition() as unknown as Record<string, unknown>;
	delete partial.aspectRatio;
	localStorage.setItem(key, JSON.stringify(partial));
	expect(createPersistedComposition(key, makeComposition()).aspectRatio).toBe('1:1');
});

it('falls back to the initial composition when saved data has no rings array', () => {
	localStorage.setItem(key, JSON.stringify({ $version: 1, data: { baseRadius: 5 } }));
	const state = createPersistedComposition(key, makeComposition());
	expect($state.snapshot(state)).toEqual(makeComposition());
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/composition-persistence.svelte.spec.ts`
Expected: FAIL — i test che leggono `storedData(key)` trovano il formato senza busta (`undefined`); i nuovi test sulla copia di sicurezza falliscono.

- [ ] **Step 3: implementa** `normalizeStoredComposition` e la nuova `createPersistedComposition` come da Interfaces; rimuovi gli import ora inutili (`untrack`, `localStorageSync`).

- [ ] **Step 4: aggiorna il mock** di `src/lib/state/composition.svelte.spec.ts`: la composizione non passa più da `localStorageSync`, quindi togli `localStorageSync` dal mock di `rune-sync/localstorage` (resta `lsSync`) e aggiungi:

```ts
vi.mock('./composition-persistence.svelte', async (importOriginal) => ({
	...(await importOriginal<typeof import('./composition-persistence.svelte')>()),
	composition: structuredClone(initialComposition)
}));
```

- [ ] **Step 5: verifica che passino**

Run: `bunx vitest --run src/lib/state/composition-persistence.svelte.spec.ts src/lib/state/composition.svelte.spec.ts src/lib/state/composition.copies-global.spec.ts`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add src/lib/state/composition-persistence.svelte.ts src/lib/state/composition-persistence.svelte.spec.ts src/lib/state/composition.svelte.spec.ts
git commit -m "refactor(state): persist composition through the versioned store"
```

---

### Task 4: Keyframe validati e salvati con lo strumento

**Files:**

- Modify: `src/lib/animation/keyframes.ts` (+ `normalizeTracks`)
- Test: `src/lib/animation/keyframes.spec.ts` (node)
- Modify: `src/lib/state/keyframes.svelte.ts` (righe 17-25 e 129-149)
- Modify: `src/lib/state/keyframes.svelte.spec.ts` (test di andata e ritorno, righe 77-84)

**Interfaces:**

- Consumes: Task 2 `createPersisted`; Task 1 `isRecord`.
- Produces: `normalizeTracks(value: unknown, makeId: () => string): Record<string, Track>` in `$lib/animation/keyframes`. Lo store usa `createPersisted<TracksState>({ key: 'bettona-keyframes', version: 1, initial: { tracks: {} }, normalize: (d) => ({ tracks: normalizeTracks(isRecord(d) ? d.tracks : undefined, newId) }) })`; API di `keyframes` invariata.

Regole di `normalizeTracks` (in ordine):

- `value` non oggetto semplice → `{}`.
- Per ogni `[paramId, raw]`: `raw` non oggetto → scartato. Traccia: `paramId` = la chiave; `enabled` = `raw.enabled === true`.
- `keyframes` non array → `[]`. Ogni elemento deve essere un oggetto con `time` e `value` numeri finiti, altrimenti scartato. `time` → `clamp01`; `interp` ∈ `linear | bezier | hold`, altrimenti `'linear'`; `handleOut`/`handleIn` = `{ dx, dy }` se entrambi finiti, altrimenti copia di `EASY_EASE_OUT`/`EASY_EASE_IN`; `id` tenuto se stringa non vuota e non già usata nella stessa traccia, altrimenti `makeId()`. Poi `sortKeyframes`.
- `inPoint`/`outPoint`: tenuti solo se numeri finiti, con `clamp01`; se entrambi presenti e `outPoint < inPoint` → `outPoint = inPoint` (stessa regola dei setter). Se assenti, la chiave non compare.

- [ ] **Step 1: scrivi i test che falliscono** — aggiungi a `src/lib/animation/keyframes.spec.ts`:

```ts
describe('normalizeTracks', () => {
	const ids = () => {
		let i = 0;
		return () => `gen-${++i}`;
	};
	const kf = (over: Partial<Keyframe> & Record<string, unknown>) => ({
		id: 'k',
		time: 0,
		value: 0,
		interp: 'linear',
		handleOut: { ...EASY_EASE_OUT },
		handleIn: { ...EASY_EASE_IN },
		...over
	});

	it('returns no tracks for non-object input', () => {
		expect(normalizeTracks(null, ids())).toEqual({});
		expect(normalizeTracks([], ids())).toEqual({});
	});
	it('keeps a valid track unchanged', () => {
		const track = {
			paramId: 'p',
			enabled: true,
			keyframes: [kf({ id: 'a', time: 0.2, value: 4, interp: 'bezier' })],
			inPoint: 0.1,
			outPoint: 0.9
		};
		expect(normalizeTracks({ p: track }, ids())).toEqual({ p: track });
	});
	it('drops entries that are not objects and uses the key as paramId', () => {
		expect(
			normalizeTracks({ a: 3, b: { paramId: 'zzz', enabled: true, keyframes: [] } }, ids())
		).toEqual({
			b: { paramId: 'b', enabled: true, keyframes: [] }
		});
	});
	it('treats a non-boolean enabled as false', () => {
		expect(normalizeTracks({ p: { enabled: 'yes', keyframes: [] } }, ids()).p.enabled).toBe(false);
	});
	it('drops keyframes without finite time and value, and repairs the rest', () => {
		const out = normalizeTracks(
			{
				p: {
					enabled: true,
					keyframes: [
						{ id: 'a', time: 2, value: 1, interp: 'cubic', handleOut: 'x' },
						{ id: 'b', time: '0.5', value: 1 },
						{ time: 0.2, value: 3 }
					]
				}
			},
			ids()
		);
		expect(out.p.keyframes).toEqual([
			kf({ id: 'gen-1', time: 0.2, value: 3 }),
			kf({ id: 'a', time: 1, value: 1 })
		]);
	});
	it('regenerates duplicate keyframe ids', () => {
		const out = normalizeTracks(
			{ p: { keyframes: [kf({ id: 'dup', time: 0 }), kf({ id: 'dup', time: 1 })] } },
			ids()
		);
		expect(out.p.keyframes.map((k) => k.id)).toEqual(['dup', 'gen-1']);
	});
	it('keeps in and out points in range and in order', () => {
		const out = normalizeTracks(
			{
				p: { keyframes: [], inPoint: 0.8, outPoint: 0.3 },
				q: { keyframes: [], inPoint: 'x', outPoint: 4 }
			},
			ids()
		);
		expect(out.p).toMatchObject({ inPoint: 0.8, outPoint: 0.8 });
		expect(out.q).not.toHaveProperty('inPoint');
		expect(out.q.outPoint).toBe(1);
	});
});
```

(Aggiungi `normalizeTracks`, `EASY_EASE_OUT`, `EASY_EASE_IN` e il tipo `Keyframe` agli import del file.)

In `src/lib/state/keyframes.svelte.spec.ts` sostituisci il test `persists keyframe edits to localStorage (round-trip)` e togli l'import di `rune-sync/localstorage`:

```ts
it('persists keyframe edits as a versioned envelope (round-trip)', () => {
	keyframes.addKeyframe(ROT, { time: 0.5, value: 77 });
	flushSync();
	const saved = JSON.parse(localStorage.getItem(PERSIST_KEY) ?? 'null');
	expect(saved.$version).toBe(1);
	expect(saved.data.tracks[ROT].keyframes.some((k: { value: number }) => k.value === 77)).toBe(
		true
	);
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/animation/keyframes.spec.ts src/lib/state/keyframes.svelte.spec.ts`
Expected: FAIL — `normalizeTracks` non esportata; il dato salvato non ha `$version`.

- [ ] **Step 3: implementa** `normalizeTracks` in `src/lib/animation/keyframes.ts` (con un controllo locale "oggetto semplice": `$lib/animation` resta indipendente da `$lib/state`) e passa lo store a `createPersisted` come da Interfaces; elimina il vecchio blocco `$effect.root` e l'import di `rune-sync`.

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/animation/keyframes.spec.ts src/lib/state/keyframes.svelte.spec.ts src/lib/state/animation.svelte.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/animation/keyframes.ts src/lib/animation/keyframes.spec.ts src/lib/state/keyframes.svelte.ts src/lib/state/keyframes.svelte.spec.ts
git commit -m "feat(keyframes): validate loaded tracks and persist through the versioned store"
```

---

### Task 5: Caleidoscopio salvato

**Files:**

- Modify: `src/lib/state/kaleidoscope.svelte.ts`
- Modify: `src/lib/state/kaleidoscope.svelte.spec.ts`

**Interfaces:**

- Consumes: Task 2 `createPersisted`; Task 1 `isRecord`.
- Produces: `DEFAULT_KALEIDOSCOPE: KaleidoscopeState` (valori di oggi: `enabled: false, sectors: 8, repeat: 3, offsetDistance: 0, scale: 1, tileSize: 0.6, tileRotation: 0, carpetRotation: 0, globalRotation: 0, circularMask: true, liveTile: false, drawBackground: true`); `normalizeKaleidoscope(data: unknown): KaleidoscopeState`; `kaleidoscope = createPersisted({ key: 'bettona-kaleidoscope', version: 1, initial: DEFAULT_KALEIDOSCOPE, normalize: normalizeKaleidoscope })`. Setter invariati per firma e comportamento.

Regole di `normalizeKaleidoscope` (input non oggetto → copia di `DEFAULT_KALEIDOSCOPE`): `sectors` numero → `clampSectors`, altrimenti default; `repeat` numero → `clampRepeat`, altrimenti default; `offsetDistance`, `tileRotation`, `carpetRotation`, `globalRotation` finiti, altrimenti default; `scale`, `tileSize` finiti e > 0, altrimenti default; `enabled`, `circularMask`, `liveTile` booleani, altrimenti default; `drawBackground` sempre `true`. Setter e `normalizeKaleidoscope` usano gli stessi helper di sanificazione (nessuna logica doppia).

- [ ] **Step 1: scrivi i test che falliscono** — aggiungi a `kaleidoscope.svelte.spec.ts` (import di `flushSync`, `DEFAULT_KALEIDOSCOPE`, `normalizeKaleidoscope`):

```ts
describe('kaleidoscope persistence', () => {
	it('repairs invalid saved values and keeps valid ones', () => {
		expect(
			normalizeKaleidoscope({
				enabled: true,
				sectors: 7,
				repeat: 99,
				offsetDistance: 'far',
				scale: -2,
				tileSize: 0.3,
				tileRotation: 45,
				circularMask: 'no',
				liveTile: true,
				drawBackground: false
			})
		).toEqual({
			...DEFAULT_KALEIDOSCOPE,
			enabled: true,
			sectors: 6,
			repeat: 10,
			tileSize: 0.3,
			tileRotation: 45,
			liveTile: true
		});
	});
	it('returns the defaults for non-object data', () => {
		expect(normalizeKaleidoscope(null)).toEqual(DEFAULT_KALEIDOSCOPE);
	});
	it('saves changes under bettona-kaleidoscope', () => {
		setSectors(10);
		flushSync();
		const saved = JSON.parse(localStorage.getItem('bettona-kaleidoscope') ?? 'null');
		expect(saved.$version).toBe(1);
		expect(saved.data.sectors).toBe(10);
	});
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/kaleidoscope.svelte.spec.ts`
Expected: FAIL — `normalizeKaleidoscope` e `DEFAULT_KALEIDOSCOPE` non esportati.

- [ ] **Step 3: implementa** come da Interfaces.

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/kaleidoscope.svelte.spec.ts src/lib/state/kaleidoscope-params.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/kaleidoscope.svelte.ts src/lib/state/kaleidoscope.svelte.spec.ts
git commit -m "feat(kaleidoscope): persist kaleidoscope settings"
```

---

### Task 6: Impostazioni di animazione salvate, nessuna scrittura durante il Play

**Files:**

- Create: `src/lib/state/animation-persistence.ts`
- Test: `src/lib/state/animation-persistence.spec.ts` (node)
- Modify: `src/lib/state/animation.svelte.ts` (valori iniziali righe 81-115; `setAnimationDurationSec`/`setAnimationFps` righe 438-447)
- Test: `src/lib/state/animation.persistence.svelte.spec.ts` (browser, nuovo)

**Interfaces:**

- Consumes: Task 2 `createPersisted`, `holdWritesWhile`; Task 1 `isRecord`; Task 4 store `keyframes` e Task 5 store `kaleidoscope` (nel test d'integrazione).
- Produces, in `animation-persistence.ts` (solo `import type` da `./animation.svelte`, nessun ciclo a runtime):
  - `ALLOWED_FPS = [25, 30, 50, 60] as const`
  - `DEFAULT_ANIMATION_STATE: AnimationState` — i valori iniziali di oggi (righe 81-115 di `animation.svelte.ts`).
  - `type PersistedAnimationState = Pick<AnimationState, 'layers' | 'audioBars' | 'audioZones' | 'audioSource' | 'dataSeries' | 'durationSec' | 'fps' | 'loop' | 'alternate'>`
  - `sanitizeDurationSec(value: number): number` — finito → `Math.max(0.1, value)`, altrimenti `3`.
  - `sanitizeFps(value: number): number` — in `ALLOWED_FPS`, altrimenti `30`.
  - `serializeAnimationState(state: AnimationState): PersistedAnimationState`
  - `normalizeAnimationState(data: unknown): AnimationState`
- In `animation.svelte.ts`: `animationState = createPersisted<AnimationState>({ key: 'bettona-animation', version: 1, initial: DEFAULT_ANIMATION_STATE, normalize: normalizeAnimationState, serialize: serializeAnimationState, crossTab: false })`, subito dopo `holdWritesWhile(() => animationState.isPlaying)`; i due setter usano `sanitizeDurationSec`/`sanitizeFps`. `AnimationState` resta esportato da qui. Ruling: `crossTab: false` perché riproduzione e sorgente audio sono per scheda; un aggiornamento remoto cambierebbe la sorgente senza passare da `setAudioSource`.

Regole di `normalizeAnimationState` (input non oggetto → copia di `DEFAULT_ANIMATION_STATE`): `layers` = 4 booleani (altrimenti default); `audioBars`: ogni chiave del default, numero finito o default; `audioZones.defaultIntensity.{bass, mid, treble}` finiti o `0.5`; `audioSource` `'demo'`/`'off'` tenuti, `'mic'`/`'file'` → `'demo'`, altro → `'demo'`; `dataSeries`: `seriesByRingIndex` oggetto con soli array di numeri finiti (altrimenti `{}`), `speed` finito (altrimenti `1`), `loop` booleano (altrimenti `false`); `durationSec` → `sanitizeDurationSec` se numero, altrimenti `3`; `fps` → `sanitizeFps` se numero, altrimenti `30`; `loop`, `alternate` booleani (altrimenti `false`); transitori sempre `isPlaying: false, isPaused: false, progress: 0, elapsedMs: 0`.

- [ ] **Step 1: scrivi i test che falliscono** in `src/lib/state/animation-persistence.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
	DEFAULT_ANIMATION_STATE as D,
	normalizeAnimationState,
	serializeAnimationState
} from './animation-persistence';

describe('animation persistence', () => {
	it('round-trips the saved fields', () => {
		const s = {
			...structuredClone(D),
			layers: { ...D.layers, audioBars: true },
			audioBars: { ...D.audioBars, waveCrests: 5 },
			durationSec: 8,
			fps: 25,
			loop: true,
			alternate: true
		};
		expect(normalizeAnimationState(serializeAnimationState(s))).toEqual(s);
	});
	it('never saves playback state', () => {
		const saved = serializeAnimationState({
			...structuredClone(D),
			isPlaying: true,
			isPaused: true,
			progress: 0.5,
			elapsedMs: 900
		});
		for (const k of ['isPlaying', 'isPaused', 'progress', 'elapsedMs'])
			expect(saved).not.toHaveProperty(k);
	});
	it('restores microphone and file sources as demo', () => {
		expect(normalizeAnimationState({ audioSource: 'mic' }).audioSource).toBe('demo');
		expect(normalizeAnimationState({ audioSource: 'file' }).audioSource).toBe('demo');
		expect(normalizeAnimationState({ audioSource: 'off' }).audioSource).toBe('off');
	});
	it('resets playback state even when it was stored', () => {
		const s = normalizeAnimationState({
			isPlaying: true,
			isPaused: true,
			progress: 0.7,
			elapsedMs: 5
		});
		expect([s.isPlaying, s.isPaused, s.progress, s.elapsedMs]).toEqual([false, false, 0, 0]);
	});
	it('repairs invalid timeline values', () => {
		expect(normalizeAnimationState({ durationSec: 0.01, fps: 24, loop: 'yes' })).toMatchObject({
			durationSec: 0.1,
			fps: 30,
			loop: false
		});
		expect(normalizeAnimationState({ durationSec: 'x' }).durationSec).toBe(3);
	});
	it('fills missing audio fields with defaults', () => {
		const s = normalizeAnimationState({
			audioBars: { waveCrests: 4 },
			audioZones: { defaultIntensity: { bass: 0.9 } }
		});
		expect(s.audioBars).toEqual({ ...D.audioBars, waveCrests: 4 });
		expect(s.audioZones.defaultIntensity).toEqual({ bass: 0.9, mid: 0.5, treble: 0.5 });
	});
	it('returns the defaults for non-object data', () => {
		expect(normalizeAnimationState('x')).toEqual(D);
	});
});
```

E in `src/lib/state/animation.persistence.svelte.spec.ts` (browser: moduli reali, rAF reale):

```ts
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { flushSync } from 'svelte';
import {
	animationState,
	setAnimationDurationSec,
	setLayerEnabled,
	stopAnimation,
	togglePlay
} from './animation.svelte';
import { KALEIDO_GLOBAL_ROTATION as ROT, keyframes } from './keyframes.svelte';

const keysWritten = (spy: MockInstance) => spy.mock.calls.map(([key]) => key as string);

afterEach(() => {
	stopAnimation();
	keyframes.deleteTrack(ROT);
	flushSync();
	vi.restoreAllMocks();
});

describe('animation settings persistence', () => {
	it('saves timeline settings without playback state', () => {
		setAnimationDurationSec(8);
		flushSync();
		const saved = JSON.parse(localStorage.getItem('bettona-animation') ?? 'null');
		expect(saved.$version).toBe(1);
		expect(saved.data.durationSec).toBe(8);
		expect(saved.data).not.toHaveProperty('isPlaying');
	});

	it('writes nothing while playing and saves once on pause', async () => {
		setLayerEnabled('kaleidoscope', true);
		keyframes.ensureTrack(ROT);
		keyframes.addKeyframe(ROT, { time: 0, value: 0 });
		keyframes.addKeyframe(ROT, { time: 1, value: 360 });
		keyframes.setTrackEnabled(ROT, true);
		setAnimationDurationSec(2);
		flushSync();
		const setItem = vi.spyOn(Storage.prototype, 'setItem');

		togglePlay();
		flushSync();
		await new Promise((resolve) => setTimeout(resolve, 300)); // ~18 frames: rotation moves every frame
		flushSync();
		expect(animationState.isPlaying).toBe(true);
		expect(keysWritten(setItem)).toEqual([]);

		togglePlay(); // pause
		flushSync();
		expect(keysWritten(setItem).filter((k) => k === 'bettona-kaleidoscope')).toHaveLength(1);
	});
});
```

- [ ] **Step 2: verifica che falliscano**

Run: `bunx vitest --run src/lib/state/animation-persistence.spec.ts src/lib/state/animation.persistence.svelte.spec.ts`
Expected: FAIL — `./animation-persistence` inesistente; `bettona-animation` mai scritto; durante il Play il caleidoscopio (salvato dal Task 5) scrive a ogni fotogramma.

- [ ] **Step 3: implementa** `animation-persistence.ts` e i cambi in `animation.svelte.ts` come da Interfaces (le costanti `defaultAudioBarsConfig`, `defaultAudioZonesConfig`, `defaultDataSeriesConfig`, `ALLOWED_FPS` si spostano nel nuovo modulo).

- [ ] **Step 4: verifica che passino**

Run: `bunx vitest --run src/lib/state/animation-persistence.spec.ts src/lib/state/animation.persistence.svelte.spec.ts src/lib/state/animation.svelte.spec.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/lib/state/animation-persistence.ts src/lib/state/animation-persistence.spec.ts src/lib/state/animation.svelte.ts src/lib/state/animation.persistence.svelte.spec.ts
git commit -m "feat(animation): persist animation settings and hold writes during playback"
```

---

### Task 7: Verifica end-to-end (ricarica e Play)

**Files:**

- Modify: `src/lib/components/LayoutModeSwitch.svelte` (`data-testid="layout-poster"` e `"layout-kaleidoscope"` sui due bottoni)
- Modify: `src/lib/components/TimelinePanel.svelte` (`data-testid="timeline-play"` sul bottone Play/Pausa, `"timeline-duration"` sul campo durata, `"timeline-fps"` sul select fps)
- Create: `src/routes/(app)/persistence.e2e.ts`

**Interfaces:**

- Consumes: Tasks 3–6 (chiavi `composition`, `bettona-keyframes`, `bettona-kaleidoscope`, `bettona-animation`; copia `bettona-backup:bettona-keyframes:v0`).

- [ ] **Step 1: aggiungi i `data-testid`** e passa entrambi i `.svelte` da `mcp__svelte__svelte-autofixer` finché puliti.

- [ ] **Step 2: scrivi l'e2e** `src/routes/(app)/persistence.e2e.ts`:

```ts
import { expect, test } from '@playwright/test';

const SAVED_KEYS = [
	'composition',
	'bettona-keyframes',
	'bettona-kaleidoscope',
	'bettona-animation'
];
type Spy = { __writes: string[] };

test('the project comes back identical after a reload', async ({ page }) => {
	await page.goto('/composition');
	await page.evaluate(() => localStorage.clear());
	await page.reload();

	await page.getByTestId('layout-kaleidoscope').click();
	await page.getByTestId('nav-animate').click();
	await page.getByTestId('timeline-duration').fill('8');
	await page.getByTestId('timeline-fps').selectOption('25');
	await page.getByTestId('layer-toggle-audioBars').check();

	await page.reload();

	await expect(page.getByTestId('layer-toggle-audioBars')).toBeChecked();
	await expect(page.getByTestId('timeline-fps')).toHaveValue('25');
	// The duration field is hidden while an audio layer runs.
	await page.getByTestId('layer-toggle-audioBars').uncheck();
	await expect(page.getByTestId('timeline-duration')).toHaveValue('8');
	await page.getByTestId('nav-composition').click();
	await expect(page.getByTestId('layout-kaleidoscope')).toHaveAttribute('aria-pressed', 'true');
});

test('playing writes nothing until pause, and an old save keeps its backup', async ({ page }) => {
	const handle = (dx: number) => ({ dx, dy: 0 });
	const legacyKeyframes = JSON.stringify({
		tracks: {
			'kaleidoscope.globalRotation': {
				paramId: 'kaleidoscope.globalRotation',
				enabled: true,
				keyframes: [
					{
						id: 'k0',
						time: 0,
						value: 0,
						interp: 'linear',
						handleOut: handle(0.33),
						handleIn: handle(-0.33)
					},
					{
						id: 'k1',
						time: 1,
						value: 360,
						interp: 'linear',
						handleOut: handle(0.33),
						handleIn: handle(-0.33)
					}
				]
			}
		}
	});
	await page.addInitScript(() => {
		const original = Storage.prototype.setItem;
		(window as unknown as Spy).__writes = [];
		Storage.prototype.setItem = function (key: string, value: string) {
			(window as unknown as Spy).__writes.push(key);
			return original.call(this, key, value);
		};
	});
	await page.goto('/animate');
	await page.evaluate((raw) => {
		localStorage.clear();
		localStorage.setItem('bettona-keyframes', raw);
	}, legacyKeyframes);
	await page.reload();

	expect(
		await page.evaluate(() => localStorage.getItem('bettona-backup:bettona-keyframes:v0'))
	).toBe(legacyKeyframes);

	await page.evaluate(() => ((window as unknown as Spy).__writes = []));
	await page.getByTestId('timeline-play').click();
	await page.waitForTimeout(1500);
	const duringPlay = await page.evaluate(
		(keys) => (window as unknown as Spy).__writes.filter((k) => keys.includes(k)),
		SAVED_KEYS
	);
	expect(duringPlay).toEqual([]);

	await page.getByTestId('timeline-play').click(); // pause
	await expect
		.poll(() =>
			page.evaluate(
				() => (window as unknown as Spy).__writes.filter((k) => k === 'bettona-kaleidoscope').length
			)
		)
		.toBe(1);
});
```

- [ ] **Step 3: esegui**

Run: `bunx playwright test persistence`
Expected: PASS (2 test).

- [ ] **Step 4: prova che l'e2e protegge la sospensione** — commenta temporaneamente la riga `holdWritesWhile(() => animationState.isPlaying)` in `animation.svelte.ts`, riesegui `bunx playwright test persistence`.
      Expected: FAIL su "playing writes nothing until pause" (`bettona-kaleidoscope` scritto durante il Play). Ripristina la riga, riesegui → PASS. Non committare la versione commentata.

- [ ] **Step 5: commit**

```bash
git add src/lib/components/LayoutModeSwitch.svelte src/lib/components/TimelinePanel.svelte "src/routes/(app)/persistence.e2e.ts"
git commit -m "test(e2e): reload restores the project and playback holds storage writes"
```

---

## Chiusura della PR (dopo i task)

- Gate completo: `bun run check`, `bunx vitest --run`, `bun run test:e2e`; `bunx eslint` + `bunx prettier --check` sui file toccati.
- Verifica nel browser (skill `run`): caleidoscopio + Onda + durata 8 s → ricarica → uguale; Play 10 s con una traccia sul caleidoscopio → nessuna scrittura finché suona (DevTools → Application → Local Storage non cambia), una sola alla pausa.
- Revisione finale indipendente sull'intero branch, poi push e link della PR.
