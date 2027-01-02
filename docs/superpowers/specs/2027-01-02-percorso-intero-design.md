# Percorso intero: dalla curva al file · Proposta

**Data:** 2027-01-02 · **Base:** `main` = `3098521` · **Stato:** direzione approvata il 2027-01-02, con quattro aggiunte: «Cosa si muove» da spuntare, rotazione del marchio, Varianti nella barra in alto, pannello più stretto.
**Parte da:** [critica del 1° gennaio](../../reports/2027-01-01-critica-ui-ux.md) (numeri F e T), `PRODUCT.md`, `DESIGN.md`, `CONTEXT.md`.

## 1. In breve

- **Tre sezioni invece di quattro.** Tracciati e Anelli diventano **Marchio**: scegli l'anello, poi la sua curva, e la modifichi lì.
- **Animazione parte dal movimento.** Prima «Tempo» o «Musica» con pochi comandi; la timeline completa si apre quando serve. Il marchio si può ruotare, anche nel tempo.
- **Ogni valore sta in un posto solo.** Mai lo stesso cursore nel pannello e nella timeline.
- **Varianti.** L'app ne propone, il designer sceglie, salva e ritocca, da qualunque sezione.
- **Otto curve di base** invece di undici.
- **Info** rifatta da capo.

Niente viene tolto: ciò che è raro si apre a richiesta.

## 2. Utente ed esito

Designer esperto, sessioni lunghe al computer; tablet e telefono hanno lo strumento intero. Vuole cambiare una cosa e vederla subito, sapere sempre su che cosa sta lavorando, e non perdere niente.

**Riesce se:** dal marchio Bettona arriva da solo a una variante sua, salvata ed esportata, senza mai chiedersi «a quale anello si riferisce?» o «dove lo cambio?».

## 3. Che cosa succede oggi

Percorso provato a 1440×900, browser pulito, marchio Bettona caricato. «Pressioni» comprende i cambi di sezione.

| Compito                                   | Pressioni oggi | Cambi di sezione | Fogli aperti | Obiettivo                 |
| ----------------------------------------- | -------------- | ---------------- | ------------ | ------------------------- |
| Cambiare la curva di un anello, Tracciati | 5              | 1                | 1            | 2, nessun cambio o foglio |
| Lo stesso, da Anelli                      | 4              | 0                | 1            | 2, nessun foglio          |
| Aggiungere un anello da Anelli            | 5              | 2                | 1            | 2, nessun cambio o foglio |
| Modificare i punti di una curva in uso    | 2              | 0                | 1            | 2                         |
| Marchio pronto → PNG                      | 2              | 1                | 0            | 2                         |
| Marchio pronto → vederlo muoversi         | 2              | 1                | 0            | 2                         |

Comandi in vista all'arrivo: Tracciati 37, Anelli 45, Composizione 29, **Animazione 81** (89 in tutto).

**Misurato con Marchio** (PR 2): cambiare la curva di un anello 2 pressioni, aggiungere un anello 2, aprire i punti di una curva in uso 2; nessun cambio di sezione, nessun foglio. Comandi in vista: 43 all'arrivo, 39 con un anello scelto. All'arrivo sono quasi quanti prima: restano tutti i valori e i colori del marchio, mentre Tracciati non c'è più.

### Tracciati: perché non si capisce a quale anello si riferisce

- L'elenco dice solo «×1»: quante volte la curva è usata, non da chi.
- «×1» vale sia per la forma di partenza sia per quella di arrivo. Delle otto curve del marchio Bettona, quattro sono forme di arrivo: a marchio fermo non si vedono.
- L'anello compare solo a destra, in una riga di testo, dopo aver scelto la curva. L'ordine è al contrario di come si ragiona.
- «Usa questa curva» chiede l'anello alla fine, in un foglio laterale. Anelli fa la stessa cosa nell'ordine giusto: due posti, due metodi.

### Curve 9, 10 e 11: che cos'è il tratteggio

È un'anteprima: «se la usi, diventa un nuovo anello esterno». Compare per ogni curva che il marchio non usa. La nota c'è, ma sotto il disegno, e il contorno tratteggiato non somiglia a un anello pieno. Le tre curve sono due varianti (della 1 e della 3) e il vecchio arco iniziale: nessuna serve al marchio Bettona.

### Animazione: perché confonde

Sette cause, dalla più pesante.

1. **Ogni valore è in due posti.** «Anello 1 · Miscela» è un cursore nel pannello e una traccia nella timeline, e così per quattro anelli. Durante la riproduzione si muovono tutti e due: non si capisce chi comanda.
2. **Il cursore fa due cose diverse.** Se il valore è nella timeline, spostarlo aggiunge un keyframe senza dirlo (provato: da 8 a 9).
3. **Tempo e musica sono mescolati.** La pagina comincia da «Sorgente audio» anche quando nessun effetto usa l'audio. Accendere Onda o Zone sospende il Morph: le quattro tracce restano lì, spente.
4. **La timeline non mostra il movimento.** Quattro righe uguali, due rombi agli estremi e in mezzo niente: non si legge che cosa cambia né quanto.
5. **La barra mescola cose di natura diversa**, tutte con lo stesso peso: riprodurre, durata, fps, aggiungere, ripetere, tipo di vista, zoom. Due righe prima della prima traccia.
6. **L'occhio va altrove.** Tre blocchi neri (Demo, Riproduci, Tracce) e otto maniglie arancioni. La Tela è di 450 px: meno di un terzo della larghezza.
7. **Due ingressi per la stessa azione.** Il cronometro accanto al cursore e «Anima parametro»; il secondo elenca anche voci non disponibili.

La sensazione è corretta: non manca ordine grafico, manca **un posto solo per ogni cosa**.

### Info

Ripete in due riquadri ciò che le sezioni mostrano già, con un anello che non è il marchio e che gira senza sosta (T5). Nessuna notizia sul progetto.

## 4. Direzione

**Il designer sceglie prima la cosa, poi ciò che le fa.** L'anello prima della curva; il movimento prima del keyframe. Il pannello mostra solo i comandi della cosa scelta, e l'immagine risponde subito.

Quattro regole, per ogni schermata:

1. **Un valore, un posto.** Se sta nella timeline, il pannello lo dice e ci porta; non lo ripete.
2. **Scegliere è applicare.** Premere una curva la mette nell'anello. Niente «Usa», niente «Applica»: si torna indietro con Annulla.
3. **Pochi comandi, subito.** All'arrivo solo quelli che si usano ogni volta; il resto sotto «Altro», sempre nello stesso punto.
4. **Il marchio cresce.** Lo spazio liberato va all'immagine, senza il limite di 600 px (F1). Su computer il pannello passa da 448 a circa 360 px; la misura esatta si decide provando le righe degli anelli, in italiano e in inglese. `DESIGN.md` si aggiorna con lei.

L'aspetto resta quello di `DESIGN.md`. Le decisioni di dicembre restano: partenza vuota con due porte, curve come simboli, sfondo indipendente, tre layout. Cambia solo il numero delle sezioni.

## 5. Le schermate

### 5.1 Marchio

```text
┌ Marchio │ Composizione │ Animazione ┬──────── ↶ ↷  Varianti · 3  Info ┐
│ Su cosa lavori                      │        ┌───────────────┐
│ ○ Tutto il marchio                  │        │               │
│ ○ Anello 1  ~ Curva 2        ■  ⋯   │        │    marchio    │
│ ● Anello 2  ~ Curva 4        ■  ⋯   │        │    grande,    │
│ ○ Anello 3  ~ Curva 6        ■  ⋯   │        │   anello 2    │
│ ○ Anello 4  ~ Curva 8        ■  ⋯   │        │  in evidenza  │
│ + Aggiungi anello                   │        │               │
│─────────────────────────────────────│        └───────────────┘
│ Curva di Anello 2     [Modifica]    │
│ [1][2][3][4]                        │
│ [5][6][7][8]                        │
│ Le tue: [..][..]  + Crea  ↑ SVG     │
│─────────────────────────────────────│
│ Altezza · Copie · Spaziatura        │
│ Colore                              │
└─────────────────────────────────────┘
```

- **Su cosa lavori.** Un elenco sempre aperto, non un menù a tendina: mostra insieme anello, curva e colore, e costa una pressione in meno. Si può scegliere l'anello anche premendolo nel marchio. Vale per quanti anelli ci sono, non solo quattro.
- **Tutto il marchio.** Sotto compaiono i valori comuni (Copie, Raggio base, Spaziatura, Altezza), gli schemi di colore, «Carica marchio Bettona» e «Svuota». Le eccezioni funzionano come oggi.
- **Curva di Anello 2.** Ogni riquadro mostra **l'anello che la curva produce**, non solo la linea: così 1, 5 e 7 si distinguono (F13). La curva in uso è segnata; quelle di altri anelli dicono quali, per nome. Passare sopra o mettere il fuoco fa vedere il risultato nel marchio; premere la applica.
- **Forma di arrivo.** Si sceglie solo in Animazione. Qui una riga dice: «In Animazione diventa Curva 3».
- **Modifica.** L'editor prende il posto del pannello, accanto al marchio grande, e si allarga con lo spazio (F10). Una curva di base viene copiata alla prima modifica, come oggi. Se la curva serve anche altri anelli, lo dice prima di toccarla e offre «Rendi indipendente».
- **Aggiungi anello.** Crea la riga «Nuovo anello» e mostra le curve. L'anello nasce alla scelta della curva, resta scelto e viene portato in vista (F17). Il contorno tratteggiato sparisce.
- **Le tue curve.** Rinomina, duplica ed elimina nel menù di ogni curva. «Crea» e «SVG» applicano la curva nuova all'anello scelto; senza anelli, fanno il primo.
- **Marchio vuoto.** Le due porte di oggi, nella stessa pagina: scegli una curva, oppure parti dal marchio Bettona.
- **Telefono.** Il pannello resta sotto e il marchio sopra, sempre in vista anche mentre si modifica (F11). «Su cosa lavori» diventa una fila che scorre di lato.

### 5.2 Varianti

Un pulsante nella barra in alto, uguale in ogni sezione, perché una variante conserva tutto il lavoro e non solo il marchio. Apre un foglio con due parti.

- **Proponi varianti.** Sei marchi nati da quello attuale, con lo stesso numero di anelli. Tre scelte dicono che cosa può cambiare: **Curve**, **Misure**, **Colori**. Premerne uno lo mette al posto del marchio; «Altre sei» ne fa di nuove; Annulla torna al punto di partenza. Il caso agisce solo quando lo si chiede.
- **Salvate.** «Salva questa» conserva **tutto il lavoro** in quel momento: marchio, curve, Tela, layout, animazione. Ogni variante ha un'immagine, un nome, Apri, Duplica, Elimina. Aprirne una si può annullare.
- **File di progetto.** «Scarica» e «Apri file» portano il lavoro attuale o una variante su un altro computer (F2), e sono la copia di sicurezza che oggi manca (F3). La canzone non è compresa, e l'app lo dice.

I limiti delle proposte (quanto possono variare altezza, copie e spaziatura) vanno provati a occhio dal designer: un marchio proposto deve restare leggibile come Bettona.

### 5.3 Composizione

Stessa struttura, meno voci in vista. All'arrivo: Formato, Modo con il suo cursore principale, colore di sfondo, Esporta. La misura è scritta una volta sola, accanto a Esporta (F32). Il resto va sotto «Altro».

### 5.4 Animazione

All'arrivo:

```text
┌ Marchio │ Composizione │ Animazione ┐
│ Cosa muove il marchio               │      ┌─────────────────┐
│ [■ Tempo ]  [ Musica ]              │      │                 │
│                                     │      │      Tela       │
│ Cosa si muove                       │      │     grande      │
│ ☑ Forme                             │      │                 │
│   Anello 1   ◍ → ◍                  │      │                 │
│   Anello 2   ◍ → ◍                  │      └─────────────────┘
│   Anello 3   ◍ → ◍                  │
│   Anello 4   ◍ → ◍                  │ ▶ Riproduci  0:00 ━━●━━━━ 3 s
│ ☐ Rotazione                         │ ☑ Ripeti  ☐ Andata-ritorno
│ > Altro                             │
│─────────────────────────────────────│
│ [Esporta video]                     │            Timeline · 4 tracce ▴
└─────────────────────────────────────┘
```

Con la timeline aperta:

```text
│ ▶ Riproduci  0:00 / 3 s   ☑ Ripeti  ☐ Andata-ritorno    Timeline ▾ │
│                                                        − 100% +    │
│                   0s           1s           2s           3s        │
│ > Forme · 4 anelli ◆╌╌╌──────────────────────────────╌╌◆           │
│   Rotazione        ◆───────────◆╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌◆           │
│ Keyframe: Tempo [0:01]  Valore [90°]  Curva [morbida]  Elimina     │
```

- **Tempo o Musica.** Con Tempo si vede l'elenco «Cosa si muove». Con Musica si vedono la sorgente e gli effetti audio. Chi vuole tutti e due accende «Muovi anche le forme» in Musica: è la scelta che oggi sta nell'avviso «sospeso».
- **Un lavoro già salvato si apre uguale.** La scelta si ricava dagli effetti che sono accesi: se l'audio agisce è Musica, altrimenti Tempo. Passare dall'uno all'altro ricorda gli effetti che erano accesi.
- **Cosa si muove.** Un elenco da spuntare, ed è l'unico ingresso: sostituisce il cronometro e «Anima parametro». La spunta crea il movimento, e si vede subito; toglierla lo ferma e conserva i suoi keyframe. In vista Forme e Rotazione; sotto «Altro» ciò che il layout permette di animare. Una voce che adesso non avrebbe effetto non compare.
- **Rotazione.** Novità: gira il marchio in Singolo, le tessere in Pattern, l'insieme nel Caleidoscopio. Con la spunta fa un giro intero nella durata, così il video si ripete senza salti; il resto si cambia nella timeline. In Singolo l'angolo si sceglie anche da fermo, in Composizione (F30). I lavori salvati restano a 0°.
- **Forme.** Per ogni anello, partenza e arrivo: si preme l'arrivo per cambiarlo. Il cursore «Miscela» c'è solo per un anello **senza** traccia; con la traccia il valore si cambia nella timeline, e nessun keyframe nasce di nascosto.
- **Barra sempre presente, timeline chiusa all'inizio.** La Tela passa da 450 px a circa 700 a 1440×900. Aperta o chiusa, resta come la si è lasciata.
- **Tracce che si leggono.** Ogni riga disegna il valore nel tempo. Le tracce uguali di più anelli stanno in una riga sola, «Forme · 4 anelli», che si apre nelle singole. Se sono diverse, la riga chiusa lo dice e non si modifica in blocco.
- **Maniglie di ritaglio** solo sulla riga scelta o sotto il puntatore.
- **Campi scritti** per tempo del keyframe, inizio e fine della traccia (T2, T12).
- **fps** va in «Esporta video», dove conta. Il Grafico si apre dalla traccia.
- **Zone audio** non rimpicciolisce più il marchio di nascosto (F35).
- **Telefono.** La barra resta in vista; la timeline si apre a tutta larghezza. Il menù che usciva dallo schermo (T1) non c'è più.

### 5.5 Info

Pagina di lettura, rifatta. A sinistra il marchio **del designer** (o Bettona se è vuoto), fermo e alto quanto la finestra; a destra una colonna di testo, senza riquadri. Sul telefono il marchio sta in cima.

1. Nome e una frase.
2. **Obiettivo**
3. **Il progetto:** che cos'è Bettona, perché un marchio che si genera.
4. **Scorciatoie** da tastiera (F5).
5. **Crediti**
6. **Contatti e licenza**

Le parti 2, 3, 5 e 6 aspettano i testi: finché mancano **non si vedono**, niente segnaposto. All'inizio la pagina ha 1 e 4. «Indietro» torna alla sezione da cui si veniva (F6).

### 5.6 Otto curve di base

Restano le prime otto: partenza e arrivo dei quattro anelli Bettona. Le curve 9, 10 e 11 escono dall'elenco. Chi ha un marchio che ne usa una non vede cambiare niente: al caricamento quella curva passa tra le curve personalizzate, con il suo nome, e da lì si può anche modificare. Lo stesso per i lavori vecchi che partivano dall'arco iniziale.

## 6. Che cosa non cambia

- I dati salvati si aprono e danno la stessa immagine e lo stesso movimento. Varianti e preferenze sono dati **in più**.
- I file esportati: PNG, SVG e video, misure e nomi.
- Stile, parole di `CONTEXT.md` (che riceve «Marchio» come sezione e «Variante»), italiano e inglese, WCAG 2.2 AA.
- Annulla ovunque, nessuna finestra di conferma.
- I vecchi indirizzi: `/paths` porta a Marchio.

**Fuori da questa proposta:** versione per chi non è designer, nuovi layout, coppie di colori pronte, punti in più nelle curve (F9), misura libera (F28), dimensione e spaziatura animate (il resto di F41).

## 7. Stati da coprire

| Caso                                         | Comportamento                                         |
| -------------------------------------------- | ----------------------------------------------------- |
| Nessun anello                                | Due porte in Marchio; le altre sezioni ci rimandano   |
| Un anello; più di dieci                      | Elenco che scorre, curve sempre raggiungibili         |
| Curva con altro numero di punti              | L'arrivo viene tolto: avviso con Annulla, come oggi   |
| Curva usata da più anelli                    | Detto prima della modifica                            |
| Anello senza forma di arrivo                 | «+ Scegli l'arrivo» nella sua riga                    |
| Musica senza permesso o senza file           | Il motivo e il pulsante per rimediare, nella sorgente |
| Spazio del browser pieno                     | La variante non si salva: lo dice e offre «Scarica»   |
| File di progetto rovinato o non riconosciuto | Il lavoro attuale resta com'è; una frase dice perché  |
| Video in registrazione                       | Comandi bloccati, come oggi                           |

## 8. Ordine dei lavori

Ogni riga è una PR, usabile da sola.

| #   | PR                        | Contiene                                                                        | Voci della critica chiuse             |
| --- | ------------------------- | ------------------------------------------------------------------------------- | ------------------------------------- |
| 1   | Otto curve                | 5.6                                                                             | —                                     |
| 2   | Marchio: anello e curva   | Sezione unica, elenco, scelta che applica, marchio che cresce, pannello stretto | F1, F11, F13, F15, F17, F19, F24, T17 |
| 3   | Marchio: editor           | Editor accanto al marchio, le tue curve                                         | F10, T6, T10                          |
| 4   | Rotazione                 | In Singolo da ferma; animata nei tre layout                                     | F30, parte di F41                     |
| 5   | Animazione: un posto solo | Tempo o Musica, «Cosa si muove», barra, timeline chiusa                         | F35, F38, F42, T1                     |
| 6   | Animazione: timeline      | Righe che si leggono, gruppi, campi scritti                                     | F39, T2, T12, T16, T18                |
| 7   | Varianti salvate e file   | Pulsante in alto, salva, apri, scarica                                          | F2, F3                                |
| 8   | Proponi varianti          | Proposte dal marchio attuale                                                    | —                                     |
| 9   | Info                      | 5.5                                                                             | F5, F6, T5                            |
| 10  | Composizione essenziale   | 5.3                                                                             | F32                                   |

La PR «Marchio in vista» della critica viene assorbita, tranne F18 (la linea mentre si trascina un anello), che entra nella 2. «Memoria e velocità» resta a sé e può andare in qualsiasi momento. Le voci non elencate qui si riprendono alla fine, su ciò che resta.

## 9. Come si misura

- I numeri della tabella al punto 3, ricontati nello stesso modo.
- Animazione: al massimo **35** comandi in vista all'arrivo, da 81.
- Nessun valore modificabile in due posti nella stessa schermata.
- Due o tre designer che non conoscono l'app, senza aiuto: cambiare la curva di Anello 3, farlo muovere, esportare.

## 10. Scelte

Vale la proposta di ogni riga, se non si dice altro.

1. **Elenco degli anelli invece del menù a tendina.** Proposta: elenco.
2. **Che cosa conserva una variante salvata.** Proposta: tutto il lavoro, non solo il marchio.
3. **Nome della sezione.** Proposta: «Marchio» (Mark).
4. **Testi di Info.** Servono da chi guida il progetto: obiettivo, storia, crediti, contatti, licenza.
