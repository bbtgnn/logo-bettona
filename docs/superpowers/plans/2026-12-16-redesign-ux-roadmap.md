# Redesign UX logo-bettona — Roadmap PR (Fase 3)

**Data:** 2026-12-16 · **Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md`.
**Stato:** approvata dall'utente il 16/12, nell'ordine della tabella qui sotto. **Metodo:** nativo per tutte le PR; subagent-driven per F2 e S1 (vedi l'ultima sezione).

23 PR in 6 blocchi. Ogni PR lascia l'app funzionante. Percorsi relativi a `src/`.

## Regole per ogni PR

- Branch dedicato da `main`, in un worktree. `gh` non installato → dare all'utente `https://github.com/bbtgnn/logo-bettona/pull/new/<branch>`; l'utente apre la PR e fa lo squash merge.
- Prima del codice: piano dettagliato (task + test) con la skill writing-plans in `docs/superpowers/plans/`.
- Gate: `bun run check` (0 errori) + `bunx vitest --run` + `bun run test:e2e`. Il lint ha ~246 errori pregressi (memoria `eslint-debt-post-upgrade`): nessun errore nuovo nei file toccati.
- Componenti Svelte passati in `svelte-autofixer` (CLAUDE.md). Testi sempre IT + EN (`lib/messages-parity.spec.ts`). Test con DOM → `*.svelte.spec.ts` (memoria `vitest-browser-vs-node-routing`).
- Dopo F1/F2 ogni dato nuovo che si salva va registrato nel salvataggio e nella cronologia di Annulla.
- Verifica finale nel browser con la skill `run`.

## Sequenza

| #   | PR                                            | Dipende da | Peso |
| --- | --------------------------------------------- | ---------- | ---- |
| F1  | Salvataggio completo e conversioni sicure     | —          | M    |
| F2  | Annulla / Ripristina e avvisi                 | F1         | L    |
| F3  | Nomi coerenti                                 | —          | S    |
| F4  | Ogni sezione la sua vista                     | —          | M    |
| S1  | Curve come simboli: modello e conversione     | F2         | L    |
| S2  | Tracciati: editor grande e "Nel marchio"      | S1         | M    |
| S3  | Applica, prima curva, avvisi                  | S2         | M    |
| S4  | Partenza vuota e marchio Bettona              | S3         | M    |
| S5  | Scheda anello: riga Forma, editor in pannello | S2         | M    |
| M1  | Marchio ed eccezioni uniformi                 | S5         | M    |
| M2  | Colori senza automatismi                      | M1         | M    |
| M3  | Lista anelli e selezione collegata            | M2, F4     | M    |
| C1  | Sfondo indipendente                           | F2         | S    |
| C2  | Tela con Destinazione                         | F2         | M    |
| C3  | Layout: Singolo e Caleidoscopio               | C2, F4     | M    |
| C4  | Pattern: griglia                              | C3         | L    |
| C5  | Pattern: mattoni, esagoni, avanzate, SVG      | C4         | M    |
| A1  | Sorgente audio unica, un solo Play            | F1         | M    |
| A2  | Effetti a schede                              | A1, C3     | M    |
| A3  | Morph: forma di arrivo dalla libreria         | A2, S5     | M    |
| A4  | Timeline completa                             | A2         | M    |
| A5  | Esporta video alla misura della tela          | A4, C3     | M    |
| Z1  | Pulizia e documentazione                      | tutte      | S    |

S/M/L = piccola/media/grande. C1–C5 e A1 dipendono solo dalle fondamenta: possono anticipare il blocco Forme se si vuole il Pattern prima.

## Dettaglio

### Fondamenta

**F1 · Salvataggio completo e conversioni sicure**

- Obiettivo: ricaricando, progetto identico (caleidoscopio, effetti accesi, parametri audio, durata, fps, loop, andata-ritorno). Microfono/File ripartono come Demo (permesso e file non salvabili; l'invito a riattivarli arriva in A1). Strumento unico per i dati salvati: versione + copia di sicurezza prima di ogni conversione (riusato da S1, M1, M2, C1, C2, C3). Includere la validazione della forma dei keyframe caricati (follow-up dell'handoff precedente).
- Aree: nuovo `lib/state/persisted.svelte.ts`; `kaleidoscope.svelte.ts`, `animation.svelte.ts`, `composition-persistence.svelte.ts`, `keyframes.svelte.ts`. Test: nuovo `persisted.svelte.spec.ts`, `kaleidoscope.svelte.spec.ts`, `animation.svelte.spec.ts`, `keyframes.svelte.spec.ts`.
- Includere nella stessa PR i due documenti: spec → `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md`, roadmap → `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md`.
- Verifica: caleidoscopio + Onda + 8 s → ricarica → uguale; Play 10 s non scrive nel salvataggio a ogni fotogramma.
- Note: oggi `kaleidoscope` (`kaleidoscope.svelte.ts:11`) e `animationState` (`animation.svelte.ts:101`) sono `$state` non salvati; keyframe salvati con chiave `bettona-keyframes`; composizione salvata con strip dei transitori `wave`/`zoneDrive` (`composition-persistence.svelte.ts`).

**F2 · Annulla / Ripristina e avvisi**

- Obiettivo: ↶ ↷ in intestazione + Cmd/Ctrl+Z e Shift+Cmd+Z; cronologia di sessione su tutti gli archivi registrati; trascinamento = un passo; avvisi in basso con azione. Primi usi: elimina anello ed elimina curva → avviso con "Annulla" (via la conferma).
- Aree: nuovi `lib/state/history.svelte.ts`, `lib/state/toasts.svelte.ts`, `Toaster.svelte`, `AppHeader.svelte` (intestazione unica per `(app)/+layout.svelte` e `paths/+page.svelte`, che hanno layout separati); `RingEditor.svelte`, `CustomCurveItem.svelte`.
- Rischio: la riproduzione scrive miscela (`setRingMorphT` da `applyKeyframes`) e onda/zone (`setRingWave`, `setRingZoneDrive`) nello stato a ogni fotogramma → sospendere la cronologia durante Play e dopo un ripristino; i transitori non vanno nelle istantanee.
- Verifica: un trascinamento = un Annulla; anello eliminato torna con le sue animazioni (tracce in `keyframes`, chiave `ring.<id>.*`); 10 s di Play non aggiungono passi; Cmd+Z inattivo nei campi di testo.

**F3 · Nomi coerenti**

- Obiettivo: scheda "Anelli" (URL `/editor` invariato); nome anello ovunque (Applica, Animazione per anello, tracce timeline); errori in italiano; testo guida Morph corretto (`animate_simple_empty` rimanda all'Editor che non aggiunge anelli); libreria senza "path"/"slot".
- Aree: `SidebarNav.svelte`, `messages/*.json`, `ApplyToRingSheet.svelte:76`, `RingConfigShell.svelte:33`, `animation.svelte.ts` (etichette parametri per anello), `geometry/path-morph.ts:12-13` + `composition.ts` (motivi d'errore → chiavi tradotte); nuovo helper `ringLabel(ring, index)`.
- Verifica: rinomini "Petali" → appare in Applica, Animazione, timeline; errore morph in italiano.

**F4 · Ogni sezione la sua vista**

- Obiettivo: Anelli = marchio fermo; Composizione = impaginato fermo senza audio; uscire da Animazione = pausa; export statico = vista Composizione.
- Aree: `preview-presenter.svelte.ts` (modo vista: marchio / impaginato / animazione), `PreviewCanvas.svelte`, `(app)/+layout.svelte`, `animate/+page.svelte`. Test: `preview-presenter*.svelte.spec.ts`, `routes/(app)/layout.svelte.spec.ts`.
- Note: oggi nessuna pausa alla navigazione (il `onNavigate` di `routes/+layout.svelte` gestisce solo le view transition); `ignoreMorph = layers.audioBars || layers.audioZones` e `restFit` (0,45) valgono anche per PNG/SVG statici (`preview-presenter.svelte.ts:207-215, 244-249`) → export rimpicciolito e senza morph con Zone audio acceso.
- Verifica: caleidoscopio attivo → Anelli mostra il marchio semplice; Zone audio acceso → PNG identico; Play poi Composizione → animazione ferma.

### Forme

**S1 · Curve come simboli: modello e conversione** (la più delicata: tocca i salvataggi)

- Obiettivo: ogni anello ha `curveId` (+ `arrivalCurveId` per il morph); disegno e anteprime ricevono forme risolte dalla libreria (fonte unica); modificare una curva aggiorna tutti gli anelli che la usano; curva di base modificata da un anello → copia ricollegata a quell'anello + avviso; eliminare una curva in uso → gli anelli passano a una copia; forma di arrivo incompatibile → rimossa insieme alla traccia, annullabile (sostituisce il ripiego in `updateRingPathVariant`, memoria `apply-curve-reseeds-secondary`); semina delle curve di base all'avvio (oggi solo al montaggio di `/paths`); conversione dei salvataggi senza cambiare aspetto (voci di libreria con `secondaryPath` → curve separate).
- Aree: `types.ts`; nuovo `lib/state/curve-links.ts` (risoluzione, conteggio usi, stacca, eliminazione in uso); `composition-persistence.svelte.ts`, `path-library.ts`, `composition.ts`, chiamanti di `render-pipeline.ts`, `RingEditor.svelte`, `RingMorphConfigItem.svelte`. Test: conversione di salvataggi reali (1 e 4 anelli, con morph), `path-library*`, `composition.*`, `render-pipeline.svelte.spec.ts`. Memoria `composition-mock-id-source`: le spec mockano `./composition`.
- Verifica: salvataggio di oggi → stesso marchio; due anelli sulla stessa curva cambiano insieme; curva di base modificata → "(copia)" su un solo anello.

**S2 · Tracciati: editor grande e "Nel marchio"**

- Obiettivo: area principale con editor punti grande + anteprima nel marchio (anelli che usano la curva evidenziati, tratteggio "possibile nuovo anello"); sidebar con "×N", "[copia]" sulle curve di base, "Importa SVG"; editor come componente unico riusabile.
- Aree: `routes/paths/+page.svelte`, `CustomCurveItem.svelte`; nuovi `CurveEditor.svelte` (da `RingCanvas.svelte`), `MarkPreview.svelte`; `geometry/svg-import.ts`. Test: `routes/paths/*.spec.ts`, `CustomCurveItem`, `RingCanvas`, e2e `path-manager.e2e.ts`. Correggere anche le anteprime che ignorano `copiesOverride`.
- Verifica: curva usata da Anello 2 → evidenziato; trascinamento → marchio dal vivo; curva di base → "Duplica per modificare".

**S3 · Applica, prima curva, avvisi**

- Obiettivo: marchio vuoto → la prima curva crea Anello 1 diretto; dalla seconda pannello con "Nuovo anello" preselezionato, miniature attuale→nuova, nomi, anteprima risultato, "! morph"; avviso "Anello N creato · Annulla · Vai ad Anelli".
- Aree: `ApplyToRingSheet.svelte`, `paths/+page.svelte`, `MarkPreview.svelte`, `curve-links.ts`. Test: `ApplyToRingSheet`, `composition.add-ring-with-path`, nuovo e2e "prima curva".
- Verifica: marchio vuoto → 1 clic → Anello 1 + avviso; morph incompatibile → "! morph"; Annulla ripristina.

**S4 · Partenza vuota e marchio Bettona**

- Obiettivo: primo avvio vuoto con due porte; preset Bettona; stati vuoti con le due porte nelle altre sezioni; "Carica marchio Bettona" e "Svuota marchio"; chi ha un salvataggio lo mantiene.
- Dati preset: `git show bf55239:src/lib/state/default.ts` → 4 anelli, `copies` 8, altezze 0,2 / 0,12 / 0,12 / 0,12, colori alternati (anello 0 bianco, 1 nero, 2 bianco, 3 nero), `morphT` 1, con forme secondarie; secondo `builtin-curves.ts` le curve di base 1–8 sono primaria+secondaria di quei 4 anelli. Morph animati 0→1 come `createRingMorph`.
- Aree: `state/default.ts`, nuovo `lib/state/presets.ts`, `animation.svelte.ts`, `PreviewCanvas.svelte`, `SettingsSection.svelte`. Test: `default.spec.ts`, nuovo `presets.spec.ts`, e2e `routes/(app)/workspace-nav.e2e.ts` (oggi presuppone 1 anello).
- Verifica: profilo pulito → due porte; Bettona → 4 anelli, Play anima subito; Svuota → Annulla.

**S5 · Scheda anello: riga Forma, editor in pannello**

- Obiettivo: [Cambia] [Modifica] [Stacca]; Modifica = editor in pannello laterale con canvas visibile; via editor punti, Salva/Carica libreria e Importa SVG dalla scheda.
- Aree: `RingEditor.svelte`, `LibraryPickerSheet.svelte`, nuovo `CurveEditorPanel.svelte`, `curve-links.ts`. Test: `RingEditor`, `LibraryPickerSheet`.
- Verifica: Modifica → trascini → marchio cambia dietro; Stacca → l'altro anello non cambia.

### Marchio

**M1 · Marchio ed eccezioni uniformi**

- Obiettivo: pannello Marchio con cursore + numero (Copie, Raggio base, Spaziatura, Altezza globale nuova 0,12); controllo unico eredita/eccezione (\*, ↺) per Copie, Spaziatura, Altezza; altezze diverse dal globale → eccezioni.
- Aree: `types.ts`, `composition.ts`, conversione in persistenza, `bend.ts`/`render-pipeline.ts` (altezza risolta), `SettingsSection` → `MarkSection.svelte`; nuovi `InheritableControl.svelte`, `SliderField.svelte`. Test: `composition.*-override.spec.ts`, `RingEditor`, nuovi.
- Verifica: Altezza Marchio → cambia tutti tranne eccezioni; ↺ → valore Marchio; salvataggio vecchio identico.

**M2 · Colori senza automatismi**

- Obiettivo: Monocromatico + Tavolozza; "Manuale" → `colorOverride`; anello nuovo continua lo schema; aggiungi/duplica/elimina/riordina non ricolorano; "Riapplica schema"/"Rimescola" rispettano le eccezioni; chi era in Manuale conserva i colori come eccezioni. Clamp dell'indice `colorMode.palette` (follow-up handoff precedente).
- Aree: `composition.ts` (oggi `applyColorMode` è chiamato da `addRingWithPath`, `removeRingFromComposition`, `duplicateRing`, `reorderRings`), `color/apply.ts` (Tavolozza = `Math.random`; Monocromatico alterna dall'anello esterno), `types.ts`, `ColorsSection`, `*PaletteEditor`, `RingEditor`. Test: `apply.spec.ts`, `composition.*`.
- Verifica: Tavolozza → riordino non cambia colori; Monocromatico → aggiunta non inverte gli altri.

**M3 · Lista anelli e selezione collegata**

- Obiettivo: righe con miniatura, nome, colore, \*N, [...]; clic riga ↔ evidenza nel canvas; clic sul canvas → seleziona e apre; hover = evidenza; selezione fuori da export e Annulla.
- Aree: `(app)/editor/+page.svelte`, `RingEditor.svelte`, nuovo `lib/state/selection.svelte.ts`, `preview-presenter.svelte.ts` (evidenza + hit-test), `render-pipeline.ts` (elementi riconoscibili). Memoria `paper-paperscope-type-import` per i tipi paper.
- Verifica: clic su anello nel canvas → scheda aperta; PNG senza evidenze.

### Composizione

**C1 · Sfondo indipendente**

- Obiettivo: blocco Sfondo (Includi, colore, "usa sfondo della palette") valido con ogni schema; via da Esporta; caleidoscopio ed export lo usano; conversione dal colore attuale.
- Aree: `types.ts`, `composition.ts` (`getCompositionBackgroundColor` oggi legge `monochromePalettes[colorMode.palette]` anche in Tavolozza), `ExportSection.svelte`, nuovo `BackgroundSection.svelte`, `preview-presenter.svelte.ts`, `MonochromePaletteEditor.svelte`. Test: `ExportSection`, `preview-presenter.export`.
- Verifica: Tavolozza → sfondo modificabile; "Includi" spento → PNG trasparente.

**C2 · Tela con Destinazione**

- Obiettivo: Schermo e social (1080×1080, 1080×1350, 1080×1920, 1920×1080 + proporzioni libere) / Stampa (A5–A3, Letter, orientamento, DPI); PNG a misura esatta; SVG in mm per la stampa.
- Aree: `composition.ts` (`canvasFormat` → `tela`, conversione), `geometry/aspect-ratio.ts`, `geometry/print-format.ts`, `CanvasSection.svelte`, `ExportSection.svelte`, `preview-presenter.svelte.ts`. Test: `print-format`, `aspect-ratio`, `composition.aspect-ratio`, `composition.print-format`, export.
- Verifica: 1080×1350 esatto; A4 300 DPI = 2480×3508; SVG A4 = 210×297 mm.

**C3 · Layout: Singolo e Caleidoscopio**

- Obiettivo: selettore Singolo | Caleidoscopio (Pattern in C4); Singolo "Dimensione nel formato" + [A] spostamento; Caleidoscopio base/avanzato; modo salvato; conversione da `kaleidoscope.enabled`.
- Aree: nuovo `lib/state/layout.svelte.ts`, `LayoutModeSwitch.svelte`, `KaleidoscopePanel.svelte`, nuovo `SinglePanel.svelte`, `render-pipeline.ts`, `preview-presenter.svelte.ts`.
- Verifica: Singolo 50 % uguale in canvas/PNG/SVG; Caleidoscopio con 4 controlli base.

**C4 · Pattern: griglia**

- Obiettivo: Pattern con Griglia, Dimensione marchi, Spaziatura; canvas e PNG; in Animazione tutti i marchi si muovono insieme.
- Aree: nuovi `lib/geometry/pattern.ts`, `PatternPanel.svelte`; `layout.svelte.ts`, `preview-presenter.svelte.ts` (terzo modo, regola "un solo scrittore" come il caleidoscopio; vedi CONCERNS "Single-writer canvas arbitration"). Test: nuovo `pattern.spec.ts`. Lo stash di giugno contiene solo UI di riferimento (`git show 'stash@{0}:src/lib/components/CompositionSection.svelte'`).
- Verifica: griglia regolare fino ai bordi; PNG = canvas; Play anima tutti.

**C5 · Pattern: mattoni, esagoni, avanzate, SVG**

- Obiettivo: Mattoni ed Esagoni; spaziatura orizz./vert., sfalsamento, rotazione marchi/pattern, spostamento; SVG vettoriale.
- Aree: `pattern.ts`, `PatternPanel.svelte`, nuovo `lib/geometry/pattern-svg.ts` (stessa tecnica di `generateKaleidoscopeSVG`/`extractSvgParts` in `geometry/kaleidoscope.ts`: `<use>` + clipPath). Test: `pattern.spec`, nuovo `pattern-svg.spec`.
- Verifica: esagoni sfalsati di mezzo passo; SVG vettoriale e leggero.

### Animazione

**A1 · Sorgente audio unica, un solo Play**

- Obiettivo: blocco Sorgente in cima (Demo | Microfono | File); Play/Stop/spazio della timeline comandano anche il file; via i Play del pannello file; microfono negato → avviso; dopo ricarica → invito a riattivare.
- Aree: nuovo `AudioSourceSection.svelte`, `AudioLayerSection.svelte`, `AudioFilePanel.svelte` (oggi `handlePlay` chiama `audioSource.play()` + `togglePlay`; la timeline non avvia il file), `animation.svelte.ts` (`togglePlay`, `stopAnimation`, `setAudioSource` — oggi il rifiuto del microfono ripiega su Demo senza avviso, righe 493-505). API `audioSource`: `setMode, loadFile, clearFile, play, pause, stop, seek, setRegion, getRegion, setLoopRegion, isLoopRegion, createRecordingStream…`. Memoria `audiosource-closure-not-reactive`.
- Verifica: File + Play timeline → musica e marchio insieme; microfono negato → avviso.

**A2 · Effetti a schede**

- Obiettivo: Morph, Onda audio, Zone audio, Dati (in fondo) come schede uguali con base + avanzate; nomi nuovi; Caleidoscopio solo con quel layout ("Segue l'audio"); avviso "morph sospeso" + "Combina comunque".
- Aree: nuovo `EffectCard.svelte`; `SimpleSection`, `AudioBarsSection`, `AudioZonesSection`, `DataSeriesSection`, `KaleidoscopeAudioSection`, `animation.svelte.ts`, `preview-presenter.svelte.ts` (regola morph + audio). Base: Onda = Intensità (`waveAmplitudeGain`) + Creste (`waveCrests`); avanzate = `inputGain`, `wavePhaseSpeed`, `smoothing`, eccezioni per anello.
- Verifica: Onda con 2 controlli base; "Combina comunque" → morph e onda insieme.

**A3 · Morph: forma di arrivo dalla libreria**

- Obiettivo: scelta con solo curve compatibili (`validatePathCompatibility`, le altre grigie con spiegazione); "Crea da forma di partenza" crea la curva e apre l'editor in pannello; via editor/import/libreria dalla scheda Morph. Oggi `createRingMorphTarget` copia la primaria → morph invisibile finché non si modifica.
- Aree: `RingMorphConfigItem.svelte`, nuovo `ArrivalPickerSheet.svelte`, `curve-links.ts`, `geometry/path-morph.ts`, `createRingMorph` (`animation.svelte.ts:541`).
- Verifica: incompatibili non selezionabili; crea + trascina → Play mostra il morph.

**A4 · Timeline completa**

- Obiettivo: Loop e Andata-ritorno (setter `setAnimationLoop`/`setAnimationAlternate` già esistenti, senza UI); durata sempre visibile; "+ Anima parametro" raggruppato da `getAllAnimatableParams()` (caleidoscopio di nuovo animabile: autorialità persa in PR #13); messaggio "Niente da animare".
- Aree: `TimelinePanel.svelte`, `animation.svelte.ts`, `PreviewCanvas.svelte`. Test: `TimelinePanel`, `animation.svelte`.
- Verifica: Caleidoscopio › Rotazione → traccia + keyframe al punto corrente; Play a vuoto → messaggio.

**A5 · Esporta video alla misura della tela**

- Obiettivo: blocco in fondo alla sidebar; video alla misura della tela (oggi `canvas.captureStream` del canvas visibile da 600 px, `export/canvas-export.ts:67`); durata dalla timeline; WebM, MP4 dove `MediaRecorder` lo supporta.
- Aree: `export/canvas-export.ts`, `preview-presenter.svelte.ts` (disegno per l'export alla misura della tela), `PreviewCanvas.svelte`, nuovo `ExportVideoSection.svelte`.
- Verifica: 1080×1920, 8 s, 30 fps → file 1080×1920 di 8 s.

### Chiusura

**Z1 · Pulizia e documentazione**

- Obiettivo: via `geometry/compose.ts` (+ `compose.svelte.spec.ts`), `routes/demo/**` (+ e2e), `routes/experiments/**`, `lib/vitest-examples/**`, 28 chiavi i18n inutilizzate; aggiornare `CONTEXT.md` (Curva, Forma di arrivo, Eccezione, Destinazione, Layout), nuova ADR "le forme vivono nella libreria", mappa `.planning/codebase/`.
- Verifica: gate verde, nessuna chiave orfana.
- Nota: lo stash di giugno non va toccato; eventuale `git stash drop` lo decide l'utente.

## Punti d'attenzione (ognuno con un test nella PR indicata)

1. Salvataggi vecchi: S1, M1, M2, C1, C2, C3 convertono dati → test da un salvataggio di oggi = stesso aspetto, con copia di sicurezza (F1).
2. Scritture della riproduzione: mai in Annulla né nel salvataggio durante Play (F1, F2).
3. Curva condivisa da due anelli, uno con morph: Modifica / Stacca / eliminazione non rompono il morph (S1, S3, A3).
4. Export grandi: A3 a 600 DPI, video 1080×1920 a 60 fps → test di misura + verifica nel browser dei tempi (C2, A5).
5. Browser senza registrazione video: menu formati e messaggio coerenti (A5).
6. Storage del browser bloccato (lettura o scrittura che lanciano errore): oggi l'app non parte, per colpa degli archivi ancora su `rune-sync` (`color-mode`, `canvas-format`, `composition-ui`, `path-library`) e della lingua di paraglide (`getLocale` scrive `PARAGLIDE_LOCALE`). Gli archivi di F1 sono già protetti. Da chiudere portando anche questi su `createPersisted` (al più tardi in F2, che deve registrarli nella cronologia) e proteggendo `getLocale`, con un e2e a storage bloccato (emerso dalla revisione di F1).

## Metodi di esecuzione (deciso il 16/12)

|                      | Nativo (skill executing-plans)                                                              | Subagent-driven (skill subagent-driven-development)                           |
| -------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Chi scrive il codice | L'agente della sessione, task dopo task                                                     | Un agente nuovo per task con istruzioni precise; la sessione coordina         |
| Controllo per task   | Test di ogni passo (rosso → verde)                                                          | Stessi test + revisore separato (aderenza spec + qualità) prima del task dopo |
| Controllo finale     | Un revisore indipendente (modello più capace) su tutta la PR + un giro di correzioni        | Revisione di tutta la PR, in aggiunta a quelle per task                       |
| Costo e tempi        | Più economico e veloce                                                                      | Più caro e lento (ogni agente/revisore rilegge da zero)                       |
| Rischio tipico       | Errore di un task scoperto solo a fine PR; piani lunghi → ultimi task con memoria compressa | Solo tempo e costo                                                            |
| Dove conviene        | PR piccole, task poco intrecciati                                                           | Task interdipendenti, errori costosi, piani lunghi                            |

In comune: stesso piano, stessi controlli, stesso branch; nessuna pausa tra task; stop solo per azioni irreversibili, delicate o esterne (es. merge); l'utente interviene quando rivede e unisce la PR.

**Decisione (16/12):** nativo per tutte le PR tranne **F2** e **S1**, che vanno subagent-driven: sono le sole con tutti e tre i criteri (task intrecciati, errore costoso, piano lungo). S1 converte i salvataggi: errore scoperto tardi = conversione da rifare. F2 sostituisce le conferme con Annulla e tutte le PR successive ci si appoggiano. Il metodo si può rivedere PR per PR.
