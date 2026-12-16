# Redesign UX logo-bettona — Spec (Fasi 0–2)

**Data:** 2026-12-16 · **Base:** `main` = `origin/main` = `3998bfd`
**Stato:** approvata dall'utente — Fase 0 confermata; decisioni **1A 2A 3A 4A**; wireframe approvati ("prosegui").
**Roadmap PR (Fase 3):** `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (approvata il 16/12).

---

## 1. Contesto e profilo utente

- logo-bettona genera varianti del marchio Bettona: anelli concentrici costruiti da curve. Quattro sezioni: **Tracciati** (curve), **Anelli** (marchio), **Composizione** (impaginato statico + export), **Animazione** (movimento + video).
- **Utente principale: designer esperto.** Vuole controllo pieno ma organizzato: niente semplificazioni che tolgono potere; via gli attriti accidentali; ogni effetto prevedibile e reversibile. La versione "lite" per non esperti è **accantonata** (decisione utente 16/12, riconfermata). Il brief scritto dell'utente dice "priorità al non-tecnico": **superato**, non riaprire.
- Principi HCD / ISO 9241-210: modello mentale chiaro, carico cognitivo ridotto, feedback immediato, reversibilità, prevenzione errori. "Uso autonomo" per un esperto = nomi coerenti, stato visibile, nessuna regola nascosta (non tutorial).
- Desktop/laptop, sessioni lunghe. Output tutti attivi: esplorazione, web/social, stampa (formati standard, SVG, alta risoluzione), visual audio-reattivi → la UI deve separarli.

## 2. Stato di partenza (audit Fase 0, verificato nel codice)

Git: nessun branch oltre `main`; nessuna modifica locale; **stash@{0}** del 17/06 (GitHub Desktop, branch `feat/animation` non più esistente, base `0c1336f`): bozza pannello "Composition" con Bloom/Pattern/Tiling, **non compilabile** (chiama `setPatternEnabled`/`setTilingEnabled` inesistenti). Solo spunto per il Pattern. Redesign già in main: PR #11–#18.

Cronologia marchio di partenza (`src/lib/state/default.ts`): 4 anelli con forme morph (#2, #7 — `git show bf55239:src/lib/state/default.ts`) → vuoto (#8, 29/06) → 1 anello arco (#16, 7/07).

| Voce                                       | Stato                     | Come si comporta oggi                                                                                                                                                                                                                            | Evidenza                                                                                                                             |
| ------------------------------------------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **#1 Tracciati**                           |                           |                                                                                                                                                                                                                                                  |                                                                                                                                      |
| Libreria (base redesign)                   | Fatto                     | Apertura su Tracciati; "Curve di base" (10, sola lettura) + "Curve personalizzate" (crea, rinomina, duplica, elimina con conferma, editor punti in sidebar con griglia/aggancio/45°); anteprima grande al centro. Curve di base non duplicabili. | `routes/+page.ts`, `paths/+page.svelte:74-171`, `CustomCurveItem.svelte`, `path-library.ts`                                          |
| Stato iniziale vuoto                       | Implementato diversamente | 1 anello già pronto (arco non presente tra le curve di base, irrecuperabile se sostituito); "Curva 1" preselezionata; nessuna guida.                                                                                                             | `default.ts:13-27`, `paths/+page.svelte:39-41`, spec `2026-07-07-curve-to-ring-flow`                                                 |
| 1ª curva → anello automatico               | Implementato diversamente | Sempre pannello "Applica curva"; preselezionato "sostituisci Anello 1".                                                                                                                                                                          | `ApplyToRingSheet.svelte:25-32`                                                                                                      |
| Sostituisci o nuovo anello                 | Fatto                     | Radio "Anello N" + "Nuovo anello"; anteprime tutte uguali; nomi ignorati; nessun feedback dopo Applica; forma morph incompatibile sovrascritta in silenzio.                                                                                      | `ApplyToRingSheet.svelte:64-106`, `composition.ts:160-171, 275-290`                                                                  |
| Anteprima live curva→anello                | Fatto                     | Anello isolato nero, altezza fissa 0,12, copie globali; si aggiorna trascinando i punti; non mostra il marchio intero.                                                                                                                           | `RingPreview.svelte:29-49`                                                                                                           |
| **#2 Anelli** (scheda "Editor")            |                           |                                                                                                                                                                                                                                                  |                                                                                                                                      |
| Raggio base                                | Fatto                     | Campo numerico; il marchio è sempre riadattato alla tela → cambia proporzioni, non grandezza.                                                                                                                                                    | `SettingsSection.svelte:17-24`, `ring-radii.ts`, `render-pipeline.ts:125-139`                                                        |
| Incremento                                 | Fatto                     | Globale + "Override incremento" dal 2° anello.                                                                                                                                                                                                   | `RingEditor.svelte:308-343`                                                                                                          |
| Copie (default 8)                          | Fatto                     | Globale 8 + "Override copie"; anteprime usano sempre il globale.                                                                                                                                                                                 | `default.ts:16`, `ring-copies.ts`, `ApplyToRingSheet:79`, `RingMorphConfigItem:78`, `RingWaveConfigItem:75`, `RingZoneConfigItem:76` |
| Altezza                                    | Fatto                     | Cursore 0–1 solo per anello.                                                                                                                                                                                                                     | `RingEditor.svelte:244-257`, `bend.ts:63`                                                                                            |
| Ordine                                     | Fatto                     | Drag della scheda; in Tavolozza il riordino ricolora a caso.                                                                                                                                                                                     | `editor/+page.svelte:9-30`, `composition.ts:315-321`                                                                                 |
| Colori                                     | Fatto                     | Monocromatico (alternanza dall'esterno: aggiungere inverte gli altri), Tavolozza (random su ogni cambio struttura), Manuale.                                                                                                                     | `composition.ts:73-107`, `color/apply.ts:11-34`                                                                                      |
| Rinominare                                 | Parziale                  | Nome solo in Editor; altrove "Anello N".                                                                                                                                                                                                         | `ApplyToRingSheet:76`, `RingConfigShell:33`                                                                                          |
| Duplicare                                  | Fatto                     | Copia subito dopo; non copia le animazioni.                                                                                                                                                                                                      | `composition.ts:184-201`                                                                                                             |
| Eliminare                                  | Fatto                     | Immediato, senza conferma né annulla.                                                                                                                                                                                                            | `RingEditor.svelte:158-166`                                                                                                          |
| Globali vs locali / base vs avanzati       | Parziale                  | Distinzione presente, nessun livello base/avanzato; etichette tecniche.                                                                                                                                                                          | `RingEditor.svelte:169-344`                                                                                                          |
| Confine #1/#2                              | Implementato diversamente | Creazione solo da Tracciati; forma modificabile in 3 posti; l'anello tiene una copia scollegata.                                                                                                                                                 | `RingEditor.svelte:182-242`, `RingMorphConfigItem.svelte`                                                                            |
| **#3 Composizione**                        |                           |                                                                                                                                                                                                                                                  |                                                                                                                                      |
| Caleidoscopio                              | Fatto                     | 8 cursori + maschera; audio in Animazione; SVG vettoriale. Non salvato; resta attivo anche nel canvas di Editor.                                                                                                                                 | `kaleidoscope.svelte.ts:11`, `preview-presenter.svelte.ts`                                                                           |
| Poster a pattern                           | Mancante                  | "Poster" = marchio singolo ("nessun controllo").                                                                                                                                                                                                 | `LayoutModeSwitch.svelte:10-29`                                                                                                      |
| Proporzioni / formati stampa / risoluzione | Fatto                     | 7 rapporti; A5–A3, Letter + orientamento; 1x/2x/4x o 150/300/600 DPI (solo PNG).                                                                                                                                                                 | `CanvasSection.svelte`, `ExportSection.svelte`, `print-format.ts`                                                                    |
| Export PNG / SVG                           | Fatto                     | SVG in px (lato lungo 600), nessun mm.                                                                                                                                                                                                           | `preview-presenter.svelte.ts:108-225`                                                                                                |
| Sfondo includi/escludi                     | Fatto                     | Casella locale, non salvata.                                                                                                                                                                                                                     | `ExportSection.svelte:17,48-55`                                                                                                      |
| Sfondo colore                              | Implementato diversamente | = sfondo palette monocromatica attiva; disattivato in Tavolozza/Manuale; in Tavolozza legge la palette mono con lo stesso indice.                                                                                                                | `composition.ts:55-61,353-356`                                                                                                       |
| **#4 Animazione**                          |                           |                                                                                                                                                                                                                                                  |                                                                                                                                      |
| Eredita modalità/tela                      | Fatto                     | Stesso canvas; sidebar non segue la modalità.                                                                                                                                                                                                    | `(app)/+layout.svelte`                                                                                                               |
| Audio Bars / Audio Zones                   | Fatto                     | Interruttore, sorgente (ripetuta nei due blocchi), cursori ⏱, eccezioni per anello.                                                                                                                                                              | `AudioLayerSection.svelte`, `animation.svelte.ts:136-176`                                                                            |
| Morph                                      | Fatto                     | "Crea forma morph" = copia identica della primaria + traccia 0→1 (invisibile finché non modifichi). Errori inglesi. Con audio acceso il morph è ignorato nel disegno.                                                                            | `animation.svelte.ts:541`, `preview-presenter.svelte.ts` (`ignoreMorph`)                                                             |
| Data Series                                | Solo UI                   | Casella disattivata, motore registrato ma inerte.                                                                                                                                                                                                | `DataSeriesSection.svelte`                                                                                                           |
| Keyframe caleidoscopio                     | Solo UI                   | Autorialità rimossa in PR #13; resta solo l'interruttore.                                                                                                                                                                                        | `.planning/codebase/CONCERNS.md`                                                                                                     |
| Timeline                                   | Fatto                     | Loop/andata-ritorno senza controllo; durata nascosta con audio.                                                                                                                                                                                  | `TimelinePanel.svelte`, `animation.svelte.ts:449,454`                                                                                |
| Export video                               | Fatto                     | WebM del canvas visibile (600 px).                                                                                                                                                                                                               | `canvas-export.ts`, `preview-presenter.svelte.ts:125-142`                                                                            |
| Soglia bassa/soffitto alto                 | Mancante                  | Play a vuoto non mostra nulla; 5 blocchi aperti; 2 Play diversi; microfono negato → Demo senza avviso.                                                                                                                                           | `SidebarCollapsible.svelte:8`, `AudioFilePanel.svelte:159-167`                                                                       |
| **Trasversali**                            |                           |                                                                                                                                                                                                                                                  |                                                                                                                                      |
| Annulla/ripristina                         | Mancante                  | Nessuna cronologia.                                                                                                                                                                                                                              | —                                                                                                                                    |
| Salvataggio                                | Parziale                  | Salvati: anelli, colori, formato, libreria, keyframe. Non salvati: caleidoscopio, effetti, sorgente, durata/fps, opzioni export.                                                                                                                 | `kaleidoscope.svelte.ts:11`, `animation.svelte.ts:101`                                                                               |
| Errori                                     | Parziale                  | Alcuni in inglese; errori di render non mostrati (bug noto).                                                                                                                                                                                     | `path-morph.ts:12-13`                                                                                                                |

Orfani: `geometry/compose.ts` (+spec), `routes/demo/**`, `routes/experiments/**`, `lib/vitest-examples/**`, 28 chiavi i18n inutilizzate, testo guida errato `animate_simple_empty`.

## 3. Rischi (Fase 1, dal più grave)

1. Sperimentare costa caro: niente annulla + azioni distruttive silenziose.
2. Ciclo curva → anello → marchio spezzato (curva scelta dove il marchio non si vede; 3 editor; copie scollegate).
3. Sezioni che si contaminano (caleidoscopio in Anelli; audio che altera l'export statico; sfondo legato alla palette).
4. Uscite web/stampa/video mescolate (menu paralleli, misure social non esatte, SVG in px, video solo WebM).
5. Colori imprevedibili (ricolorazioni automatiche).
6. Animazione piatta con regole nascoste (morph sospeso con audio, Play a vuoto, sorgente doppia, due Play).
7. Lavoro perso al ricaricamento.
8. Lessico incoerente.

## 4. Decisioni (Fase 1)

- **D1 = A — Stato iniziale vuoto con due porte.** "Scegli una curva" (la prima crea Anello 1 senza pannello) e "Parti dal marchio Bettona" (4 anelli originali con morph, Play anima subito).
- **D2 = A — Curve come simboli.** Anello collegato alla curva della libreria; modifiche in Tracciati aggiornano tutti gli anelli che la usano; "Stacca" crea una copia; un solo editor punti.
- **D3 = A — Sfondo indipendente** in Composizione (colore + includi), valido con ogni schema; la palette lo propone soltanto.
- **D4 = A — Tre layout:** Marchio singolo | Pattern | Caleidoscopio.
- **Approvati anche:** nodi A (confine Tracciati/Anelli), B (globali vs locali: "il marchio decide, l'anello può fare eccezione"), C (Animazione base/avanzato), D (uscite separate con "Destinazione"), e trasversali (annulla globale, colori senza automatismi, salvataggio completo, lessico unico).

Principio guida: **Tracciati** = dove nascono le forme · **Anelli** = dove le forme diventano marchio · **Composizione** = dove il marchio diventa immagine · **Animazione** = come il marchio si muove.

## 5. Flusso (Fase 2)

```
APERTURA → #1 TRACCIATI
            marchio vuoto?  → [Usa questa curva]           = crea Anello 1
                            → [Parti dal marchio Bettona]  = 4 anelli + morph
            scegli · crea · duplica · importa · modifica (editor grande)
            [Usa questa curva] → Nuovo anello (default) | ricollega Anello N
                 │
                 ▼
           #2 ANELLI        Marchio → lista anelli → eccezioni → Colori
                 │          vista: marchio fermo · selezione lista ↔ canvas
                 ▼
           #3 COMPOSIZIONE  Tela → Layout → Sfondo → Esporta PNG/SVG
                 │          vista: impaginato fermo, senza audio
                 ▼
           #4 ANIMAZIONE    Sorgente audio → Effetti → Timeline → Esporta video
                            vista: impaginato in movimento
```

### Regole trasversali

1. **Annulla / Ripristina** (`[↶] [↷]` in alto, Cmd+Z / Shift+Cmd+Z) su tutto il progetto: forme, anelli, colori, tela, layout, effetti, keyframe. Un trascinamento = un passo. Niente finestre di conferma: ogni azione che toglie qualcosa mostra un avviso con "Annulla".
2. **Ogni sezione la sua vista.** Tracciati = curva + marchio; Anelli = marchio fermo, senza layout né audio; Composizione = impaginato fermo al fotogramma corrente della timeline, senza audio; Animazione = impaginato in movimento. Uscire da Animazione mette in pausa (oggi la riproduzione continua). Export statici = vista di Composizione.
3. **Modello forme.** Ogni anello usa una curva della libreria; una curva può servire più anelli e modificarla li aggiorna tutti. Curve di base non modificabili: "Modifica" crea una copia e ricollega l'anello; "Stacca" lo fa su richiesta. Eliminare una curva in uso → gli anelli ricevono una copia propria (avviso + Annulla). Salvataggi esistenti convertiti automaticamente.
4. **Colori senza automatismi.** Un anello nuovo prende il colore che continua lo schema; gli esistenti non cambiano mai da soli.
5. **Tutto si salva da solo** (anche caleidoscopio, pattern, tela, sfondo, effetti, durata, fps, loop, sorgente, opzioni di export).
6. **Nomi.** Schede: Tracciati · Anelli · Composizione · Animazione; ogni anello col suo nome ovunque; tutto in italiano (errori compresi).

## 6. Wireframe (Fase 2, approvati)

Legenda: `[B]` livello base visibile subito · `[A▸]` livello avanzato chiuso · `[~]` miniatura forma · `[#]` campione colore · `[...]` menu.

### Barra e avvisi

```
Tracciati | Anelli | Composizione | Animazione            [↶] [↷]   IT   About

┌──────────────────────────────────────────────────┐
│ Anello 5 creato    [ Annulla ] [ Vai ad Anelli ] │   avviso in basso, 6 s
└──────────────────────────────────────────────────┘
```

### #1 Tracciati — area principale

```
Petali · curva personalizzata · usata da: Anello 2, Anello 4
┌─ Editor curva ──────────────────────┐  ┌─ Nel marchio ───────────────┐
│ .    .    .    .    .    .    .     │  │       .-~~~~~~~~-.          │
│    o----._            _.----o       │  │     .'  .-####-.  '.        │
│           '-.__o__.-'               │  │    (   (  (  )  )   )       │
│ .    .    .    .    .    .    .     │  │     '.  '-####-'  .'        │
│  [B] griglia [x]  aggancia [ ]      │  │       '-~~~~~~~~-'          │
│  [A▸] densità · Shift = 45°         │  │  ## = anelli che la usano   │
└─────────────────────────────────────┘  └─────────────────────────────┘
                        [ Usa questa curva ]
```

Editor punti fuori dalla sidebar. Se nessun anello usa la curva, "Nel marchio" la mostra tratteggiata come possibile nuovo anello esterno. Curva di base: senza maniglie, con `[ Duplica per modificare ]`.

Primo avvio, riquadro "Nel marchio":

```
┌─ Nel marchio ───────────────┐
│ Il marchio è vuoto.         │
│                             │
│ [ Usa questa curva ]        │
│   → diventa Anello 1        │
│ [ Parti dal marchio         │
│   Bettona ]  4 anelli+morph │
└─────────────────────────────┘
```

### #1 Tracciati — sidebar

```
┌─ Tracciati · sidebar ──────────┐
│ ▾ Curve di base          [B]   │
│   [~] Curva 1   ×2   [copia]   │
│   [~] Curva 2        [copia]   │
│ ▾ Curve personalizzate   [B]   │
│   [+ Crea curva] [Importa SVG] │
│   [~] Petali    ×1   [...]     │
└────────────────────────────────┘
 ×N = usata da N anelli · [copia] = duplica per modificare
```

### #1 Pannello "Applica" (dalla seconda curva)

```
┌─ Applica «Petali» ───────────────────────────────┐
│ Dove la usi?                                     │
│ (o) Nuovo anello → diventa Anello 5 (esterno)    │
│ ( ) Anello 1 «Cuore»      [~] → [~]              │
│ ( ) Anello 2              [~] → [~]              │
│ ( ) Anello 3 «Onde»       [~] → [~]  ! morph     │
│ ┌ Anteprima del risultato ┐                      │
│ │   (marchio, anello in   │                      │
│ │    evidenza)            │                      │
│ └─────────────────────────┘                      │
│                         [ Indietro ] [ Applica ] │
└──────────────────────────────────────────────────┘
 [~] → [~] = forma attuale → nuova · "! morph" = la forma di arrivo
 non è compatibile e verrà azzerata (si può annullare)
```

### #2 Anelli — sidebar

```
┌─ Anelli · sidebar ─────────────────────────┐
│ ▾ Marchio                             [B]  │
│   Copie          |---o-------|  8          │
│   Raggio base    |----o------|  5          │
│   Spaziatura     |--o--------|  2          │
│   Altezza        |-o---------|  0,12       │
│   [...] Carica marchio Bettona · Svuota    │
│ ▾ Anelli  (dall'interno all'esterno)  [B]  │
│   :: [~] Cuore            [#]  [...]       │
│   :: [~] Petali   *2      [#]  [...]       │
│   :: [~] Anello 3         [#]  [...]       │
│   [+ Aggiungi anello → Tracciati]          │
│ ▾ Colori                              [B]  │
│   Schema [ Monocromatico | Tavolozza ]     │
│   Palette  nero/bianco  [Riapplica schema] │
└────────────────────────────────────────────┘
 :: trascina per riordinare · *2 = 2 eccezioni · [...] = Duplica, Elimina
```

Clic su riga → anello evidenziato nel canvas (altri attenuati); clic sul canvas → seleziona e apre la scheda; hover = evidenza temporanea. "Manuale" sparisce: diventa eccezione colore sul singolo anello.

### #2 Scheda anello aperta (avanzato)

```
┌─ Scheda anello «Petali» (aperta)  [A] ─────┐
│ Nome      [Petali                      ]   │
│ Forma     [~] Curva 3 · usata anche da     │
│           Anello 4                         │
│           [Cambia] [Modifica] [Stacca]     │
│ Altezza     0,12  eredita  |-o--------|    │
│ Copie     * 12             |-----o----| ↺  │
│ Spaziatura  2     eredita  |--o-------|    │
│ Colore    * [#]   rosso                 ↺  │
└────────────────────────────────────────────┘
 "eredita" (grigio) = valore del Marchio · * = eccezione · ↺ = torna al Marchio
```

"Modifica" apre lo stesso editor di Tracciati in un pannello laterale; il canvas resta visibile e si aggiorna.

### #3 Composizione — Tela

```
┌─ Tela  [B] ────────────────────────────────┐   ┌─ Tela  [B] ────────────────────────────────┐
│ Destinazione [*Schermo e social*| Stampa ] │   │ Destinazione [ Schermo e social|*Stampa*]  │
│ Formato      [1080×1350 · Post verticale ▾]│   │ Formato      [A4 ▾]                        │
│              1080×1080 · Post quadrato     │   │ Orientamento [*verticale*| orizzontale ]   │
│              1080×1920 · Storia / Reel     │   │ Risoluzione  [300 DPI ▾] → 2480×3508 px    │
│              1920×1080 · Orizzontale       │   │ SVG in mm: 210 × 297 (pronto per la stampa)│
│ [A▸] Proporzioni libere (1:1 … 16:9)       │   └────────────────────────────────────────────┘
└────────────────────────────────────────────┘
```

### #3 Composizione — Layout (si vede solo la sezione del modo scelto)

```
┌─ Layout  [B] ──────────────────────────────┐
│ Modo [ Singolo | Pattern | Caleidoscopio ] │
├─ Singolo ──────────────────────────────────┤
│ Dimensione nel formato |------o---|  70 %  │
│ [A▸] Spostamento X / Y                     │
├─ Pattern ──────────────────────────────────┤
│ Disposizione [*Griglia*| Mattoni | Esagoni]│
│ Dimensione marchi |---o------|  25 %       │
│ Spaziatura        |--o-------|  10 %       │
│ [A▸] Spaziatura orizz. / vert. separate    │
│      Sfalsamento righe · Rotazione marchi  │
│      Rotazione pattern · Spostamento X / Y │
├─ Caleidoscopio ────────────────────────────┤
│ Settori      |---o------|  8               │
│ Ripetizioni  |--o-------|  3               │
│ Scala        |----o-----|  1,0             │
│ Rotazione    |o---------|  0°              │
│ [A▸] Rotazione tessera · Rotazione tappeto │
│      Distanza · Dimensione tessera         │
│      Maschera circolare                    │
└────────────────────────────────────────────┘
```

### #3 Composizione — Sfondo ed Esporta

```
┌─ Sfondo  [B] ──────────────────────────────┐
│ [x] Includi sfondo   Colore [#] #FFFFFF    │
│     [usa sfondo della palette]             │
├─ Esporta  [B] ─────────────────────────────┤
│ PNG 1080×1350 px · SVG                     │
│ [ Esporta PNG ]   [ Esporta SVG ]          │
│ Esce la vista di Composizione: fotogramma  │
│ corrente, senza effetti audio.             │
└────────────────────────────────────────────┘
```

### #4 Animazione — sidebar

```
┌─ Sorgente audio  [B] ──────────────────────────┐
│ [*Demo*| Microfono | File ]   livello ||||.    │
│ (File) brano.mp3 · 2:31  [Sostituisci][Togli]  │
│ [A▸] Regione: inizio, durata, ripeti           │
├─ Effetti  [B] ─────────────────────────────────┤
│ [x] Morph              2 anelli su 4           │
│     ! sospeso mentre un effetto audio è acceso │
│       [Combina comunque]                       │
│     Petali  [~]→[~]  Miscela |----o---| (t)    │
│     Anello 2         [+ Forma di arrivo]       │
│     [A▸] Cambia · Modifica · Rimuovi arrivo    │
│ [ ] Onda audio  (ex Audio Bars)                │
│     Intensità |---o------|   Creste  3         │
│     [A▸] Ingresso, velocità, morbidezza,       │
│          eccezioni per anello                  │
│ [ ] Zone audio  (ex Audio Zones)               │
│     Bassi |--o--|  Medi |--o--|  Alti |--o--|  │
│     [A▸] Eccezioni per anello                  │
│ [-] Dati · in arrivo                           │
├─ Caleidoscopio  [B] ───────────────────────────┤
│ (solo se il layout è Caleidoscopio)            │
│ [x] Segue l'audio  (ex "Tessera viva")         │
├─ Esporta video  [B] ───────────────────────────┤
│ 8,0 s · 30 fps · 1080×1350    [WebM ▾]         │
│ [ Esporta video ]                              │
└────────────────────────────────────────────────┘
 (t) = animato in timeline · [~]→[~] = partenza → arrivo · [-] = non disponibile
```

Un solo Play (timeline), che avvia anche il file audio.

Scelta forma di arrivo:

```
┌─ Forma di arrivo per «Petali» ─────────────┐
│ Compatibili                                │
│   [~] Curva 2      [~] Curva 4             │
│   [~] Petali · arrivo                      │
│ Non compatibili (struttura punti diversa)  │
│   [~] Nuova curva 1  (non selezionabile)   │
│ [+ Crea da forma di partenza]              │
└────────────────────────────────────────────┘
```

### #4 Timeline

```
┌─ Timeline  [B] ────────────────────────────────────────────────────────────┐
│ [ Play ] [ Stop ]   00:02:15 / 00:08:00   Durata [ 8,0 ] s   fps [30 ▾]    │
│ [x] Loop   [ ] Andata-ritorno                                              │
│ [*Tracce*| Grafico]   - 100% +                      [+ Anima parametro ▾]  │
├────────────────────────────────────────────────────────────────────────────┤
│                    │0s           2s           4s           6s           8s │
│ Petali · Miscela   │o----------------------------------------------------o │
│ Caleid. · Rotazione│o-------------------------o--------------------------o │
│ Onda · Intensità   │      o-------------o                                  │
└────────────────────────────────────────────────────────────────────────────┘
```

```
┌─ + Anima parametro ────────────┐   ┌──────────────────────────────────────────────┐
│ Morph › Petali · Miscela       │   │     Niente da animare.                       │
│ Caleidoscopio › 8 parametri    │   │     Accendi un effetto o [+ Anima parametro].│
│ Onda audio › 5 parametri       │   └──────────────────────────────────────────────┘
│ Zone audio › 3 parametri       │
│ Anelli › onda per anello …     │
└────────────────────────────────┘
```

Durata sempre visibile (serve al video); parametri del caleidoscopio di nuovo animabili.

## 7. Cosa resta com'è

Elenchi della libreria (rinomina/duplica/elimina); comportamento editor punti (griglia, aggancio, 45°); tracce, grafico, zoom e interpolazioni della timeline; forma d'onda e regione del file audio (sotto `[A▸]`); cursori del caleidoscopio (cambia solo base/avanzato); editor palette; meccanica export PNG/SVG.

## 8. Scelte di dettaglio (approvate con i wireframe)

- "Manuale" sparisce dai colori → eccezione colore per anello.
- Anelli si creano solo da Tracciati; in Anelli un collegamento diretto.
- "Parti dal marchio Bettona" = i 4 anelli di giugno (curve di base 1–8, altezze 0,2/0,12/0,12/0,12, copie 8, colori alternati) con morph animati 0→1.
- Altezza globale default 0,12; altezze diverse nei salvataggi → eccezioni.
- Morph + audio: comportamento attuale (morph sospeso) ma dichiarato, con "Combina comunque".
- Forma di arrivo scelta solo tra curve compatibili.
- Video alla misura della tela (oggi 600 px); con Stampa: proporzioni del foglio, lato lungo 1920 px. WebM; MP4 solo dove il browser lo registra.
- Cronologia Annulla per la sessione (non sopravvive al ricaricamento). Escluse: caricamento file audio, permesso microfono, posizione timeline, pannelli aperti/chiusi.
- Pattern in Animazione: tutti i marchi si muovono insieme.
- Nomi nuovi: Incremento → Spaziatura; Audio Bars → Onda audio; Audio Zones → Zone audio; Data Series → Dati; Tessera viva → Segue l'audio; Override → eccezione.
