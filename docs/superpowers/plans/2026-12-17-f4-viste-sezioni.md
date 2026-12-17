# F4 · Ogni sezione la sua vista — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anelli mostra il marchio fermo, Composizione l'impaginato fermo senza audio, solo Animazione si muove; uscire da Animazione mette in pausa; PNG e SVG escono come la vista di Composizione.

**Architecture:** Il presenter riceve una vista (`mark` / `layout` / `animation`) da `PreviewCanvas`, che la riceve dal layout in base all'URL. Le viste ferme saltano i transitori audio (`wave`, `zoneDrive`) al momento del disegno, senza toccare lo stato. Gli export statici disegnano sempre la vista `layout` fuori schermo.

**Tech Stack:** SvelteKit (`ssr = false`), Svelte 5 runes, TypeScript, paper.js, paraglide, vitest (node + browser chromium), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§5 regola 2, §6 "Sfondo ed Esporta") e roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (voce **F4**). Metodo: nativo.

## Global Constraints

- Gate: `bun run check` 0 errori · `bunx vitest --run` · `bun run test:e2e` (mai insieme a vitest). Nessun errore eslint/prettier nuovo nei file toccati. Ogni `.svelte` toccato passa da `svelte-autofixer`.
- Testi in `messages/it.json` + `messages/en.json`, stesse chiavi.
- Nessun dato salvato cambia. Le viste non scrivono nello stato: tornando in Animazione l'immagine in pausa è quella lasciata.
- Viste ferme = fotogramma corrente: il morph resta alla miscela attuale, anche con un effetto audio acceso.
- La tela (proporzione e sfondo) vale in tutte le viste: "senza layout" riguarda il caleidoscopio.
- Fuori scope: doppio Play e microfono (A1), misure di export (C2), video alla misura della tela (A5).

## Review Focus

1. **File audio in riproduzione quando si esce** → si ferma anche il suono. → Task 3.
2. **Video in registrazione** → non si può uscire da Animazione e rovinarlo: avviso, poi al termine si esce. → Task 3.
3. **Caleidoscopio acceso, Composizione → Anelli → Composizione, schermo Retina** → il canvas torna nitido e nessuna delle due viste resta appesa. → Task 2 + Task 4.
4. **Cambio lingua durante Play** → la riproduzione non si ferma (la pagina si rimonta, ma non si esce). → Task 4.
5. **Onda rimasta in pausa a metà** → PNG e SVG non la contengono. → Task 2.

---

### Task 1: Disegno senza onda

**Files:** Modify `src/lib/geometry/compose-ring.ts`, `src/lib/geometry/render-pipeline.ts`. Test: `compose-ring.spec.ts`, `render-pipeline.svelte.spec.ts`.

**Interfaces — Produces:** `composeRingTemplate(ring, opts?: { ignoreMorph?: boolean; ignoreWave?: boolean })`; `RenderInput.ignoreWave?: boolean`.

- [ ] **Step 1: Test che fallisce** — in `compose-ring.spec.ts`: `'ignoreWave skips the wave and keeps the morph'`: anello con `secondaryTemplatePath: B, morphT: 0.5, wave` attiva, `{ ignoreWave: true }` → `path` uguale a `interpolatePath(A, B, 0.5)`.
- [ ] **Step 2:** `bunx vitest --run src/lib/geometry/compose-ring.spec.ts` → Expected: FAIL.
- [ ] **Step 3:** implementare l'opzione e passarla da `renderOnce`.
- [ ] **Step 4:** stesso comando → Expected: PASS.
- [ ] **Step 5: Commit** `feat(render): a render can leave the audio wave out`.

### Task 2: Viste del presenter ed export statico

**Files:** Modify `src/lib/components/preview-presenter.svelte.ts`, `PreviewCanvas.svelte`, `ExportSection.svelte`, `src/routes/(app)/+layout.svelte`, `messages/*.json`. Test: `preview-presenter.export.svelte.spec.ts`, nuovo `preview-presenter.views.svelte.spec.ts`, `PreviewCanvas.svelte.spec.ts`.

**Interfaces — Produces:** `type PreviewView = 'mark' | 'layout' | 'animation'`; `attach(canvas, getView?: () => PreviewView)` (default `'layout'`); `PreviewCanvas` prop `view: PreviewView` (default `'layout'`) al posto di `animate`.

Regole del disegno per vista:

| Vista       | Caleidoscopio | Morph                         | Onda e zone | Scala                                |
| ----------- | ------------- | ----------------------------- | ----------- | ------------------------------------ |
| `mark`      | mai           | corrente                      | no          | piena                                |
| `layout`    | se acceso     | corrente                      | no          | piena                                |
| `animation` | se acceso     | sospeso con audio (come oggi) | sì          | `REST_FRACTION` con Zone (come oggi) |

- [ ] **Step 1: Test che falliscono** in `preview-presenter.views.svelte.spec.ts` (mock della pipeline come in `PreviewCanvas.svelte.spec.ts`, si legge l'ultimo `RenderInput`):
  - `'still views leave audio out and keep the morph'`: Zone e Onda accese, vista `layout` e `mark` → `ignoreWave: true`, `ignoreZoneDrive: true`, `ignoreMorph` falso, `restFit` assente.
  - `'the animation view keeps today's audio rendering'`: Zone accese → `ignoreMorph: true`, `restFit: { fraction: 0.45 }`, `ignoreWave`/`ignoreZoneDrive` falsi.
  - `'the mark view never paints the kaleidoscope'`: caleidoscopio acceso; da `layout` a `mark` → il canvas visibile contiene il disegno piatto e resta uguale dopo 3 fotogrammi; tornando a `layout` cambia di nuovo.
- [ ] **Step 2: Test che falliscono** in `preview-presenter.export.svelte.spec.ts`:
  - `'PNG is identical with an audio effect on'`: PNG con Zone accese e `zoneDrive` non nullo, e con Onda accesa e `wave` non nulla === PNG a riposo.
  - `'SVG is identical with an audio effect on'`: idem, anche montando la vista `animation`.
- [ ] **Step 3:** `bunx vitest --run src/lib/components/preview-presenter` → Expected: FAIL i nuovi, PASS gli altri.
- [ ] **Step 4:** implementare. `poseFor(view)` restituisce le opzioni di disegno, unica fonte per canvas, tessera ed export. `exportSvg` piatto disegna in uno scope fuori schermo, come `exportPng`; nessun anello disegnato → nessun download. Tornando al piatto dopo il caleidoscopio, se il buffer del canvas non è `viewSize × pixelRatio`, paper va riportato alla misura (altrimenti su Retina resta sfocato).
- [ ] **Step 5:** layout: `/animate` → `animation`, `/composition` → `layout`, altrimenti `mark`. In fondo a Esporta la riga `composition_export_hint`: it "Esce la vista di Composizione: fotogramma corrente, senza effetti audio." · en "Exports the Composition view: current frame, without audio effects."
- [ ] **Step 6:** `bunx vitest --run src/lib/components src/lib/messages-parity.spec.ts 'src/routes/(app)'` → Expected: PASS.
- [ ] **Step 7: Commit** `feat(ui): every section has its own view and static exports follow Composition`.

### Task 3: Uscire da Animazione

**Files:** Modify `src/lib/state/animation.svelte.ts`, `src/routes/(app)/animate/+page.svelte`, `messages/*.json`. Test: `animation.svelte.spec.ts`.

**Interfaces — Produces:** `leaveAnimation(): void` = `pauseAnimation()` + `audioSource.pause()` (il suono si ferma anche se la timeline era già ferma).

- [ ] **Step 1: Test che fallisce** `'leaveAnimation pauses the timeline where it is and silences the file'`: Play, poi `leaveAnimation()` → `isPlaying` falso, `isPaused` vero, `progress` invariato, `audioSource.pause` chiamata; da fermo non segna `isPaused`.
- [ ] **Step 2:** `bunx vitest --run src/lib/state/animation.svelte.spec.ts` → Expected: FAIL.
- [ ] **Step 3:** implementare; nella pagina `onNavigate` → `leaveAnimation()` quando la destinazione non è `/animate`; `beforeNavigate` → con `exportStatus.rendering` e destinazione diversa, `cancel()` e avviso `animate_leave_while_rendering`: it "Sto registrando il video: resta qui fino alla fine." · en "Recording the video: stay here until it ends." Chiusura della scheda (`willUnload`) invariata.
- [ ] **Step 4:** stesso comando → Expected: PASS.
- [ ] **Step 5: Commit** `feat(animation): leaving Animate pauses playback and sound`.

### Task 4: Prova end-to-end

**Files:** Create `src/routes/(app)/views.e2e.ts`.

- [ ] **Step 1:** scrivere i test, con `deviceScaleFactor: 2`:
  - `'leaving Animate pauses'`: Play → Composizione → Animazione: il pulsante non è premuto e il tempo non è avanzato; lo stesso passando da Tracciati.
  - `'switching language keeps playing'`.
  - `'Rings shows the plain mark while the kaleidoscope is on'`: in Anelli il canvas è uguale a quello senza caleidoscopio, buffer 1200 px.
  - `'a recording cannot be interrupted by changing section'`: durata 2 s, Esporta video, clic su Composizione → avviso e URL `/animate`; a fine registrazione il clic funziona.
- [ ] **Step 2:** `bun run test:e2e` → Expected: PASS tutti.
- [ ] **Step 3: Commit** `test(e2e): section views, pause on leave, recording guard`.
