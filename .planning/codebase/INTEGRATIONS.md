# Integrations

**Analysis date:** 2026-12-28

No server, no account, no analytics, no external call: nothing a person makes leaves the browser. What the app depends on is the browser itself.

## Saved data (`localStorage`)

| Key                      | Version | Holds                                                 |
| ------------------------ | ------- | ----------------------------------------------------- |
| `composition`            | 4       | rings, palettes, radius, spacing, height, copies      |
| `path-library`           | 2       | every curve, base ones included                       |
| `color-mode`             | 2       | colour scheme and active palette                      |
| `canvas-format`          | 2       | the Tela (the name is older than the thing)           |
| `bettona-layout`         | 3       | Singolo, Pattern, Caleidoscopio                       |
| `bettona-kaleidoscope`   | 1       | the kaleidoscope's settings                           |
| `composition-background` | 1       | background colour, and whether files include it       |
| `bettona-keyframes`      | 1       | the timeline's tracks                                 |
| `bettona-animation`      | 1       | effects, duration, loop, source, video format         |
| `composition-ui`         | 2       | no longer read or written: which ring cards were open |
| `PARAGLIDE_LOCALE`       |         | language, plain text                                  |
| `bettona-backup:…`       |         | the raw value of a key before the app converted it    |

**Base curves are saved too.** At load, one that is missing comes back from `builtin-curves.ts`, but a saved one is kept as it is: correcting a shape in the code does not reach who already has a library. That needs a new version and a migration.

Songs are not saved: after a reload the page asks for the file by name.

**Two fields only old saves have:** `composition.aspectRatio` and `bettona-kaleidoscope`'s `enabled`. The Tela and the Layout take their first value from there. Do not remove them from the code: a project last opened before December 2026 would lose its format or its kaleidoscope.

## Browser features

| Feature                         | Used for                           | When it is missing                                                                    |
| ------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------- |
| Web Audio                       | song, microphone                   | Demo still works                                                                      |
| `getUserMedia`                  | microphone                         | a message says why: refused, no microphone, in use                                    |
| `MediaRecorder` + canvas stream | video                              | the export says this browser cannot; MP4 is offered only where the browser records it |
| `storage` event                 | other tabs                         | the last tab to write wins                                                            |
| View Transitions                | the sliding pill in the navigation | pages change without it                                                               |

## Files

- **In:** SVG (`svg-import.ts`: the first path with a single contour is taken; crop masks, hidden shapes and a page-size background are skipped), any audio the browser decodes.
- **Out:** PNG, SVG, MP4 or WebM, as downloads.

## Publishing

`.github/workflows/deploy.yml` runs types and tests at every push, on any branch (see [TESTING](TESTING.md)). On `main`, if all of them pass, it publishes to GitHub Pages the site built with `BASE_PATH=/<repository name>`. No secrets are needed; the `github-pages` environment accepts `main` only.
