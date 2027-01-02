# Structure

**Analysis date:** 2027-01-02

```
messages/                 it.json and en.json: every text of the app
docs/adr/                 decisions, numbered
docs/superpowers/         specs and plans, by date
src/
├── lib/
│   ├── types.ts          the shared types: Path, Ring, Composition…
│   ├── actions/          draggable: the life of a pointer drag; grid-keys: the arrows in a grid; judge-colors: while a colour is chosen no ring fades
│   ├── animation/        keyframe math, timeline geometry (pure)
│   ├── color/            colour schemes applied to rings (pure)
│   ├── components/       everything on screen, and the presenter
│   ├── export/           files: PNG and SVG, video (recorder, MP4 lengths), names, saving
│   ├── geometry/         shapes, layouts, formats (no state)
│   ├── state/            stores, history, animation, curves
│   │   └── animation-drivers/   audio source, wave, zones, demo, runtime
│   ├── shadcn/           vendored interface pieces: do not edit by hand (`ui/sidebar` is unused: see AppShell)
│   └── paraglide/        generated from messages/, not in git
└── routes/
    ├── paths/            only sends to editor: it was a section
    ├── (app)/            editor (Marchio), composition, animate + their shared layout
    └── about/
```

## Where things are

**Around every section:** `AppShell` (header, content, and the panel that is beside or below), `AppHeader`, `RecordingStatus` (in the header while a video is recorded), `SidebarNav` (the three tabs), `Toaster`, `OutdatedTabNotice`.

**A section's panel** is its page plus these components:

| Section      | Page                             | Main components                                                                                                                                                           |
| ------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marchio      | `(app)/editor/+page.svelte`      | `WorkList` (`RingRow`); for a ring `CurveChooser` (`CurveTile`, `CurveMenu`), `RingValues`, `CurveEditorPanel`; for the whole mark `MarkSection`, `ColorsSection`         |
| Composizione | `(app)/composition/+page.svelte` | `CanvasSection`, `BackgroundSection`, `LayoutModeSwitch`, `SinglePanel`, `PatternPanel`, `KaleidoscopePanel`, `ExportSection`                                             |
| Animazione   | `(app)/animate/+page.svelte`     | `EffectsSection` with its cards (`MorphCard`, `AudioBarsCard`, `AudioZonesCard`), `AudioSourceSection`, `KaleidoscopeAudioSection`, `ExportVideoSection`, `TimelinePanel` |

**Controls used in many places:** `SliderField` (slider and typed value), `AnimatableSlider` (the same, with a keyframe stopwatch), `InheritableControl` and `InheritableColor` (a ring's exception and its way back).

**Curves and rings** (`src/lib/state/`):

- `path-library.ts`: the library. `builtin-curves.ts`: the eight base curves, and the three that were (`RETIRED_CURVES`), kept for the works that use them.
- `composition.ts`: rings, palettes, colour scheme. `composition-persistence.svelte.ts`: how they are saved, and every old format.
- `curve-links.ts`: which ring uses which curve, and what a change to a curve does. `curve-actions.ts`: the same, with notices. `import-curve.ts`: a curve from an SVG file.
- `selection.svelte.ts`: what Marchio works on, and the curve that is tried. `mark-scene.ts`: the mark to show for them.
- `ring-curves.ts`, `ring-label.ts`, `ring-exceptions.ts`: a ring resolved, named, and compared with the mark.

**Colours of the interface:** the tokens of `src/routes/layout.css`, and for what a canvas draws the same values in `src/lib/color/canvas-colors.ts`. Nowhere else.

**Files** (`src/lib/export/`): `export-still.ts` (PNG and SVG), `export-video.ts`, `file-name.ts` (what every file is called), `save-file.ts` (the only place that starts a download).

**Other stores:** `tela.svelte.ts`, `layout.svelte.ts`, `background.svelte.ts`, `kaleidoscope.svelte.ts`, `keyframes.svelte.ts`, `animation.svelte.ts`. Not saved: `selection.svelte.ts`, `toasts.svelte.ts`, `export-status.svelte.ts`, `screen.svelte.ts` (whether the screen counts as a phone, whether less movement is asked for).

## Where to add things

- **A text:** in both files of `messages/`, same key, same place. A key nobody uses fails a test.
- **A saved setting:** a field in its store plus a line in that store's `normalize`. A change of meaning needs a new `version` and a migration.
- **An animatable setting:** an entry in `kaleidoscope-params.ts` or a builder in `animatable-params.ts`. The timeline shows it by itself.
- **An audio effect:** a driver in `animation-drivers/`; in `animation.svelte.ts` a line in `LAYER_KIND` and `runtime.registerDriver` (without it the effect does nothing, and nothing says so); what each view shows of it in `poseFor` (presenter); a card in `EffectsSection`.
- **A test:** beside the file it tests (see [TESTING](TESTING.md)).
