# logo-bettona

Uno strumento per disegnare loghi a forma di anello e animarli. Si parte da una curva, la si ripete in cerchio, si compongono più anelli, si scelgono colori e formato; il marchio si può muovere, anche a tempo di musica. Si esporta in PNG, SVG e video.

**L'app:** <https://bbtgnn.github.io/logo-bettona/>

Gira tutta nel browser: nessun account, nessun server. Il lavoro resta salvato nel browser in cui lo fai.

Questo documento è per **designer** (cosa fa) e per **sviluppatori** (com'è fatta).

## Le tre sezioni

| Sezione          | A cosa serve                     | Cosa ci trovi                                                                                                                                                                              |
| ---------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Marchio**      | Dove nasce il marchio            | Scegli un anello e poi la sua curva: una di base o una tua, disegnata o importata da SVG. Raggio, altezza, copie e colori valgono per tutto il marchio; ogni anello può fare **eccezione** |
| **Composizione** | Dove il marchio diventa immagine | Destinazione (Schermo e social, o Stampa), sfondo, layout (Singolo, Pattern, Caleidoscopio). Da qui si esportano PNG e SVG                                                                 |
| **Animazione**   | Come il marchio si muove         | Effetti (Morph, Onda audio, Zone audio), canzone o microfono, timeline con i keyframe. Da qui si esporta il video                                                                          |

Vale in tutta l'app:

- **Una curva sta nella libreria.** Se la modifichi, cambia in tutti gli anelli che la usano. Le curve di base non si modificano: chi le ritocca ne ottiene una copia.
- **Annulla e Ripristina** funzionano ovunque, tranne mentre l'animazione va o un video si registra.
- **La misura finale si sceglie una volta,** in Composizione: PNG, SVG e video la seguono.
- **Italiano e inglese,** dal selettore in alto.

Limiti noti: in Safari la canzone nel video parte con circa mezzo secondo di ritardo; l'effetto "Dati" è in arrivo. L'elenco completo è in [CONCERNS](.planning/codebase/CONCERNS.md).

## Per iniziare

Servono [Bun](https://bun.sh) e, per i test, il Chromium di Playwright.

```sh
bun install
bunx playwright install chromium   # una volta, solo per i test

bun run dev                        # l'app in locale
bun run build                      # il sito, in build/
bun run preview                    # il sito appena costruito, su http://localhost:4173

bun run check                      # tipi
bun run test:unit --run            # test di codice e componenti
bun run test:e2e                   # test dell'app intera
```

Ogni push, su qualunque branch, fa girare i test su GitHub (`.github/workflows/`). Da `main`, se passano tutti, il sito va online su GitHub Pages; se uno fallisce, resta online la versione di prima.

## Com'è fatta

SvelteKit in versione statica, Svelte 5, TypeScript, [paper.js](http://paperjs.org) per la geometria, Tailwind e shadcn-svelte per l'interfaccia.

```
curve + anelli + impostazioni        src/lib/state/        salvati nel browser
        │
        ▼
anelli pronti da disegnare           drawableComposition()
        │
        ▼
geometria                            src/lib/geometry/     morph → onda → curvatura → zone
        │
        ▼
un solo "presentatore"               preview-presenter     disegna canvas, PNG, SVG e fotogrammi del video
```

- **Lo stato** è fatto di oggetti reattivi, uno per argomento (composizione, libreria, tela, layout, sfondo…). Tutti si salvano con lo stesso strumento, `createPersisted`: versioni, conversione dei salvataggi vecchi con copia di riserva, più schede aperte insieme, cronologia di Annulla.
- **La geometria** non conosce né la libreria né l'interfaccia: riceve anelli con le loro forme e disegna.
- **Il tempo** è in `animation.svelte.ts`: un solo orologio per timeline, effetti e fotogrammi del video. La canzone ha un tempo suo: parte, si ferma e ricomincia con l'animazione, ma spostare la testina non la sposta.

## Dove leggere di più

- [`CONTEXT.md`](CONTEXT.md): le parole del progetto e cosa vogliono dire. Da leggere prima di dare un nome a qualcosa.
- [`PRODUCT.md`](PRODUCT.md) e [`DESIGN.md`](DESIGN.md): per chi è l'app e come deve apparire. Da leggere prima di toccare l'interfaccia.
- [`docs/adr/`](docs/adr/): le decisioni di architettura, con le alternative scartate.
- [`.planning/codebase/`](.planning/codebase/ARCHITECTURE.md): la mappa del codice. [Architettura](.planning/codebase/ARCHITECTURE.md), [struttura](.planning/codebase/STRUCTURE.md), [convenzioni](.planning/codebase/CONVENTIONS.md), [test](.planning/codebase/TESTING.md), [tecnologie](.planning/codebase/STACK.md), [servizi del browser](.planning/codebase/INTEGRATIONS.md), [problemi aperti](.planning/codebase/CONCERNS.md).
- [`docs/superpowers/`](docs/superpowers/): specifiche e piani delle funzioni, uno per volta. Il redesign di dicembre 2026 è in [questa specifica](docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md), quello in corso in [questa](docs/superpowers/specs/2027-01-02-percorso-intero-design.md).
