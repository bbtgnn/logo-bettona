# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: the expert designer** who works on the Bettona identity. They want full control, organized: no simplification that removes power, no accidental friction, every effect predictable and reversible. For them "usable without help" means coherent names, visible state and no hidden rules, not tutorials.

Situation: long working sessions on a desktop or laptop. The app must also work well on small and touch screens (tablet, phone).

A "lite" version for people who are not designers is parked. Do not design for it here.

## Product Purpose

logo-bettona exists first of all to make variants of the Bettona mark: concentric rings built from curves. The designer explores variants, then takes them out as images for web and social, print sheets, and videos, also driven by music.

Success: the designer gets from a curve to a finished, exported variant alone, can try anything without fear of losing work, and gets a file with exactly the size they chose.

It can also make ring-shaped logos for other brands; that is a side effect, not the goal.

## Positioning

The mark is live, not drawn: curves, rings, colours, layout and motion stay editable and linked. Changing one curve updates every ring that uses it, and the same mark becomes a still, a pattern, a kaleidoscope or an audio-reactive video without leaving the app.

## Operating Context

Three sections, one job each:

- **Marchio** (Mark, `/editor`): first what you work on (the whole mark, a ring, a new ring), then its controls. For a ring: its curve, chosen among the base ones and your own, with the point editor and SVG import; its sizes and colour. The mark decides radius, height, copies, colours; a ring can make an exception.
- **Composizione** (Composition, `/composition`): where the mark becomes an image. Destination (screen or print), background, layout, PNG and SVG export.
- **Animazione** (Animate, `/animate`): how the mark moves. Effects, song or microphone, timeline with keyframes, video export.

The files go on to other tools: SVG to Illustrator, PNG to social and print, video to social and screens.

## Capabilities and Constraints

- Runs entirely in the browser, as a static site: no account, no server. Work is saved in the browser it was made in.
- Undo and Redo everywhere, except while the animation plays or a video records. No confirmation dialogs: an action that removes something shows a notice with Undo.
- Italian and English.
- Terms are fixed in `CONTEXT.md` (Ring, Curve, Exception, Tela, Destination, Layout, Track, Layer). Use them; do not invent synonyms.
- Architecture decisions are in `docs/adr/`. Known defects are in `.planning/codebase/CONCERNS.md`.
- The "Dati" effect is parked on purpose and shown as "In arrivo".

**Closed decisions, not to be reopened** (`docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md`):

The four sections of that document became three on 2027-01-02 (`docs/superpowers/specs/2027-01-02-percorso-intero-design.md`): a curve is chosen where its ring is.

- 1A: the app starts empty, with two doors: choose a curve, or start from the Bettona mark.
- 2A: curves work as symbols; rings are linked to the library.
- 3A: the background is independent of the palette.
- 4A: three layouts: Singolo, Pattern, Caleidoscopio.

**A phone offers the whole tool** (decided 2026-12-30), not a reduced version: the panel comes from below and the mark stays in sight above it. Precise work with a finger on small targets is not there yet (defects 54 and 59 of `docs/reports/2026-12-29-critica-ui-ux.md`).

## Brand Commitments

- Name: logo-bettona.
- The Bettona preset at rest looks like the June 2026 mark: four rings.

## Evidence on Hand

- The Bettona preset, inside the app.
- Live site: <https://bbtgnn.github.io/logo-bettona/>
- No testimonials, usage data or case studies exist. Do not invent any.

## Product Principles

1. **Control, organized.** Never remove power to look simple; put order in it.
2. **Nothing hidden.** If a rule changes the result, the interface says so where it happens.
3. **Everything can be undone.** Exploring must cost nothing.
4. **The mark decides, the ring can make an exception.** Global first, local when needed.
5. **What you see is what you export.** One size, chosen once, followed by every output.

## Accessibility & Inclusion

WCAG 2.2 level AA. Gaps count as real defects.
