# Concerns

**Analysis date:** 2026-12-29. What is known to be wrong or fragile, the things a person notices first. When one is fixed, delete its line.

## A person can notice

- **Safari: the song in a video starts late,** about half a second (measured on the WebKit engine: 0.46 to 0.55 s; Chrome 0.07 s). Probably the `<audio>` element's own delay; playing the song with an `AudioBufferSourceNode` should avoid it. `audio-source.ts`. The file is also 0.1 to 0.3 s longer than the timeline.
- **Firefox: the video export has never been tried.** `video-recorder.ts` has a branch for it.
- **The arrows of the number fields were never tried in Safari and Firefox:** `SliderField.svelte` tells them from typing by the `inputType` of the event, and takes `change` too in case a browser sends them another way.
- **A trimmed track gives no value before its start,** so the setting keeps the last one it had: two exports in a row can begin differently. `keyframes.ts`, `sampleTrack`.
- **In a hidden tab the song goes on** past the end of the timeline or of its region, until the tab comes back: frames stop there, sound does not.
- **A WebM can still lose its last frames** on a computer that takes more than about 40 ms to encode one: the wait before the stop is 0.4 s (`WIND_DOWN_MS`, `video-recorder.ts`), and up to 9 frames were seen behind.
- **WebM: a microphone lost in the first instants** of a recording (seen at 0.04 s) can leave a file of 110 bytes, saved as if it were good. MP4 does not do it. `video-recorder.ts`.
- **Zone audio near full bass** can push a tip past the square the geometry reserves. At the edge of the tela it is cut. Not at the starting intensity. `bend.ts`.
- **A closed curve is drawn open in a ring:** from its first point to its last, without the edge that closes it. Drawing it would change every mark already made with a closed shape. `bend.ts`, `getSegments`.
- **A morph between two curves of different scale does not pass through the middle:** it mixes their raw coordinates, so with an arrival twice as large a point that should be half way is at a third. Edits no longer cause it, but an imported curve, or one edited before 2026-12-29, can have another scale. Fixing it would change the animation of saved marks. `path-morph.ts`.
- **Accessibility:** Sizes for a finger are checked in an emulated one: no real phone or tablet has been tried. A trim at the end of a track has a target of 18 px, and a keyframe on that end one of 18 px with a mouse and 28 with a finger: there is no room beside them. No screen reader has been tried yet: names, roles and order are checked by tests in Chromium only. During playback the sliders of the playhead and of the song change value all the time, which a screen reader may read aloud if one of them has the focus.

## Data

- **An older build opened after a newer one** (a stale cache, another copy at the same address) rewrites newer data in its own version; only the backup keeps the rest. While a tab is open this is handled (`supersede`); at load it is not. `createPersisted` should treat a newer version as untouchable there too.
- **Undo and other tabs:** undoing an edit to a track that another tab deleted brings the track back.

## Speed and memory

- Each SVG export leaves an empty paper.js scope behind, and so do the previews and the kaleidoscope's tile: small, freed at reload.
- Every change of the ring under the pointer redraws the whole mark, and every frame of playback rebuilds every ring. Fine at today's sizes; the first place to look if a large mark feels slow.
- If `MediaRecorder` throws at start, the canvas track stays open until reload.

## Size

- `animation.svelte.ts` (about 880 lines) stays one module on purpose: [ADR 0002](../../docs/adr/0002-animation-state-stays-one-module.md).
- `preview-presenter.svelte.ts`, `TimelinePanel.svelte`, `audio-source.ts` and `CurveEditor.svelte` are around 500 lines each. The points editor is one function that draws and handles the drags; its frame is apart, in `editor-frame.ts`.

## Process

- **The e2e do not try the site as it is published:** they make their own build, without `BASE_PATH`, because their addresses start with `/`. What breaks only under `/logo-bettona/` is found by looking at the live site.
- **Every fresh build downloads two inlang plugins** from a CDN, at `@latest` (`project.inlang/settings.json`): a bad day there, or a bad release, stops the tests and the publication.
- **Some components of the library were edited by hand** (`src/lib/shadcn/ui/`: `button`, `input`, `slider`, `dropdown-menu`, `sheet`), for the corners, edges and thumb of `DESIGN.md`, the unit that a slider says, the word of the cross that closes a sheet, the room beside it and the width of a sheet on a phone. Adding them again with the shadcn command puts the old look and the English "Close" back; `look.e2e.ts` and `names.e2e.ts` fail if it happens.
- **About 250 old lint errors** since ESLint 10. New code should add none; the lint is not a gate until they are gone.
- `.cursor/` holds tools of another assistant: about 320 files, unrelated to the app.

## Parked

- **Dati** (`dataSeries`): the driver and its settings exist, the interface says "In arrivo", nothing runs it.
