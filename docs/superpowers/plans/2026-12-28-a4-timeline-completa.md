# A4 · Timeline completa Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From the timeline alone a designer can loop the animation, set its duration, animate any parameter (the kaleidoscope's too), and learn why nothing moves.

**Architecture:**

- **The clock stays in `animation.svelte.ts`** (ADR 0002). Loop, return trip and playhead become three ways to read one elapsed time, so changing them never restarts playback.
- **One way to animate and one way to change a parameter,** next to `getAllAnimatableParams()` (ADR 0003): the sidebar's ⏱, the new menu, the timeline and the sliders of Composizione all call the same functions.
- **`TimelinePanel` only shows and asks.** The menu becomes its own component; the rows keep measuring themselves (ADR 0004).

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, bits-ui DropdownMenu (already in `$lib/shadcn/ui/dropdown-menu`), paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#4 Timeline", §7). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → A4 (verification: "Caleidoscopio › Rotazione → traccia + keyframe al punto corrente; Play a vuoto → messaggio").

**Measured before writing this plan** (live site, same code as `main`):

| Steps                                        | Result today                                                                                                                      |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Window 1280 px wide                          | the timeline's bar makes the page 1,404 px wide in Italian, 1,354 in English: language menu and part of the canvas column are cut |
| Clear "Dur", then type 12                    | the field turns to 0.1 as soon as it is empty, then 0.112                                                                         |
| Duration 90 s                                | the seconds on the ruler overlap and cannot be read                                                                               |
| "+" on a track, playhead at 0                | a second keyframe at the same instant                                                                                             |
| Double click half way along a 0 → 1 track    | a keyframe of value 0, not of the value the track has there                                                                       |
| Playhead moved to 70 %, then Play            | starts from 0; after a pause, from where it was paused                                                                            |
| Return trip on, Loop off, an audio effect on | goes back and forth for ever                                                                                                      |
| Play with nothing to animate                 | the clock runs on a still mark; the text talks about "armare un cronometro"                                                       |
| Cost of the open timeline during Play        | 0.16 ms a frame: nothing to optimise                                                                                              |

Read in the code: a slider of Composizione, or of a ring's wave exception, writes straight on a parameter that has keyframes, and the next frame of the timeline overwrites it.

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed.
- **Spec wording:** "Loop", "Andata-ritorno", "Durata", "Tracce", "Grafico", "+ Anima parametro", "Niente da animare."
- **Saved projects look and play as before**; no new saved field, no new version of the saved format.
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`. A key this PR leaves unused is deleted; keys that were already unused stay for Z1.
- **Svelte files** go through `svelte-autofixer` until it reports nothing.
- **Out of scope:** video export (A5, which must know that with Andata-ritorno a whole turn lasts twice the duration); zoom, trims, graph and interpolations stay as they are (spec §7); `handleCompositionChanged` and `.planning/codebase` (Z1).
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **Loop is on in new projects, Andata-ritorno off,** as drawn in the approved wireframe. Projects that have saved animation settings keep Loop off, as they play today. With Loop alone the Bettona mark jumps from arrival to start at every turn; with Andata-ritorno it goes back smoothly.
2. **Loop and Andata-ritorno change on the fly,** without starting mark and song over. Turning Loop off lets the current turn finish. Andata-ritorno without Loop goes and comes back once; Durata is one way.
3. **Riproduci starts from the playhead,** also after moving it in pause. From the end it starts over; Stop goes back to 0.
4. **Durata, current time and fps are always there.** While an audio effect shows, the elapsed time is added next to them. Durata is taken on Enter or on leaving the field; a new duration starts mark and song over, as today.
5. **"+ Anima parametro" lists every parameter by group:** Morph, Caleidoscopio, Onda audio, Zone audio, Onda per anello. Choosing one makes its track, with a keyframe at the playhead that keeps the current value, in one undo step. ⏱ in the sidebar does the same.
6. **A group that would show nothing is grey and says why** ("effetto spento", "solo con il layout Caleidoscopio"). The menu never turns effects on or changes the layout by itself. Tracks of such a group stay in the timeline, faded.
7. **The value of the selected keyframe is edited in the timeline,** with a slider and a field: it is the only place for the kaleidoscope, whose sliders stay in Composizione.
8. **Each track has "×",** which takes it off the timeline with its keyframes, with a notice to undo.
9. **"+" and double click take the value the track has there.** On an instant that already has a keyframe they select it.
10. **A slider of an animated parameter writes the keyframe at the playhead, wherever the slider is,** and says "animato": today, outside Animazione, the change is lost at the next Play.
11. **Riproduci with nothing to animate does not start and says what to do.** With a single keyframe it asks for a second one.
12. **The hidden switch of the kaleidoscope's keyframes goes away.** A project that had it off finds those tracks active, and visible: "×" removes them.
13. **Space presses the button reached with the keyboard,** and plays in every other case. Today it always plays, also with the focus on Stop.

## Review Focus

1. **A song playing while Loop, Andata-ritorno or Durata change, or the playhead is dragged:** the music neither stops nor restarts by itself, except for a new duration; it still ends when it should.
2. **The owner of an animated parameter goes away** with its track, menu or inspector open: ring deleted, arrival shape removed, wave exception off, another layout, undo. No error, no orphan selection, nothing lost on undo.
3. **An animated parameter changed outside Animazione** (Composizione › Caleidoscopio, stopped at 40 %): the keyframe is written at 40 %, and Play shows it.
4. **Whole-number parameters** (Settori, Ripetizioni, Creste): keyframe value, field and canvas agree, and stay within the limits.
5. **Keyboard:** open the menu, enter a group, choose with Space, remove a track: playback does not start by accident and the focus never falls on the page body.

---

### Task 1: The clock

**Files:**

- Modify: `src/lib/state/animation.svelte.ts`, `src/lib/state/animation-persistence.ts`
- Test: `animation.svelte.spec.ts`, `animation.audio.svelte.spec.ts`, `animation.morph.svelte.spec.ts`, `animation-persistence.spec.ts`, `animation.persistence.svelte.spec.ts`

**Interfaces:**

- `setAnimationLoop(value: boolean)`, `setAnimationAlternate(value: boolean)`, `setAnimationDurationSec(value: number)`, `scrubTo(progress: number)` and `togglePlay()` keep their signatures.
- Removed: `'kaleidoscope'` from `AnimationLayer`, the `'gate'` layer kind, and their check in `applyKeyframes`.
- `DEFAULT_ANIMATION_STATE.loop` is `true`; `normalizeAnimationState` still reads a missing `loop` as `false`.

- [ ] **Step 1: Failing tests** (duration 1 s, frames at given times)
  - Loop off, return trip on, audio effect on: at 0.5, 1, 1.5, 2, 2.5 s the progress is 0.5, 1, 0.5, 0, 0, and it still plays.
  - Return trip on, Loop off, no audio: it ends at progress exactly 0.
  - Playing at 2.3 s with Loop on, Loop goes off: progress stays 0.3, ends at 1 after 0.7 s more. With an audio effect on and Loop off at 2.3 s, Loop goes on: it starts from 0.
  - Playing at 0.4, return trip toggled: progress stays 0.4. With a song: neither change calls `audioSource.seek` or `pause`.
  - Stopped, `scrubTo(0.7)`, Play: the first frame is at 0.7. Paused at 0.1, `scrubTo(0.7)`, Play: goes on from 0.7. Playing, `scrubTo(0.7)`: goes on from 0.7. At progress 1, Play: from 0. After Stop: from 0.
  - "a new duration starts mark and song over together" stays as it is.
  - Saved data without `loop` → `false`; no saved data → `true`; saved `layers.kaleidoscope: false` is dropped and an enabled kaleidoscope track applies.
- [ ] **Step 2: Run them.** `bunx vitest --run --project server src/lib/state/animation` and `bunx vitest --run --project client src/lib/state/animation --testTimeout=4000` → FAIL on the new cases.
- [ ] **Step 3: Implement.** One cycle lasts the duration, or twice with the return trip. Position = elapsed modulo the cycle with Loop, elapsed capped at the cycle without; progress folds back in the second half. Turning Loop off past the first cycle keeps the remainder; turning it on past the end starts over; the return trip restarts the count from the current progress; `scrubTo` sets the elapsed time too.
- [ ] **Step 4: Run the same commands** → PASS. Tests that relied on Loop off by default turn it off themselves.
- [ ] **Step 5: Commit** `feat(a4): loop, return trip and playhead share one clock`

### Task 2: Animate a parameter, change a parameter

**Files:**

- Modify: `src/lib/state/animatable-params.ts`, `src/lib/state/kaleidoscope-params.ts`, `src/lib/state/animation.svelte.ts`, `src/lib/components/AnimatableSlider.svelte`, `RingWaveConfigItem.svelte`, `TimelineTrack.svelte`, `TimelinePanel.svelte` (the new prop), `messages/*.json`
- Test: `animatable-params.spec.ts`, `kaleidoscope-params.spec.ts`, new `src/lib/state/animation.params.svelte.spec.ts`, `AnimatableSlider.svelte.spec.ts`, `TimelineTrack.svelte.spec.ts`, `AudioBarsCard.svelte.spec.ts`

**Interfaces:**

- `AnimatableParam` gains `group: ParamGroup`, with `type ParamGroup = 'morph' | 'kaleidoscope' | 'audioBars' | 'audioZones' | 'ringWave'`. The kaleidoscope's params gain `ownerName` ("Caleidoscopio") and `paramName`; their `label` stays. A ring's blend is called "Miscela" here too, not "Morph".
- `getAllAnimatableParams()` returns them in the order of `ParamGroup`.
- Produces, in `animation.svelte.ts`:
  - `animatableGroups(): AnimatableGroup[]`, with `type AnimatableGroup = { id: ParamGroup; params: AnimatableParam[]; hidden: 'no-arrival' | 'effect-off' | 'audio-left-out' | 'layout' | null }`. `hidden` is why a change to these parameters would not show now. `ringWave` is absent when no ring has a wave exception.
  - `animateParam(param: AnimatableParam): string | null` — track on; if it has no keyframes, adds one at the playhead with `param.get()` and returns its id.
  - `addKeyframeAt(param: AnimatableParam, time: number): string` — value of the track at that time, or `param.get()` where it has none; an instant that already has a keyframe returns that one.
  - `changeParam(param: AnimatableParam, value: number): void` — writes the keyframe at the playhead if the track is on, the parameter itself otherwise.
- `TimelineTrack` takes `param: AnimatableParam` in place of `paramId`, `label`, `ownerName`, `paramName`.

- [ ] **Step 1: Failing tests**
  - Order and groups: Bettona rings, one wave exception → `morph` (4), `kaleidoscope` (8), `audioBars` (5), `audioZones` (3), `ringWave` (3).
  - `hidden`: no arrival shapes → `'no-arrival'`; Morph off → `'effect-off'`; Singolo → kaleidoscope `'layout'`; Caleidoscopio → `null`; Onda off → `audioBars` and `ringWave` `'effect-off'`; Onda on in Caleidoscopio with "Segue l'audio" off → `'audio-left-out'`.
  - `animateParam(rotation)` at progress 0.4 with rotation 120: track on, one keyframe (0.4, 120), one undo step takes back both. On a track that is off and has keyframes: only turns it on, returns `null`.
  - `addKeyframeAt` on a 0 → 1 linear track at 0.5 → value 0.5; at 0 → the existing id, still two keyframes; on an empty track with `param.get()` 7 → value 7.
  - `changeParam` with the track on, playhead at 0.4 → keyframe (0.4, value) and the parameter follows; with the track off → no keyframe.
  - `AnimatableSlider`: ⏱ on adds the first keyframe; with `animatable={false}` and the track on there is no ⏱, it shows "animated", and a change writes a keyframe; with the track off nothing changes from today.
  - A ring's wave exception slider with its track on writes a keyframe. `TimelineTrack`: "+" and double click use `addKeyframeAt`.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement**

| Key                   | it                                                             | en                                                                |
| --------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------- |
| `param_animated`      | animato                                                        | animated                                                          |
| `param_animated_hint` | È nella timeline: qui cambi il valore nel punto del marcatore. | It is in the timeline: here you change its value at the playhead. |

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the changed components.
- [ ] **Step 5: Commit** `feat(a4): one way to animate and to change a parameter`

### Task 3: The bar and the ruler

**Files:**

- Modify: `src/lib/components/TimelinePanel.svelte`, `TimelineRuler.svelte`, `src/lib/animation/timeline-geometry.ts`, `messages/*.json`
- Test: `TimelinePanel.svelte.spec.ts`, `TimelineRuler.svelte.spec.ts`, `timeline-geometry.spec.ts`

**Interfaces:**

- Produces, in `timeline-geometry.ts`: `rulerMarks(durationSec: number, width: number, minGap = 40): number[]` — seconds to label, from 0 to the duration, at the smallest step among 1, 2, 5, 10, 15, 30, 60, 120, 300, 600 (then doubling) that leaves `minGap` pixels; the last one is always the duration, and a mark closer than `minGap` to it is dropped. Width 0 → `[0, duration]`.
- Test ids: `timeline-loop`, `timeline-alternate`, `timeline-elapsed`; the existing ones stay.

- [ ] **Step 1: Failing tests**
  - `rulerMarks(8, 700)` → 0…8 by 1; `rulerMarks(90, 700)` → steps of 10, last 90; `rulerMarks(3.2, 600)` → 0, 1, 2, 3.2; `rulerMarks(100000, 700)` has at most 18 marks; no two marks closer than 40 px.
  - Loop and Andata-ritorno are checkboxes that follow and change the state; each change is one undo step.
  - Duration: clearing the field changes nothing; "12" then Enter → 12; cleared, then left → back to the old value; -5 → 0.1.
  - With an audio effect on: duration, current time and elapsed are all there; without, no elapsed.
  - The view buttons are "Tracks" and "Graph"; the label is "Duration".
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement.** Two wrapping rows: title, Play, Stop, times, duration, fps; then Loop, return trip, views, zoom. Nothing in the bar may set the page's width. The duration is read on the field's `change`.

| Key                                  | it             | en             |
| ------------------------------------ | -------------- | -------------- |
| `timeline_loop`                      | Loop           | Loop           |
| `timeline_alternate`                 | Andata-ritorno | Back and forth |
| `timeline_view_tracks`               | Tracce         | Tracks         |
| `timeline_view_graph` (new text)     | Grafico        | Graph          |
| `timeline_duration_label` (new text) | Durata         | Duration       |

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on both components.
- [ ] **Step 5: Commit** `feat(a4): loop and duration always in the timeline's bar`

### Task 4: "+ Anima parametro", values, and Play with nothing

**Files:**

- Create: `src/lib/components/AnimateParamMenu.svelte` with its spec
- Modify: `TimelinePanel.svelte`, `TimelineTrack.svelte`, `src/lib/state/animation.svelte.ts`, `messages/*.json`
- Test: `TimelinePanel.svelte.spec.ts`, `TimelineTrack.svelte.spec.ts`, `animation.params.svelte.spec.ts`

**Interfaces:**

- Consumes: `animatableGroups()`, `animateParam()`, `SliderField`, `deleteWithUndo()`.
- Produces: `playProblem(): 'nothing' | 'one-keyframe' | null` in `animation.svelte.ts`. `null` when the audio shows, a song is the source, or a track that is on has two or more keyframes and its group is not `hidden`; `'one-keyframe'` when the best such track has one; `'nothing'` otherwise.
- `AnimateParamMenu` props: `{ onadded: (param: AnimatableParam, keyframeId: string | null) => void }`. `TimelineTrack` gains `hidden: AnimatableGroup['hidden']` and `onremove: () => void`.
- Test ids: `timeline-animate`, `timeline-group-{group}`, `timeline-param-{paramId}`, `track-remove-{paramId}`, `timeline-value`, `timeline-notice`; `timeline-empty` stays.

- [ ] **Step 1: Failing tests**
  - `playProblem()`: empty project; one track with one keyframe; with two; two keyframes but Morph off; Onda on; a song as source.
  - Menu: one submenu for each group; a hidden group is disabled and shows its reason; a parameter already in the timeline is disabled and checked. Choosing "Global rotation" in Caleidoscopio at 0.4 gives the track and its keyframe, selects it and shows its value; in the graph view the graph shows that parameter.
  - Value: "Settori" at 8, type 40 → 24, and the canvas parameter is 24; a slider drag is one undo step; at the playhead the parameter follows.
  - "×" removes track and keyframes, shows the notice, undo brings both back; the focus is on "+ Animate parameter". The selection of that track is gone.
  - Tracks of a hidden group are faded and say why.
  - Play with a problem: `isPlaying` stays false and the `status` shows the message; it goes away when the problem does, without another Play. Space does the same.
  - Space on a menu item chooses it and does not play; on a button reached with Tab it presses it; after a mouse click on a button it plays.
  - Empty timeline with an audio effect on: "No animated parameter", not "Nothing to animate".
- [ ] **Step 2: Run them** → FAIL (start from an empty component, a missing import hangs vitest).
- [ ] **Step 3: Implement.** The shortcut skips fields, events already handled (`defaultPrevented`), and buttons, links or menu items that match `:focus-visible`.

| Key                          | it                                                                              | en                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `timeline_animate`           | + Anima parametro                                                               | + Animate parameter                                                        |
| `timeline_group_ring_wave`   | Onda per anello                                                                 | Wave per ring                                                              |
| `timeline_hidden_no_arrival` | nessun anello ha una forma di arrivo                                            | no ring has an arrival shape                                               |
| `timeline_hidden_effect_off` | effetto spento                                                                  | effect off                                                                 |
| `timeline_hidden_left_out`   | il caleidoscopio non segue l'audio                                              | the kaleidoscope does not follow the audio                                 |
| `timeline_hidden_layout`     | solo con il layout Caleidoscopio                                                | only with the Kaleidoscope layout                                          |
| `timeline_value`             | Valore                                                                          | Value                                                                      |
| `timeline_remove_track`      | Togli dalla timeline                                                            | Remove from the timeline                                                   |
| `timeline_track_removed`     | Tolto dalla timeline: {label}                                                   | Removed from the timeline: {label}                                         |
| `timeline_nothing`           | Niente da animare. Accendi un effetto o usa + Anima parametro.                  | Nothing to animate. Turn on an effect or use + Animate parameter.          |
| `timeline_one_keyframe`      | Un solo keyframe non si muove: sposta il marcatore e aggiungine un altro con +. | A single keyframe does not move: move the playhead and add another with +. |
| `timeline_no_tracks`         | Nessun parametro animato.                                                       | No animated parameter.                                                     |

Delete `timeline_empty_hint`.

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the three components.
- [ ] **Step 5: Commit** `feat(a4): animate any parameter from the timeline`

### Task 5: In the browser, then the gate

**Files:**

- Create: `src/routes/(app)/timeline.e2e.ts`
- Modify: the e2e that press Play on a mark with nothing to animate, or that expect Play to end by itself

- [ ] **Step 1: e2e tests**
  - Caleidoscopio: "+ Anima parametro" → Caleidoscopio → Rotazione globale: track and keyframe at 0; playhead to the end, "+", value 180; Riproduci: the picture moves; one Annulla for each step brings the empty timeline back.
  - The same track, paused at 40 %; in Composizione the slider says "animato", a change there is still in the picture after going back and playing past 40 %.
  - Play with nothing: the message shows and nothing runs. After turning on Onda audio the message goes away and Riproduci runs.
  - Loop on: still moving after two durations; off: it stops at the end; Andata-ritorno: it ends on the first picture. All three are there after a reload.
  - A saved project with `loop: false` and a keyframed morph plays once, as before.
  - 1280 and 1024 px, Italian and English, tracks zoomed to 338 %: the page is not wider than the window.
  - Keyboard only: menu, group, parameter, value, "×": the focus is never on the body.
- [ ] **Step 2: Gate.** `bun run check` → 0 errors; `bunx vitest --run --project server` and `--project client` in parallel → all pass; then `bun run test:e2e` → all pass, but for the known instability of "the microphone survives Stop", to be repeated if it fails.
- [ ] **Step 3: Browser check, IT and EN:** the bar at 1280 px, the menu with grey groups, inspector, faded tracks, ruler at 90 s, and a real song with Loop on while Durata and Andata-ritorno change.
- [ ] **Step 4: Commit** `test(a4): the timeline end to end`
