# A2 · Effetti a schede Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Animazione shows one "Effetti" block with four equal cards: Morph, Onda audio, Zone audio, Dati. A morph held back by an audio effect says so and can be combined. "Segue l'audio" appears only with the Caleidoscopio layout, and works.

**Architecture:**

- **One rule for the picture**, in `animation.svelte.ts`: `audioShows()` and `morphStatus()`. The presenter and the Morph card both read it, so the notice cannot disagree with the canvas. The file stays one module (ADR 0002).
- **UI:** `EffectCard.svelte` is the shared shell (switch, name, base controls, "Avanzate"). `EffectsSection.svelte` holds the four cards.
- **Kaleidoscope:** `liveTile`, which changes nothing today, becomes `followAudio`.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§6 "#4 Animazione — sidebar", §8). Roadmap: `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` → A2 (verification: "Onda con 2 controlli base; «Combina comunque» → morph e onda insieme").

**Measured before writing this plan** (today's app in Chromium, Bettona mark):

| Steps                                                      | Result today                                                                                                   |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Caleidoscopio + Audio Bars, Play, "Tessera viva" off or on | the picture moves in both cases (8 different pictures out of 8): the switch does nothing                       |
| Audio Zones on, stopped                                    | the mark shrinks from the full width to 45 %                                                                   |
| Morph blend set to 0.40 with its slider, then Play         | 0.20: the timeline overwrites the slider                                                                       |
| Trial edit: morph and audio drawn together, 2 s timeline   | it works with both effects; at 2 s the morph reaches the arrival shape and stays there while the audio goes on |
| Sidebar with one ring open                                 | about 2,500 px tall                                                                                            |

Read in the code: input gain and smoothing act on Audio Zones too, although only Audio Bars shows them. "Anima caleidoscopio" gates keyframes that no control can create today (A4 brings them back).

## Global Constraints

- **Closed decisions:** 1A 2A 3A 4A are closed.
- **Spec wording:** "Morph + audio: comportamento attuale (morph sospeso) ma dichiarato, con «Combina comunque»."
- **Spec names:** Onda audio, Zone audio, Dati, "Segue l'audio", "eccezione".
- **Old saves look the same** after the update.
- **Copy:** Italian and English, same keys in `messages/it.json` and `messages/en.json`. A key this PR leaves unused is deleted; keys that were already unused stay for Z1.
- **Svelte files** go through `svelte-autofixer` until it reports nothing.
- **Out of scope:** choosing, importing and editing the arrival shape in a new way (A3); Loop, "+ Anima parametro", kaleidoscope keyframes (A4); video export (A5); `.planning/codebase` (Z1).
- **Do not touch** `stash@{0}`.

## Decisions taken in this plan (for approval)

1. **One "Effetti" block, four equal cards**, in this order: Morph, Onda audio, Zone audio, Dati. Each has a switch, its name and its base controls in sight, also while it is off (as in the wireframe). "Avanzate" is closed, and opens by itself when something inside is in use.
2. **Morph gets a switch.** On by default, so nothing changes for old saves. Off, the mark goes back to its starting shape in every section and in the exports; arrival shapes and keyframes are kept.
3. **Morph held back:** with an audio effect on, the card says "Sospeso mentre un effetto audio è acceso" with "Combina comunque". Once combined it says so, with "Sospendi con l'audio" to go back. The choice is saved and can be undone. Without arrival shapes there is no notice. With an audio effect on, playback goes past the timeline's duration: the combined morph gets to the arrival shape and stays there, until A4 adds Loop.
4. **Morph card, base part:** how many rings have an arrival shape, then one row for each ring: start → arrival and "Miscela", or "+ Forma di arrivo". The editor, library, import and remove of today move under "Avanzate" unchanged; A3 redoes them.
5. **Miscela works like the other sliders:** with its stopwatch on, moving it writes a keyframe at the current point, instead of a value that Play throws away.
6. **Onda audio:** base Intensità and Creste; advanced Ingresso, Velocità, Morbidezza and the exceptions by ring. A line says that Ingresso and Morbidezza act on Zone audio too.
7. **Zone audio:** base Bassi, Medi, Alti; advanced the exceptions by ring.
8. **"Segue l'audio" really works:** off, the kaleidoscope leaves the audio effects out, and the morph is not held back. It starts on, also in old saves, because until today the audio always showed.
9. **"Anima caleidoscopio" goes away** from the screen. Its saved value stays and still counts; A4 removes it when it brings those keyframes back.
10. **Timeline names say which effect:** "Onda audio · Intensità".

## Review Focus

1. **Notice and picture must agree** in every mix of Morph, Onda, Zone, "Combina" and "Segue l'audio", also in Pattern and Caleidoscopio.
2. **An old save** with Caleidoscopio, `liveTile: false` and an audio effect on: it still reacts to the audio after the update.
3. **Undo** of "+ Forma di arrivo" while Morph is off: one step takes back the shape, its keyframes and the switch.
4. **A ring removed or reordered** while its row or its advanced item is open: no error, and Miscela moves the right ring.
5. **Switching effects during Play**, and "Combina comunque" during Play: playback goes on and the picture changes at once.

---

### Task 1: "Segue l'audio"

**Files:**

- Modify: `src/lib/state/kaleidoscope.svelte.ts`, `src/lib/state/animation.svelte.ts`, `src/lib/components/preview-presenter.svelte.ts`, `src/lib/components/KaleidoscopeAudioSection.svelte`, `src/routes/(app)/animate/+page.svelte`, `messages/*.json`
- Test: `kaleidoscope.svelte.spec.ts`, `preview-presenter.views.svelte.spec.ts`, `KaleidoscopeAudioSection.svelte.spec.ts`, `src/routes/(app)/animate/page.svelte.spec.ts`

**Interfaces:**

- Produces: `KaleidoscopeState.followAudio: boolean` (default true; replaces `liveTile`), `setFollowAudio(v: boolean): void` (replaces `setLiveTile`); in `animation.svelte.ts` `audioShows(): boolean` — an audio effect is on, and the layout is not a kaleidoscope that ignores the audio.

- [ ] **Step 1: Failing tests**
  - `normalizeKaleidoscope({ liveTile: false }).followAudio` is `true`; `{ followAudio: false }` stays `false`; the result has no `liveTile`.
  - Presenter, kaleidoscope layout, animation view, `audioBars` on: with `followAudio` false the last input has `ignoreWave: true`, `ignoreZoneDrive: true`, no `restFit`, and `ignoreMorph` false; back to true, `ignoreWave` is false without remounting.
  - Same with `followAudio` false and layout Singolo: the audio shows.
  - "a still tile is drawn once" keeps passing without `setLiveTile`.
  - Section: absent with `single` and `pattern`, present with `kaleidoscope`; one checkbox, named "Follows the audio"; the off hint shows only when off; no `layer-toggle-kaleidoscope`.
- [ ] **Step 2: Run them.** `bunx vitest --run --project client src/lib/state/kaleidoscope src/lib/components/preview-presenter.views src/lib/components/KaleidoscopeAudioSection "src/routes/(app)/animate"` → FAIL on the new names.
- [ ] **Step 3: Implement.** The saved version stays 1: a missing `followAudio` is the default. In the presenter the live path goes away: the tile is redrawn by the effect that already follows the composition, which also reads the pose. `poseFor('animation')` uses the audio only if `audioShows()`.

| Key                                 | it                                                 | en                                             |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------------- |
| `animate_kaleidoscope_audio`        | Caleidoscopio                                      | Kaleidoscope                                   |
| `animate_kaleidoscope_follow` (new) | Segue l'audio                                      | Follows the audio                              |
| `animate_kaleidoscope_still` (new)  | Gli effetti audio non si vedono nel caleidoscopio. | Audio effects do not show in the kaleidoscope. |

Delete `editor_kaleido_live_tile`, `editor_kaleido_live_tile_audio`, `animate_kaleidoscope_layer_toggle`.

- [ ] **Step 4: Run the same command** → PASS. `bun run check` → 0 errors.
- [ ] **Step 5: Commit** `feat(a2): the kaleidoscope follows the audio, or not`

### Task 2: One rule for morph and audio

**Files:**

- Modify: `src/lib/state/animation.svelte.ts`, `src/lib/state/animation-persistence.ts`, `src/lib/components/preview-presenter.svelte.ts`
- Test: `animation-persistence.spec.ts`, `animation.svelte.spec.ts`, `animation.persistence.svelte.spec.ts`, `preview-presenter.views.svelte.spec.ts`

**Interfaces:**

- Consumes: `audioShows()`.
- Produces: `AnimationLayer` gains `'morph'` (default true; new kind `'drawn'`: no driver, the presenter reads it); `AnimationState.combineMorph: boolean` (default false; saved and undoable); `setCombineMorph(on: boolean): void`; `morphStatus(): 'off' | 'suspended' | 'on'`; `createRingMorph` also turns `morph` on, in the same undo step.

- [ ] **Step 1: Failing tests**
  - Normalize: a save without the two fields gives `layers.morph` true and `combineMorph` false; both survive a round trip; `historyAnimationState` includes `combineMorph`.
  - `morphStatus()`, as a table: morph off → `off`, whatever the rest; on without audio → `on`; on + bars → `suspended`; on + zones → `suspended`; the same with `combineMorph` → `on`; bars + kaleidoscope with `followAudio` false → `on`.
  - Presenter: animation view, `ignoreMorph` is `morphStatus() !== 'on'`; with zones and `combineMorph`, `ignoreMorph` is false and `restFit` is still 0.45. Views `mark` and `layout`: `ignoreMorph` is true only with morph off.
  - `createRingMorph` with morph off turns it on; one undo takes back shape, track and switch.
- [ ] **Step 2: Run them** (`--project server` and `--project client` in parallel, these files) → FAIL.
- [ ] **Step 3: Implement.** Keyframes keep running while the morph is off or suspended, as today: only the drawing changes.
- [ ] **Step 4: Run the same commands** → PASS.
- [ ] **Step 5: Commit** `feat(a2): morph switch and "combine" with the audio effects`

### Task 3: Names

**Files:**

- Modify: `src/lib/state/animatable-params.ts`, `src/lib/state/animation.svelte.ts`, `AnimatableSlider.svelte`, `TimelinePanel.svelte`, `TimelineTrack.svelte`, `RingConfigShell.svelte` (all in `src/lib/components/`), `messages/*.json`
- Test: `animatable-params.spec.ts`, `ring-param-labels.svelte.spec.ts`, `TimelineTrack.svelte.spec.ts`, `AudioBarsSection.svelte.spec.ts`, `AudioZonesSection.svelte.spec.ts`

**Interfaces:**

- Produces: `AnimatableParam.ownerName?: string` replaces `ringName` (the ring or the effect it belongs to); the audio params now have `ownerName` and `paramName`, with `label` = `` `${ownerName} · ${paramName}` ``. `AudioBarsParamLabels` and `AudioZonesParamLabels` gain `effect: string`. `AnimatableSlider` shows `paramName ?? label` and at most two decimals; its accessible name stays `label`.

- [ ] **Step 1: Failing tests:** `audioBars.waveAmplitudeGain` has label "Audio wave · Intensity", owner "Audio wave", name "Intensity"; the slider shows "Intensity (0.3)", its accessible name is "Audio wave · Intensity", and a value of 0.123456 shows as 0.12; the timeline row shows owner and name on two lines.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement**

| Key                         | it                                          | en                                        |
| --------------------------- | ------------------------------------------- | ----------------------------------------- |
| `animate_layer_audio_bars`  | Onda audio                                  | Audio wave                                |
| `animate_layer_audio_zones` | Zone audio                                  | Audio zones                               |
| `animate_layer_data_series` | Dati                                        | Data                                      |
| `animate_amplitude_gain`    | Intensità                                   | Intensity                                 |
| `animate_wave_crests`       | Creste                                      | Crests                                    |
| `animate_input_gain`        | Ingresso                                    | Input                                     |
| `animate_phase_speed`       | Velocità                                    | Speed                                     |
| `animate_smoothing`         | Morbidezza                                  | Softness                                  |
| `animate_customize_wave`    | Eccezione: onda solo per questo anello      | Exception: a wave for this ring only      |
| `animate_customize_zones`   | Eccezione: intensità solo per questo anello | Exception: intensities for this ring only |

The badge in `RingConfigShell` uses `mark_exception`; delete `animate_custom`.

- [ ] **Step 4: Run them** → PASS.
- [ ] **Step 5: Commit** `feat(a2): new effect names, in the sidebar and in the timeline`

### Task 4: Effect cards

**Files:**

- Create: `EffectCard.svelte`, `EffectsSection.svelte`, `AudioBarsCard.svelte`, `AudioZonesCard.svelte` in `src/lib/components/`, with their `*.svelte.spec.ts`
- Delete, with their specs: `AudioLayerSection`, `AudioBarsSection`, `AudioZonesSection`, `DataSeriesSection`
- Modify: `src/routes/(app)/animate/+page.svelte` and its spec, `messages/*.json`

**Interfaces:**

- Consumes: the params of Task 3.
- Produces: `EffectCard` props `{ layer: AnimationLayer; title: string; note?: string; disabled?: boolean; advancedOpen?: boolean (bindable); children?: Snippet; advanced?: Snippet }`. Test ids: `effect-card-{layer}`, `layer-toggle-{layer}` (kept), `effect-advanced-{layer}`. The checkbox's accessible name is the title. Without `advanced` there is no "Avanzate".

- [ ] **Step 1: Failing tests**
  - `EffectCard`: the switch calls `setLayerEnabled`; disabled, it cannot be pressed; the advanced part is hidden until opened.
  - Onda: exactly two visible sliders, Intensity and Crests; "Advanced" opens three more, the hint and one item for each ring. It starts open when a ring has `waveConfig`, when `inputGain`, `wavePhaseSpeed` or `smoothing` differs from `DEFAULT_ANIMATION_STATE.audioBars`, or when one of their tracks is enabled.
  - Zone: three visible sliders; "Advanced" holds the ring items, and starts open when a ring has `zoneConfig`.
  - The stopwatch tests of the two old sections move here.
  - Page: "Effects" follows the audio source; card order `audioBars`, `audioZones`, `dataSeries`; Dati is disabled, with "Coming soon". `SimpleSection` stays above until Task 5.
- [ ] **Step 2: Run them** → FAIL (missing files).
- [ ] **Step 3: Implement**

| Key                               | it                                                                                             | en                                                                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `animate_effects` (new)           | Effetti                                                                                        | Effects                                                                           |
| `animate_data_series_unavailable` | In arrivo                                                                                      | Coming soon                                                                       |
| `animate_ring_exceptions` (new)   | Eccezioni per anello                                                                           | Exceptions by ring                                                                |
| `animate_input_hint` (new)        | Alza Ingresso se il marchio reagisce poco. Ingresso e Morbidezza valgono anche per Zone audio. | Raise Input if the mark barely reacts. Input and Softness act on Audio zones too. |

Delete `animate_layer_toggle`, `animate_wave_per_ring`, `animate_zones_per_ring`, `animate_intensity_per_band`.

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the new files.
- [ ] **Step 5: Commit** `feat(a2): audio effects as cards`

### Task 5: Morph card

**Files:**

- Create: `src/lib/components/MorphCard.svelte` with its spec
- Delete: `SimpleSection.svelte` and its spec
- Modify: `EffectsSection.svelte`, `RingMorphConfigItem.svelte`, `RingConfigShell.svelte`, `animation.svelte.ts`, `messages/*.json`, the specs of these files

**Interfaces:**

- Consumes: `EffectCard`, `morphStatus()`, `setCombineMorph()`, `createRingMorph()`.
- Produces: `getRingMorphParam(index: number): AnimatableParam | null` in `animation.svelte.ts` (null without an arrival shape); `startOpen?: boolean` on `RingConfigShell` and `RingMorphConfigItem`. Test ids: `morph-row-{index}`, `morph-create-{index}`, `morph-suspended`, `morph-combine`, `morph-hold`; `ring-morph-config-{index}` stays, on the advanced item.

- [ ] **Step 1: Failing tests**
  - Two rings, one with an arrival shape: "Rings with an arrival shape: 1 of 2"; row 0 has two thumbnails and Blend; row 1 has "+ Arrival shape"; "Advanced" lists ring 0 only. No arrival shapes: no "Advanced". No rings: the empty hint.
  - "+ Arrival shape" creates it and shows that ring's editor at once.
  - Blend with its track enabled writes a keyframe at the playhead, and the value is still there after a scrub away and back; with the track off it sets `morphT`.
  - Bars on: the notice shows; "Combine anyway" sets `combineMorph` and swaps it for the combined line; "Hold during audio" goes back. No notice with morph off, or without arrival shapes.
  - Reorder two rings, then move Blend: the ring named in the row changes.
- [ ] **Step 2: Run them** → FAIL.
- [ ] **Step 3: Implement.** `RingMorphConfigItem` loses its create button and its blend slider, and is shown only for rings with an arrival shape.

| Key                             | it                                                                            | en                                                                   |
| ------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `animate_morph_count` (new)     | Anelli con forma di arrivo: {count} su {total}                                | Rings with an arrival shape: {count} of {total}                      |
| `animate_morph_blend` (new)     | Miscela                                                                       | Blend                                                                |
| `editor_create_morph`           | + Forma di arrivo                                                             | + Arrival shape                                                      |
| `editor_remove_morph`           | Rimuovi forma di arrivo                                                       | Remove arrival shape                                                 |
| `animate_simple_empty`          | Nessun anello. Creane uno da Tracciati, poi aggiungi qui una forma di arrivo. | No rings yet. Create one from Paths, then add an arrival shape here. |
| `animate_morph_suspended` (new) | Sospeso mentre un effetto audio è acceso.                                     | On hold while an audio effect is on.                                 |
| `animate_morph_combine` (new)   | Combina comunque                                                              | Combine anyway                                                       |
| `animate_morph_combined` (new)  | Combinato con l'audio.                                                        | Combined with the audio.                                             |
| `animate_morph_hold` (new)      | Sospendi con l'audio                                                          | Hold during audio                                                    |

The slider in a row shows "Miscela"; the timeline keeps "Petali · Morph".

- [ ] **Step 4: Run them** → PASS; `svelte-autofixer` on the changed files.
- [ ] **Step 5: Commit** `feat(a2): morph as a card, with its notice`

### Task 6: In the browser, then the gate

**Files:**

- Create: `src/routes/(app)/effects.e2e.ts`
- Modify: `src/routes/(app)/names.e2e.ts`, `src/routes/demo/playwright/page.svelte.e2e.ts` (new button names and places)

- [ ] **Step 1: e2e tests**
  - Onda shows two sliders; open "Avanzate", reload: with nothing changed it is closed; with Velocità changed it is open.
  - Bettona, Miscela at 0.5 without its stopwatch, Onda on, stopped: "Combina comunque" changes the canvas picture; Annulla brings back the picture and the notice; a reload keeps the choice.
  - Play with Onda on, then press "Combina comunque": playback goes on, `morphT` of ring 1 rises and the picture keeps changing. Switch Zone on and off during Play: playback goes on.
  - Caleidoscopio, one ring without morph, Onda on, Play: the picture moves; "Segue l'audio" off, it stands still. The block is absent in Singolo.
  - An old save with `liveTile: false`, kaleidoscope and `audioBars`: the picture moves on Play.
  - Remove a ring while its advanced item is open: no page error.
- [ ] **Step 2: Gate.** `bun run check` → 0 errors; `bunx vitest --run --project server` and `--project client` in parallel → all pass; then `bun run test:e2e` → all pass.
- [ ] **Step 3: Browser check, IT and EN:** the four cards, the notice, both kaleidoscope states, timeline names, sidebar height against today's 2,500 px. Look at Morph + Zone in Pattern.
- [ ] **Step 4: Commit** `test(a2): effect cards end to end`
