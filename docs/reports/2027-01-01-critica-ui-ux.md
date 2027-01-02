# Critica UI/UX · seconda volta

Data: 2027-01-01 · Versione: `main` = `3098521`, costruita come quella pubblicata · Strumento: Impeccable 4.13.16 (`critique` sulle quattro sezioni, `audit` su tutta l'app), con due agenti `opus` separati: uno per il design (numeri **F**), uno per rilevatore e audit (numeri **T**). Nessuno dei due ha visto i voti di prima.

| Voti         | 2026-12-29 | 2027-01-01 |
| ------------ | ---------- | ---------- |
| Tracciati    | 18/40      | **28/40**  |
| Composizione | 21/40      | **29/40**  |
| Anelli       | 22/40      | **27/40**  |
| Animazione   | 25/40      | **26/40**  |
| Audit        | 12/20      | **15/20**  |

Audit, prima → ora: accessibilità 2 → 3, velocità 3 → 3, colori e tema 3 → 3, schermi diversi 1 → 3, solidità 3 → 3. Rilevatore automatico: un solo difetto vero (T3).

I voti sono giudizi, dati da agenti diversi ogni volta, non misure: uno o due punti di differenza non vogliono dire niente. Nessuno degli 81 difetti di allora è stato ritrovato tale e quale, ma non sono stati riprovati uno per uno. T2, T3 e T12 sono resti dei vecchi 52, 55 e 59.

66 voci, nessuna bloccante: 57 difetti (8 gravi, 21 medi, 28 lievi) e 9 funzioni che mancano o scelte da rivedere.

**✔** = riprovato una seconda volta, a parte, dopo la revisione. Senza segno = visto o misurato da un solo agente. Prove e passi completi: `.superpowers/sdd/2027-01-01-critica-2/` (non in git).

## Gravi

Da T1 a T6 sono gravi anche perché l'audit conta così ogni mancanza WCAG A o AA. Nell'uso pesano soprattutto F1, F35, T1 e T2.

| #     | Dove                             | Difetto                                                                                                                                                                                                               | Rimedio                                                             |
| ----- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| F1 ✔  | Anelli, Composizione, Animazione | Il marchio non supera mai 600 px, anche su uno schermo 1920×1080 o 2560×1440. DESIGN.md lo vuole grande quanto lo spazio. `preview-presenter.svelte.ts:40` (anche T26)                                                | Farlo crescere con la finestra; lo zoom (lista D) solo se non basta |
| F35 ✔ | Animazione                       | Accendere «Zone audio» rimpicciolisce il marchio a meno di metà della Tela, anche in pausa e con intensità a 0, senza dirlo. Pattern e Caleidoscopio si disfano. Il video esce così. `preview-presenter.svelte.ts:38` | Riservare spazio secondo l'intensità, e scriverlo nella scheda      |
| T1 ✔  | Animazione, telefono             | «Anima parametro»: il secondo menu esce dallo schermo (fino a x 458 su 390) e allarga la pagina. A 320 px gli anelli non si distinguono. `AnimateParamMenu.svelte:47`                                                 | Sul telefono, voci una sotto l'altra                                |
| T2 ✔  | Animazione                       | Tempo del keyframe, ritagli e maniglie Bézier si cambiano solo trascinando o con le frecce: nessun campo. WCAG 2.5.7. `TimelineTrack.svelte:273`, `TimelinePanel.svelte:588`                                          | Campi Tempo, Inizio e Fine                                          |
| T3 ✔  | Tracciati, Anelli, Animazione    | Testo grigio su fondo grigio: 4,35:1 invece di 4,5 («×1», «eccezione»; altri tre al passaggio del mouse). DESIGN.md lo vieta. `CurveUses.svelte:12`, `RingConfigShell.svelte:36` (anche F12)                          | Grigio più scuro                                                    |
| T4    | Anelli                           | Testo rosso su fondo tinto: errore del colore 4,38:1, «Elimina anello» 3,97:1. `HexField.svelte:74`, `dropdown-menu-item.svelte:23`                                                                                   | Togliere la tinta sotto il rosso                                    |
| T5    | Info                             | L'anello si muove senza sosta e non si può fermare. WCAG 2.2.2. `AboutHeroRing.svelte:92`                                                                                                                             | Fermarlo entro 5 secondi, o un pulsante                             |
| T6 ✔  | Tracciati, telefono da 320 px    | «Adatta al riquadro» copre metà del campo Y. `CurveEditor.svelte:588`                                                                                                                                                 | Pulsante a capo                                                     |

## Medi

| #     | Dove                          | Difetto                                                                                                                                                                                                                        | Rimedio                                          |
| ----- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| F3    | Tutte                         | Annulla non sopravvive alla ricarica: «Carica marchio Bettona» sul proprio lavoro, poi ricarica, e il lavoro è perso. `history.svelte.ts`                                                                                      | Una copia prima di «Carica» e «Svuota»           |
| F4 ✔  | Tracciati, Anelli, Animazione | Gli avvisi coprono le scelte dei fogli laterali. `Toaster.svelte`                                                                                                                                                              | Centrarli nello spazio che resta                 |
| F5    | Tutte                         | Scorciatoie (⌘Z, ⌘B, Spazio, Canc, doppio clic) mai scritte                                                                                                                                                                    | Nei suggerimenti e in Info                       |
| F10   | Tracciati                     | Editor e anteprima sempre 360×360, anche a 1920 px. `paths/+page.svelte:263`                                                                                                                                                   | Farli crescere; poi, se serve, lo zoom (lista D) |
| F11   | Tracciati, telefono           | Mentre si disegna, il marchio è fuori vista                                                                                                                                                                                    | Marchio piccolo sopra l'editor                   |
| F17 ✔ | Anelli                        | Un anello aggiunto al marchio Bettona è bianco su bianco: si apre la sua scheda, ma il marchio sembra solo più piccolo (dall'89 al 78 %). Sul telefono nemmeno la scheda è in vista. Il colore che continua lo schema è voluto | Evidenziarlo e portarlo in vista                 |
| F18   | Anelli                        | Trascinando un anello non si vede dove cadrà. `editor/+page.svelte`                                                                                                                                                            | Una linea fra le righe                           |
| F19   | Anelli                        | L'anteprima di «Carica da libreria» ignora l'Altezza dell'anello: mostra un'altra forma. `LibraryPickerSheet.svelte`                                                                                                           | Mostrare il marchio intero, come in Tracciati    |
| F20   | Anelli                        | I tre colori del Monocromatico non hanno il campo per il codice. `MonochromePaletteEditor.svelte`                                                                                                                              | Aggiungerlo                                      |
| F21   | Anelli                        | In Tavolozza i colori si cambiano solo scrivendo un elenco di codici. `FullPaletteEditor.svelte`                                                                                                                               | Quadratini che aprono il selettore               |
| F29 ✔ | Composizione                  | Il PNG «300dpi» non lo scrive nel file: i programmi leggono 72 dpi e un A4 entra largo 87 cm. `export-still.ts`                                                                                                                | Scrivere la risoluzione                          |
| F36   | Animazione                    | Canzone più lunga della timeline: il video è tagliato alla durata, senza avviso                                                                                                                                                | «Dura quanto la canzone», e una nota             |
| F38 ✔ | Animazione                    | Timeline alta 353 px fissi: a 1280×720 la Tela è 270 px. `TimelinePanel.svelte:477`                                                                                                                                            | Altezza secondo le tracce, o regolabile          |
| T7 ✔  | Anelli, Tracciati             | Ogni passaggio da Tracciati lascia memoria occupata: da 5.600 a 21.300 nodi in 6 giri. Verso Composizione no. `CurveEditor.svelte:215`, `preview-presenter.svelte.ts:493`, `paths/+page.svelte:100`                            | Chiudere del tutto paper.js                      |
| T8 ✔  | Composizione, Animazione      | Il Caleidoscopio si ridisegna di continuo anche fermo: 46 % del lavoro del processore. `preview-presenter.svelte.ts:452`                                                                                                       | Solo quando cambia qualcosa                      |
| T9    | Composizione, Animazione      | Caleidoscopio sgranato sugli schermi ad alta densità: 600 px invece di 1200                                                                                                                                                    | Usare la densità dello schermo, dopo T8          |
| T10   | Tracciati, telefono           | Scorrere partendo dal disegno della curva non fa niente                                                                                                                                                                        | Bloccare il gesto solo sui punti                 |
| T11   | Anelli, schermi bassi         | «Carica da libreria»: della lista si vedono 20 px. Lo stesso difetto appena corretto nelle forme di arrivo                                                                                                                     | Lo stesso rimedio                                |
| T12   | Animazione                    | Ai capi delle tracce keyframe e ritaglio sono a 12 px: bersagli da 18 px                                                                                                                                                       | I campi di T2                                    |
| T13   | Animazione                    | Canzone: i limiti della regione hanno 20 px di presa anche per il dito, e saltano sotto il puntatore. `AudioFilePanel.svelte:114`                                                                                              | 44 px per il dito, senza salto                   |
| T14 ✔ | Anelli                        | Colore sbagliato: l'esempio proposto, incollato, viene rifiutato. `HexField.svelte:77`                                                                                                                                         | Un esempio con un colore solo                    |

## Lievi

| #   | Dove                          | Difetto                                                                                    |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------ |
| F6  | Info                          | «Indietro» porta sempre ad Anelli, non da dove si veniva                                   |
| F7  | Tutte                         | Dopo ⌘Z l'avviso «eliminato» resta                                                         |
| F8  | Anelli, Composizione          | «9 non è possibile, ora è 1» non dice i limiti                                             |
| F13 | Tracciati, Anelli, Animazione | «Curva 1…11»: 1, 5, 9 e 11 si confondono                                                   |
| F14 | Tracciati                     | Eliminare una copia in uso ne lascia una che si chiama «(copia) (copia)»                   |
| F15 | Tracciati                     | Il foglio «Applica» è largo 384 px invece di 480: testi a capo                             |
| F16 | Tracciati, Anelli, Animazione | «Adatta al riquadro» e «Rendi indipendente» spenti senza dire perché                       |
| F23 | Anelli                        | Canc su un anello scelto non fa niente                                                     |
| F25 | Anelli, Composizione          | «Tavolozza» vuol dire due cose                                                             |
| F26 | Anelli                        | L'eccezione è solo un «\*»                                                                 |
| F27 | Anelli                        | Ogni copia apre la sua scheda e le altre restano aperte                                    |
| F32 | Composizione                  | La misura è scritta tre volte; nessun pulsante Esporta è in evidenza                       |
| F33 | Composizione, Animazione      | «Rotazione tessera», «Rotazione tappeto»: si capiscono solo provando                       |
| F34 | Composizione, Animazione      | Due varianti diverse escono con lo stesso nome di file                                     |
| F39 | Animazione                    | Durata 0 diventa 0,1 senza avviso                                                          |
| F40 | Animazione                    | 51 Tab per arrivare a Riproduci                                                            |
| F42 | Animazione                    | La traccia accesa dal pannello nasce fuori vista                                           |
| T15 | Animazione                    | La forma d'onda della canzone si ridisegna anche ferma                                     |
| T16 | Animazione                    | La Timeline non ha nome per i lettori di schermo; il titolo di pagina viene dopo gli altri |
| T17 | Tracciati                     | Il gruppo di scelte di «Applica» non ha nome                                               |
| T18 | Animazione                    | Quattro frecce lette come immagini senza nome                                              |
| T19 | Tutte, telefono               | Scorrere partendo proprio dalla linea di un cursore ne cambia il valore                    |
| T20 | Tutte                         | Alcune icone senza suggerimento                                                            |
| T21 | Animazione                    | Zona del file e barre di livello quasi senza bordo                                         |
| T22 | Tutte                         | Colori forzati dal sistema: spariscono le linee dei cursori (AA non lo chiede)             |
| T23 | Animazione                    | «Resta qui fino alla fine» ancora visibile a video finito                                  |
| T24 | Tutte                         | paper.js completo: la versione ridotta pesa 12 KB compressi in meno                        |
| T25 | Tutte                         | Due colori scritti a mano, campi di altezze diverse                                        |

## Funzioni che mancano, o scelte da rivedere

Non sono errori: decide chi guida il progetto. I primi tre sono ciò che l'agente del design considera più importante.

| #     | Cosa                                                                                              | Consiglio                                                                             |
| ----- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| F2    | Esiste un solo lavoro: niente varianti salvate, niente file di progetto da scaricare e riaprire   | Sì, per prima. Cominciare dal file di progetto: protegge anche dal perdere tutto (F3) |
| F28   | La misura non si può scrivere: niente 3000×3000, 512×512, 70×100 cm, video 4K (era in lista D)    | Sì                                                                                    |
| F9 ✔  | Nell'editor non si aggiungono né tolgono punti, né si passa da morbido ad angolo (era in lista D) | Sì, ma dopo: tocca i morph, che chiedono lo stesso numero di punti                    |
| F22 ✔ | «Tavolozza» assegna i colori a caso ogni volta (voluto nel progetto di dicembre)                  | In ordine; a caso solo con un pulsante «Rimescola»                                    |
| F24   | Aggiungere un anello da Anelli chiede cinque pressioni e due cambi di sezione                     | Aprire lì la libreria                                                                 |
| F30   | In Singolo il marchio non si può ruotare                                                          | Sì, piccolo                                                                           |
| F31   | Togliendo lo sfondo la Tela resta uguale; lo dice una nota                                        | Scacchiera sulla Tela                                                                 |
| F37   | Un keyframe alla volta: niente scelta multipla, copia e incolla                                   | Sì, dopo la misura libera                                                             |
| F41   | Si animano solo morph, Caleidoscopio ed effetti audio; non dimensione, rotazione, spaziatura      | Cominciare da dimensione e rotazione                                                  |

## PR proposte

1. **Marchio in vista:** F1, F10, F11, F17, F18, F35, F38, F42
2. **Accessibilità e telefono:** F4, T1-T6, T10-T14, T16-T20
3. **Memoria e velocità:** T7, T8, T9, T15, T24
4. **Colori, file e testi:** F3, F5-F8, F13-F16, F19-F21, F23, F25-F27, F29, F32-F34, F36, F39, F40, T21-T23, T25

Poi le funzioni, una per volta, ognuna con il suo progetto.

## Non provato

Safari e Firefox, tablet e telefoni veri, lettori di schermo, microfono vero, canzoni vere (solo un tono), apertura dei file in Illustrator o InDesign, riproduzione del video esportato.
