# Critica UI/UX · elenco completo

Data: 2026-12-29 · Versione: `main` = `ff93e8c`, costruita come quella pubblicata · Strumento: Impeccable 4.13.16 (`critique` sulle quattro sezioni, `audit` su tutta l'app).

**Corretti:** 1, 8, 17, 18, 20, 21, 79 (PR 1); 2, 3, 4, 6, 48, 49, 50, 51 (PR 2); 5, 61, 62, 63, 64, 65, 66 (PR 3); 7, 38, 39, 43, 44, 53, 67, 77 (PR 4); 9, 10, 11, 25, 26, 27, 28, 29, 30, 55, 75 (PR 5); 12, 13, 14, 15, 16, 31, 32, 33, 36, 52, 54, 56, 57, 58, 76 (PR 6, prima parte); 59, 60 (PR 6, seconda parte); 19, 22, 23, 24, 34, 35, 37, 41, 42, 45, 46, 47, 68, 69, 70, 71, 72, 74, 78, 81 (PR 7, «Chiarezza»); 40, 73, 80 e l'icona ⏱ del 72 (PR 7, «Rifiniture»); il 44 è stato provato in Illustrator il 2026-12-30. Fuori elenco, corretto il 2026-12-30: dopo aver ricaricato la pagina a metà animazione, il marchio restava a quel fotogramma con il cursore all'inizio. Fuori elenco, corretto con la PR 6: un cursore mosso con le frecce perdeva il focus al primo passo, e una freccia tenuta premuta faceva due passi di Annulla. Fuori elenco, corretto con la seconda parte della PR 6: un punto scelto in Tracciati restava scelto passando a un'altra curva; dopo Annulla, lo stesso spostamento di un anello non veniva più annunciato; due keyframe a un fotogramma di distanza avevano lo stesso nome. Fuori elenco, corretto il 2027-01-01: «animato» accanto a un cursore era spiegato solo in un suggerimento; gli ultimi 2 px dell'interruttore Griglia accendevano Aggancia; con il mouse, 1 o 2 px di scivolata spostavano un keyframe. Fuori elenco, corretto con «Rifiniture»: mentre si sceglieva un colore gli altri anelli restavano sbiaditi; titoli e frasi dei fogli laterali finivano sotto la croce che li chiude; su un telefono il foglio della forma di arrivo era più stretto degli altri. Con la PR 3 anche un difetto trovato dopo la 2: a 1280×720 gli avvisi coprivano i comandi del keyframe. Fuori elenco, corretto il 2026-12-30: nell'editor dei punti di un anello, il primo trascinamento di una curva di base spostava il punto di 62 px in più.

**✔** = riprodotto una seconda volta, a parte, dopo la revisione. Senza segno = visto o misurato da un revisore. (noto) = già in `CONCERNS.md`.

| Voti          |                                                                                    |
| ------------- | ---------------------------------------------------------------------------------- |
| Tracciati     | 18/40                                                                              |
| Composizione  | 21/40                                                                              |
| Anelli        | 22/40                                                                              |
| Animazione    | 25/40                                                                              |
| Audit tecnico | 12/20: accessibilità 2, velocità 3, colori e tema 3, schermi diversi 1, solidità 3 |

## Bloccante

| #   | Dove      | Difetto                                                                                                                                                                   | Rimedio                                                                  |
| --- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1 ✔ | Tracciati | Importare un SVG con una curva chiusa (per esempio un cerchio) blocca la pagina. La curva resta salvata e la blocca di nuovo quando la selezioni. `CurveEditor.svelte:59` | Gestire le curve chiuse; un errore di disegno non deve fermare la pagina |

## Gravi: risultato sbagliato, o compito impossibile per qualcuno

| #    | Dove         | Difetto                                                                                                                                                          | Rimedio                                                                           |
| ---- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 2 ✔  | Animazione   | Cambiando zoom o larghezza, keyframe e maniglie di taglio restano nel punto vecchio: quello a 3 s finisce al 62% o al 125% della riga. `TimelineTrack.svelte:42` | Posizioni che seguono la larghezza                                                |
| 3 ✔  | Animazione   | Grafico: il punto non finisce dove lo lasci (38 px di scarto nella prova). `KeyframeGraphEditor.svelte:49`                                                       | Disegno e puntatore con la stessa scala                                           |
| 4 ✔  | Animazione   | A 1280×720 la timeline è tutta fuori schermo; a 1440×900 si vede una traccia su quattro                                                                          | Anteprima che si adatta allo spazio, timeline sempre in vista                     |
| 5 ✔  | Tutte        | Tablet e telefono: marchio tagliato; su tablet Annulla, Ripristina e lingua escono dallo schermo. L'anteprima è fissa a 600 px. `PreviewCanvas.svelte:11`        | Come il 4; pannello a scomparsa sotto circa 1100 px                               |
| 6 ✔  | Animazione   | Touch: se il browser interrompe un trascinamento, la maniglia non si muove più, nemmeno col mouse. `draggable.ts`                                                | Gestire l'interruzione (`pointercancel`) e bloccare lo scorrimento sulle maniglie |
| 7 ✔  | Composizione | Caleidoscopio con sfondo: fuori dal cerchio l'anteprima è bianca, il PNG trasparente, l'SVG colorato                                                             | Una regola sola per anteprima, PNG, SVG e video                                   |
| 8 ✔  | Tracciati    | Spegnere e riaccendere la griglia ridimensiona la curva: i punti agganciati escono dalla griglia. `CurveEditor.svelte:199`                                       | Scala stabile; adattare solo a richiesta                                          |
| 9 ✔  | Tracciati    | "Nel marchio" sbiadisce gli altri anelli: se quello usato è bianco, sparisce proprio lui                                                                         | Contorno sull'anello usato                                                        |
| 10   | Tracciati    | "usata da: Anello 1" non dice se come forma di partenza o di arrivo; se è di arrivo, l'anteprima non la mostra                                                   | Dirlo, e mostrare l'arrivo                                                        |
| 11 ✔ | Anelli       | Tavolozza con colori separati da spazi, o scritti male: diventa nero e bianco senza avviso. `color/apply.ts:5`                                                   | Accettare spazi e a capo; se non è valida, tenere quella di prima e dirlo         |
| 12 ✔ | Anelli       | Riordinare gli anelli da tastiera è impossibile. Touch da provare su un dispositivo vero                                                                         | "Sposta verso l'interno / l'esterno" nel menu, frecce sulla maniglia              |
| 13 ✔ | Animazione   | Caricare una canzone da tastiera è impossibile. `AudioFilePanel.svelte:216`                                                                                      | Un vero pulsante                                                                  |
| 14   | Animazione   | I keyframe prendono il focus, ma da tastiera non si selezionano né si spostano                                                                                   | Invio seleziona, frecce spostano, Canc elimina                                    |
| 15   | Tracciati    | I punti della curva si muovono solo col puntatore; niente coordinate                                                                                             | Frecce e campi X/Y                                                                |
| 16 ✔ | Tutte        | La pagina si dichiara inglese anche in italiano, pure dopo averlo scelto e ricaricato: i lettori di schermo sbagliano pronuncia. `app.html:2`                    | Impostare la lingua all'avvio                                                     |

## Medi: fastidio con una via d'uscita, o mancanza WCAG AA

| #    | Dove                     | Difetto                                                                                                                                   | Rimedio                                                |
| ---- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 17 ✔ | Tracciati                | SVG con più tracciati: importa solo il primo, senza dirlo. Accetta anche linee piatte e punti singoli; ogni errore ha lo stesso messaggio | Avviso, rifiuto delle forme vuote, causa nel messaggio |
| 18 ✔ | Tracciati                | Esc mentre rinomini salva il nome invece di annullare                                                                                     | Esc annulla                                            |
| 19   | Tracciati                | Applicare una curva a un anello esistente non dà avvisi; a uno nuovo sì                                                                   | Stesso avviso, con Annulla                             |
| 20 ✔ | Tracciati                | "Duplica" su una curva tua lascia selezionato l'originale: rischi di modificare quello                                                    | Selezionare la copia                                   |
| 21 ✔ | Tracciati                | Cambiando sezione la curva scelta si perde: si torna a Curva 1                                                                            | Ricordarla                                             |
| 22   | Tracciati                | Icone rinomina, duplica ed elimina senza suggerimento; la matita si chiama "Nome curva"                                                   | Suggerimenti e nomi d'azione                           |
| 23   | Tracciati                | L'editor non dice quale lato è interno, né dove le copie si toccano                                                                       | Etichette raggio e angolo, copia vicina in trasparenza |
| 24   | Tracciati                | Le curve nuove stanno sotto le 11 di base, anche fuori vista (calcolato)                                                                  | Portare in vista quella nuova                          |
| 25 ✔ | Anelli                   | Nei campi numerici le frecce cambiano il numero ma non il marchio, finché non esci dal campo                                              | Applicare subito                                       |
| 26   | Anelli                   | I cursori del Marchio non dicono quali anelli fanno eccezione                                                                             | "1 anello fa eccezione", con link                      |
| 27   | Anelli                   | Dopo un riordino resta aperta la scheda di un altro anello (noto)                                                                         | Legarla all'anello, non alla posizione                 |
| 28   | Anelli                   | "Duplica anello" non segnala niente                                                                                                       | Aprire e selezionare la copia                          |
| 29   | Anelli                   | I nomi "Anello N" passano a un altro anello dopo eliminazioni e riordini                                                                  | Numero stabile, o nome della curva accanto             |
| 30 ✔ | Anelli                   | Eliminare una tavolozza non mostra l'avviso con Annulla                                                                                   | Stesso avviso degli anelli                             |
| 31 ✔ | Anelli                   | Eliminare una tavolozza da tastiera attiva un'altra tavolozza e ricolora gli anelli                                                       | Separare i due pulsanti                                |
| 32   | Anelli                   | Le tavolozze non rispondono a Spazio; il lettore di schermo le chiama "Elimina tavolozza"                                                 | Pulsanti veri, con nome                                |
| 33   | Anelli                   | I tre colori del monocromatico non hanno nome per i lettori di schermo                                                                    | Collegare le etichette                                 |
| 34   | Anelli                   | Libreria: l'anteprima della terza colonna esce dallo schermo; da tastiera non appare                                                      | Spazio fisso per l'anteprima                           |
| 35 ✔ | Anelli                   | Libreria: nelle finestre basse non scorre e le ultime curve restano tagliate                                                              | Farla scorrere                                         |
| 36   | Anelli                   | Con il pannello curva aperto, Tab finisce sui comandi coperti                                                                             | Escluderli                                             |
| 37   | Composizione             | Caleidoscopio: "Avanzate" resta chiuso anche se dentro ci sono valori attivi                                                              | Aprirlo, come negli altri layout                       |
| 38   | Composizione             | Non dice quale fotogramma dell'animazione stai esportando                                                                                 | Scrivere il tempo, con "Vai all'inizio"                |
| 39 ✔ | Composizione             | Caleidoscopio: righe sottili tra gli spicchi, anche nei file                                                                              | Sovrapporre appena gli spicchi                         |
| 40   | Composizione, Animazione | I cursori del Caleidoscopio e degli effetti sono diversi dagli altri e senza campo numerico                                               | Stesso cursore ovunque                                 |
| 41   | Composizione             | Valori senza unità: %, gradi                                                                                                              | Aggiungerle                                            |
| 42   | Composizione             | Il codice colore dello sfondo non si può scrivere né incollare                                                                            | Campo modificabile                                     |
| 43 ✔ | Composizione             | Marchio vuoto: PNG scarica un file, SVG non fa niente, nessun messaggio                                                                   | Disattivare e dire perché                              |
| 44 ✔ | Composizione             | L'SVG del Caleidoscopio usa un riferimento che Illustrator potrebbe ignorare. Il formato è verificato, l'effetto no                       | Formato compatibile; prova in Illustrator              |
| 45   | Animazione               | Con l'audio acceso il morph è sospeso, ma le sue tracce sembrano attive                                                                   | Segnarle come sospese                                  |
| 46 ✔ | Animazione               | Togliere una forma di arrivo non mostra l'avviso con Annulla. Nemmeno togliere la canzone, che va ricaricata                              | Stesso avviso                                          |
| 47   | Animazione               | "Esporta video" è in fondo al pannello, fuori vista                                                                                       | Sempre visibile                                        |
| 48   | Animazione               | Grafico senza valori, tempi e testina                                                                                                     | Aggiungerli                                            |
| 49 ✔ | Animazione               | Grafico: testi sempre in italiano, anche in inglese; dice "vista Timeline" ma il pulsante è "Tracce"                                      | Tradurli e correggerli                                 |
| 50 ✔ | Animazione               | Durata accetta 100000 secondi, circa 28 ore di registrazione                                                                              | Un massimo, o un avviso                                |
| 51 ✔ | Animazione               | Canc non elimina il keyframe selezionato                                                                                                  | Aggiungerlo                                            |
| 52   | Animazione               | Testina, maniglie di taglio e punti del grafico non si usano da tastiera                                                                  | Frecce                                                 |
| 53   | Composizione, Animazione | Nessuna conferma dopo l'esportazione. A3 a 600 dpi blocca la pagina fino a 1 s. "Sto registrando" resta a video finito                    | Stato di attesa e avviso con nome del file             |
| 54   | Tutte                    | Il segno del focus è quasi invisibile (1,5:1); sui keyframe manca                                                                         | 2 px, contrasto 3:1                                    |
| 55   | Tutte                    | Contrasto basso: bordi e cursori da 1,04 a 1,26:1, etichetta del tempo 2,18:1, schede 4,46:1                                              | Grigi più scuri                                        |
| 56 ✔ | Tutte                    | Dopo rinomina, eliminazione, ↺ o "Stacca" il focus torna a inizio pagina (provata la rinomina)                                            | Portarlo sull'elemento vicino                          |
| 57 ✔ | Tutte                    | Anelli e Animazione senza titolo di pagina; nessuna intestazione nelle sezioni; anteprima senza descrizione (provati i titoli)            | Aggiungerli                                            |
| 58   | Anelli, Animazione       | Nomi ripetuti uguali: nove "Keyframe", quattro "Cambia"; Tracce/Grafico non dicono quale è attivo                                         | Nomi con anello e tempo                                |
| 59 ✔ | Tracciati, Animazione    | Bersagli piccoli: punti 8-12 px, keyframe 17, maniglie di taglio 6                                                                        | Area di almeno 24 px, di più su touch                  |
| 60 ✔ | Tutte                    | Testi a 10-11 px; "Avanzate" alto 15 px; spiegazioni solo al passaggio del mouse (noto)                                                   | 12 px, spiegazioni visibili                            |
| 61   | Tracciati                | Con il pannello chiuso, Tab passa sui comandi nascosti                                                                                    | Escluderli                                             |
| 62   | Telefono                 | Schede sovrapposte; "Svuota marchio", editor curva e titolo Morph tagliati o coperti                                                      | Pannello più largo, elementi su due righe              |
| 63 ✔ | Telefono                 | L'"Annulla" dell'avviso resta sotto il pannello e non si tocca                                                                            | Avvisi sopra a tutto                                   |
| 64   | Telefono                 | Chiudendo il pannello durante la registrazione spariscono percentuale e "Interrompi"                                                      | Barra di registrazione a parte                         |
| 65   | Telefono                 | Nel pannello "Usa questa curva" gli anelli si leggono tutti "Anell…"                                                                      | Nome su una riga sua                                   |
| 66   | Telefono                 | Il pannello resta aperto dopo la scelta di una curva; riaprendolo, tutto è richiuso                                                       | Chiuderlo alla scelta e ricordare lo stato             |

## Lievi

| #    | Dove                     | Difetto                                                                                   | Rimedio                                          |
| ---- | ------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 67   | Composizione, Animazione | File sempre con lo stesso nome: `composition.png`, `animation.mp4`                        | Marchio, layout e misura nel nome                |
| 68   | Composizione             | "Proporzioni libere" offre solo 7 scelte fisse                                            | "Altre proporzioni"                              |
| 69   | Tutte                    | Testi inglesi o strani: "Toggle Sidebar", "Close", "About", "lan"                         | Tradurre                                         |
| 70   | Anelli, Tracciati        | Parole poco chiare: "Stacca", "! morph" (noto)                                            | "Rendi indipendente", "perde la forma di arrivo" |
| 71   | Animazione               | "0:03:00" sono 3 secondi ma sembrano 3 minuti; un tempo sbagliato si corregge in silenzio | Indicare il formato, segnalare l'errore          |
| 72   | Animazione               | Barre di taglio e ⏱ poco visibili e non spiegate                                          | Suggerimento e segno più chiaro                  |
| 73   | Anelli                   | ↺ è la stessa icona di Annulla                                                            | Un'altra icona                                   |
| 74   | Anelli                   | 999 copie accettate; altri valori corretti in silenzio                                    | Segnalarlo                                       |
| 75   | Anelli                   | Il campione di un anello bianco quasi non si vede                                         | Bordo più scuro                                  |
| 76   | Tutte                    | Gli avvisi spariscono dopo 6 s, anche col mouse sopra                                     | Pausa                                            |
| 77   | Composizione             | Il riepilogo di Esporta non dice layout e sfondo                                          | Aggiungerli                                      |
| 78   | Tracciati                | "Premi SHIFT per vincolare a 45°" è nascosto in Avanzate                                  | Accanto ad Aggancia                              |
| 79   | Tracciati                | Un file che non è SVG viene richiesto come indirizzo web, con il suo testo dentro         | Controllare prima                                |
| 80   | Tutte                    | Con "riduci movimento" i pannelli scorrono ancora                                         | Toglierlo                                        |
| 81 ✔ | Sviluppo                 | `bun run check` riscrive il file della lingua: poi `bun run dev` parte in inglese         | Stesse regole nei due comandi                    |

## Scelte da valutare (non sono difetti)

- **A.** Selezionare un anello sbiadisce gli altri (approvato in M3): così però non si giudicano i colori. Consiglio: non sbiadire mentre si cambia un colore.
- **B.** Composizione esporta il fotogramma corrente (approvato in F4). Consiglio: tenerlo e scrivere quale (n. 38).
- **C.** L'audio sospende il morph (approvato in A2). Consiglio: tenerlo e segnarlo sulle tracce (n. 45).
- **D.** Funzioni nuove: aggiungere e togliere punti, angolo o morbido; editor più grande con zoom; "Ripristina" per pannello; misura libera L×A; applicare una curva con un clic.
- **E.** Quanto deve offrire il telefono: tutto, o solo guardare e ritocchi leggeri. **Deciso con la PR 3:** tutto.

## PR proposte

1. **Import ed editor curve:** 1, 8, 17, 18, 20, 21, 79
2. **Timeline precisa:** 2, 3, 6, 48, 49, 50, 51
3. **Schermi:** 4, 5, 62-66
4. **Export fedele:** 7, 39, 43, 44, 53, 67, 77
5. **Colori e anelli:** 9, 10, 11, 25-30
6. **Tastiera e lettori di schermo:** 12-16, 31-33, 36, 52, 54-61
7. **Chiarezza e rifiniture:** 19, 22-24, 34, 35, 37, 38, 40-42, 45-47, 68-76, 78, 80, 81

## Non provato

Safari e Firefox, tablet e telefoni veri, un lettore di schermo, il microfono vero.
