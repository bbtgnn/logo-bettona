# Architecture

**Analysis date:** 2027-01-02

A client-only SvelteKit app. State lives in reactive objects saved in the browser; one presenter turns that state into pictures, on screen and in every file. Words in **bold** are defined in [`CONTEXT.md`](../../CONTEXT.md).

## Layers

| Layer      | Where                                                       | Uses                                                                       |
| ---------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Pages      | `src/routes/`                                               | components, state                                                          |
| Components | `src/lib/components/`                                       | state, and geometry for their own previews and limits                      |
| Presenter  | `src/lib/components/preview-presenter.svelte.ts`            | state and geometry: the canvas and every exported picture come from here   |
| Export     | `src/lib/export/`                                           | presenter, animation, recorder                                             |
| State      | `src/lib/state/`                                            | geometry's pure functions, and the list of video formats; never components |
| Geometry   | `src/lib/geometry/`, `src/lib/animation/`, `src/lib/color/` | types only: no library, no saved data, no interface                        |

## Saved state

Every store that survives a reload is made by `createPersisted` (`persisted.svelte.ts`): a `$state` object inside a versioned envelope, `{"$version": n, "data": …}`.

- **Loading:** `migrations` upgrade old versions, then `normalize` makes any data valid. The raw value is copied to `bettona-backup:<key>:v<n>` before an automatic rewrite.
- **Writing:** an effect writes on change. `holdWritesWhile` pauses all writes during playback; hidden or closed pages flush.
- **Order:** `savedAfter` makes `composition` always written after `path-library` ([ADR 0006](../../docs/adr/0006-shapes-live-in-the-library.md)).
- **Opening:** the playhead is not saved, the values its keyframes applied are. `animation.svelte.ts` puts them back to the first frame at load, inside `asLoaded`: that counts as already saved, so opening the app writes nothing.
- **Other tabs:** their writes are applied live, except for `bettona-animation`. Data from a newer version stops this tab from saving that store (`savedData.outdated`, shown by `OutdatedTabNotice.svelte`).
- **Undo:** stores join `history.svelte.ts`, which compares JSON snapshots. Left out: in `bettona-animation` the audio source and the song's name. Changes settle into a step after 400 ms or at the end of a drag. `withoutHistory` is for changes the app makes on its own; `suspendHistoryWhile` covers playback and video recording.

## From state to picture

1. `drawableComposition()` (`curve-links.ts`) joins **Rings**, **Curves**, heights and colours into a `DrawableComposition`.
2. The presenter chooses a view per section: `mark` (Marchio: the plain mark, with the ring in use in evidence and the curve that is tried in its place: `mark-scene.ts`), `layout` (Composizione: still), `animation` (Animazione: with audio effects). `poseFor` says what each view leaves out.
3. `createRenderPipeline().render()` draws the rings with paper.js. Per ring: `composeRingTemplate` (morph, then wave, in template space), then `buildRingPath` (bend to polar space, then zones; [ADR 0001](../../docs/adr/0001-zone-deformation-lives-in-polar-space.md)).
4. The **Layout** follows: `placement` for Singolo; `patternOffsets` + `repeatMark` for Pattern; for Caleidoscopio a square tile drawn off screen and mirrored by `renderKaleidoscopeToCanvas` (`generateKaleidoscopeSVG` for SVG).
5. The **Background** fills the whole Tela, behind the mark. In Caleidoscopio it is painted last, under what is already there (`destination-over`): the preview, the PNG and the SVG have the same colour outside the circle too.

**The wedges of the kaleidoscope overlap a little** (`SEAM_OVERLAP`, a part of the longer side): two that only touch show a line of what is behind them. In the SVG each wedge also has an opacity of 0.9999, which makes a program draw it whole before cutting it.

The visible canvas has one writer at a time: a reactive effect for Singolo and Pattern, a frame loop for the kaleidoscope.

## Files

All are drawn off screen, at the size of the **Tela**, never copied from the visible canvas. The presenter makes the picture (`pngFile`, `svgFile`), and answers null when it cannot; `exportStill` and `exportVideo` ask for it, save it with `saveFile`, and say in a notice how it went. `exportFileName` gives the name: a mark, the layout, the size, in the language of the app (`marchio-pattern-a3-600dpi.png`).

- **PNG:** `telaPixelSize()`: screen pixels, or the sheet at its resolution. A large sheet keeps the page busy: `exportStatus.preparing` is on screen first.
- **SVG:** `telaSvgSize()`: px, or mm for Stampa. The drawing is cut at the edges (`clipToView`). Shapes are cited with `xlink:href`, the form that older drawing programs read too.
- **Video:** `exportVideo()` plays one whole turn (`playTurn`) and records it in real time. `videoSurface` draws each frame at `telaVideoSize()`; `recordCanvas` turns them into MP4 or WebM; `fixTrackDurations` corrects the lengths Chrome writes in an MP4. A hidden page pauses both.

## Time

One clock, in `animation.svelte.ts` ([ADR 0002](../../docs/adr/0002-animation-state-stays-one-module.md)). Each `tick`:

1. advances `logicalElapsedMs` and turns it into `progress` (0 to 1; Loop and Andata-ritorno included);
2. runs the active drivers (`animation-drivers/runtime.ts`): they write `ring.wave` and `ring.zoneDrive`, which are never saved;
3. applies every keyframe **Track** at `progress` (`applyKeyframes`), which writes the real settings;
4. keeps the song inside its region and stops at the end, or hands the frame to the video.

**The song keeps its own time,** on an `<audio>` element. Playback starts it, pauses it and sends it back to the start of its region; moving the playhead leaves it where it is. Demo reads `performance.now()`.

Every slider that can be animated is an `AnimatableParam` with a stable id (`kaleidoscope.scale`, `ring.<id>.morphT`): the same `get`/`set` pair serves slider, keyframes and timeline.

## Audio

`audio-source.ts` owns one `AudioContext` and one analyser, fed by the microphone (silent) or the song (audible). `reduceToBands` feeds Onda audio, `reduceToZones` feeds Zone audio; Demo needs no audio at all. Playback ends with the song when an audio effect is on, with the timeline otherwise.

## Pages

`/` goes to `/editor`, and so does `/paths`, the address of a section that is no more. `/editor`, `/composition` and `/animate` share `(app)/+layout.svelte`: panel, canvas, and the timeline on `/animate`. `/about` stands alone. Changing language redraws the page (`{#key currentLocale()}`) and keeps the state.

**Every section is an `AppShell`:** header, content, and a panel with the section's controls. The panel is beside the content: 40 % of the window, from 320 to 360 px. On a **phone** it comes from below, over 55 % of the height, and the content scrolls above it. "Phone" means one thing everywhere: narrower than 48rem and upright, **or** narrower than 40rem whatever its height, `phone:` in CSS and `phone.current` in code (`state/screen.svelte.ts`). A phone lying down has the panel beside the mark, when there is room for both; a desktop window at 400 % zoom counts as a phone.

- **The panel is never destroyed.** Closed, it is moved out of the window and made `inert`: Tab skips it, and what is open, chosen or scrolled in it is there when it comes back. Only CSS places it, so turning the phone loses nothing either.
- **What is fixed to the window** follows two CSS variables: `--strip`, the height of the notice about an outdated tab (set on the body by `OutdatedTabNotice`), and `--panel-room`, the width of the open panel beside the content (`layout.css`). Notices (`Toaster`) go under the header, over the content.
- **While a video is recorded** the header shows how far it is and the button that stops it (`RecordingStatus`), in place of commands that are locked then.
