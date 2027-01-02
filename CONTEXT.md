# logo-bettona

A generative logo and animation tool. Three sections, one job each: **Marchio** (Mark), where rings get their curves, sizes and colours; **Composizione** (Composition), where the mark becomes an image; **Animazione** (Animate), how the mark moves. A mark is a set of concentric **Rings**, animated over a single normalized timeline.

## Language

**Ring**:
One concentric band of the composition — the shape of a **Curve** of the library (`curveId`) repeated `copies` times, optionally morphed toward the shape of another Curve (its **Arrival curve**) and deformed by wave/zone effects. Lives in `Composition.rings`.
_Avoid_: layer, band, circle, level.

**What you work on** (Su cosa lavori):
The one thing Marchio shows the controls of (`selection.svelte.ts`): the **whole mark**, one Ring, or a **new ring**, which is born when its Curve is chosen. Never saved.
_Avoid_: active layer, focus.

**Tried curve**:
The Curve under the pointer, or under the focus of the keyboard, in Marchio (`triedCurveId`): the canvas shows the mark as it would be with it. Nothing is written until it is pressed.
_Avoid_: preview curve, candidate.

**Ring id**:
A stable string identity minted once per Ring at creation (`crypto.randomUUID`). It survives reorder and delete, so it — not the array index — is the key that animation Tracks and per-ring param ids hang off (`ring.<id>.morphT`). Array position stays valid only for transient, act-now operations (a setter on the current array); anything persisted keys by id.
_Avoid_: index, position, slot.

**Track**:
The keyframe animation for one animatable param, keyed by its param id and stored in the persisted keyframe store. A Track on a Ring param is keyed via the Ring id, so deleting or reordering a Ring never misattributes it.
_Avoid_: channel, curve, lane.

**Layer**:
A global on/off effect over the whole timeline: a card of Animazione. What each one is, is said by `LAYER_KIND` in `animation.svelte.ts`: **driver** (audioBars, audioZones: it registers and activates a runtime driver), **drawn** (morph: no driver, its switch only decides what is drawn), **inert** (dataSeries: parked, shown as unavailable, never runs). Distinct from a Ring. The kaleidoscope is not a Layer: it is a **Layout**.
_Avoid_: track, gate.

**Curve**:
An entry of the library, chosen and managed in Marchio, either a base curve (`builtin: true`, never edited, renamed or deleted) or one of the user's. A Ring refers to it by id, so editing a Curve updates every Ring that uses it; editing a base curve from a Ring makes a copy for that Ring, and deleting a Curve in use gives each user a copy of its own. A Curve holds a **Path** and, once touched in the points editor, its grid options: grid, snap, density and **Frame**, the square of the Curve's own plane that the editor shows and the grid divides. A Curve without a Frame is fitted to the editor; its first edit saves the Frame, so the Curve stays where the designer puts it.
_Avoid_: path, template, slot.

**Arrival curve**:
The Curve a Ring morphs toward (`arrivalCurveId`). It has the same number of points as the Ring's starting Curve; applying a starting Curve with another number of points removes it. The app always gives a new morph a Curve of its own, so that editing it leaves the starting one alone, but the designer may choose the same Curve for both.
_Avoid_: secondary path, morph target.

**Exception**:
A Ring's own value for something the mark decides: spacing, copies, height, colour (`incrementOverride`, `copiesOverride`, `ringHeightOverride`, `colorOverride`), and in Animazione its wave and zones (`waveConfig`, `zoneConfig`). Null or absent means the Ring follows the mark. Removing an Exception gives the Ring back to the mark, whatever the mark's value is by then.
_Avoid_: override (in the UI), custom, local value.

**Tela**:
What the composition is made for: its final size and proportions (`tela.svelte.ts`). The canvas, PNG, SVG and video all take them from here and nowhere else.
_Avoid_: canvas (the HTML element that shows it), viewport, artboard.

**Destination**:
What the Tela is measured in: **screen** (Schermo e social: pixels) or **print** (Stampa: a sheet, its orientation and a resolution). Each one keeps its own settings while the other is in use.
_Avoid_: format (that is one of a Destination's sizes), output, export type.

**Layout**:
How the mark is laid out in the Tela (`layout.svelte.ts`): **Singolo** places one mark, **Pattern** repeats it, **Caleidoscopio** mirrors it in sectors. It shows in Composizione and Animazione; Marchio always shows the plain mark.
_Avoid_: mode, view (that is what a section shows: `PreviewView`).

**Background**:
The colour behind the composition, a setting of its own (`background.svelte.ts`) and valid with every colour scheme. It fills the whole Tela in every Layout, on screen and in the files. A palette only proposes one.
_Avoid_: palette background (for what is painted).

**Path / Path codec**:
The persisted shape of a **Curve** is a **Path**: `cmds` (an `M/L/Q/C/Z` list) plus a flat `crds` number array packed by command arity (`$lib/types`). The **Path codec** (`geometry/path-codec.ts`) is the single translation between a Path and a live `paper.Path` — `toPaperPath(path, scope)` and `fromPaperPath(paperPath)`. It is the one home for that conversion; the point editor, `bend`, and SVG import all go through it rather than re-walking `cmds`/`crds`. The point editor keeps the Curve's own coordinates and looks at them through the Frame: an edit changes the point that was dragged and no other. `bend.getSegments` deliberately stays separate: it reads the same Path but into polar-prep `SegmentData`, a different output.
_Avoid_: for the codec — serializer, parser, adapter.

**Template space / polar space**:
A Ring's effect transforms run in two stages. **Template space** = the authored `(x, y)` bezier before bend; morph and wave apply here (unified in `composeRingTemplate`, pure). **Polar space** = after `buildRingPath` (`bend.ts`) maps `x → angle`, `y → radius`; zone deformation applies here, driven by `ring.zoneDrive`. Zone is polar-only by necessity — a template-space version is re-absorbed by bend's bbox normalization (see ADR-0001).
_Avoid_: world space, screen space.
