---
name: logo-bettona
description: 'A drafting table for the Bettona mark: black ink on a white sheet, tools at the edges.'
colors:
  background: 'oklch(1 0 0)'
  sidebar: 'oklch(0.985 0 0)'
  muted: 'oklch(0.97 0 0)'
  border: 'oklch(0.922 0 0)'
  input: 'oklch(0.64 0 0)'
  muted-foreground: 'oklch(0.556 0 0)'
  primary: 'oklch(0.205 0 0)'
  primary-foreground: 'oklch(0.985 0 0)'
  foreground: 'oklch(0.145 0 0)'
  destructive: 'oklch(0.577 0.245 27.325)'
  signal-selection: 'oklch(0.588 0.158 241.966)'
  signal-trim: 'oklch(0.655 0.179 58.318)'
  signal-level: 'oklch(0.615 0.194 149.214)'
typography:
  display:
    fontFamily: "'JetBrains Mono Variable', monospace"
    fontSize: '3rem'
    fontWeight: 600
    lineHeight: 1
    letterSpacing: '-0.025em'
  headline:
    fontFamily: "'JetBrains Mono Variable', monospace"
    fontSize: '1.25rem'
    fontWeight: 600
    lineHeight: '1.75rem'
  title:
    fontFamily: "'JetBrains Mono Variable', monospace"
    fontSize: '0.875rem'
    fontWeight: 500
    lineHeight: '1.25rem'
  body:
    fontFamily: "'JetBrains Mono Variable', monospace"
    fontSize: '0.75rem'
    fontWeight: 400
    lineHeight: '1rem'
  label:
    fontFamily: "'JetBrains Mono Variable', monospace"
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: '1rem'
rounded:
  none: '0'
  base: '0.25rem'
spacing:
  '1': '0.25rem'
  '1.5': '0.375rem'
  '2': '0.5rem'
  '3': '0.75rem'
  '4': '1rem'
components:
  button-default:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.base}'
    padding: '0 0.625rem'
    height: '2rem'
  button-outline:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.base}'
    padding: '0 0.625rem'
    height: '1.75rem'
  button-outline-hover:
    backgroundColor: '{colors.muted}'
  button-ghost:
    textColor: '{colors.foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.base}'
    padding: '0 0.625rem'
    height: '1.75rem'
  button-ghost-hover:
    backgroundColor: '{colors.muted}'
  field:
    textColor: '{colors.foreground}'
    typography: '{typography.body}'
    rounded: '{rounded.base}'
    padding: '0.25rem 0.625rem'
    height: '1.75rem'
  slider-range:
    backgroundColor: '{colors.primary}'
    height: '0.25rem'
  slider-thumb:
    backgroundColor: '{colors.background}'
    rounded: '{rounded.base}'
    size: '0.75rem'
  nav-item:
    textColor: '{colors.muted-foreground}'
    typography: '{typography.body}'
    padding: '0.375rem 0.25rem'
  nav-item-active:
    textColor: '{colors.foreground}'
  panel-section-title:
    textColor: '{colors.foreground}'
    typography: '{typography.title}'
    padding: '1rem 0.5rem'
  ring-row:
    backgroundColor: '{colors.background}'
    rounded: '{rounded.base}'
    padding: '0.375rem 0.5rem'
  effect-card:
    rounded: '{rounded.base}'
    padding: '0.5rem'
  notice:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    typography: '{typography.body}'
    rounded: '{rounded.base}'
    padding: '0.25rem 0.25rem 0.25rem 0.75rem'
  keyframe:
    backgroundColor: '{colors.foreground}'
    rounded: '{rounded.none}'
    size: '0.75rem'
---

# Design System: logo-bettona

This file says how the app looks and why. What it does and for whom is in [`PRODUCT.md`](PRODUCT.md); the words are in [`CONTEXT.md`](CONTEXT.md). Where the code does not follow a rule yet, the last section, [Open Drift](#open-drift), says so: there the rule is right and the code is late.

## Overview

**Creative North Star: "The Drafting Table"**

A white sheet, black ink, tools at the edges. The mark lies on the sheet and is the largest and darkest thing in sight. Everything else is there to change it: the panel on one side, a thin header above, the timeline below. When a designer looks up from a slider, the eye must land on the mark without searching.

The tools are quiet, not weak. They are drawn in thin lines and small text, but they are always where they were, they say their value, and they can be read and hit without effort. In a doubtful case the quieter solution wins: a space before a line, a line before a box, a word before a badge. The one thing that quiet never costs is legibility: a control that disappears is a defect.

The interface has no colour of its own, because colour belongs to the mark. The designer chooses it, judges it and exports it, and a tinted tool beside it would falsify the judgement.

**Key Characteristics:**

- White ground, black ink, greys without a hue.
- The mark as large as the window allows, with nothing over it.
- One typeface, JetBrains Mono, at small sizes with tabular figures.
- Thin lines and spaces in place of boxes and shadows.
- Corners just softened, 4 px, the same everywhere.
- Colour only for four signals.

## Colors

Ink on paper: pure neutral greys (chroma 0), plus four signals that appear only when they have something to say.

### Primary

- **Ink** (`primary`, oklch(0.205 0 0)): the solid black of the interface. The filled part of a slider, a checked box, the chosen button among exclusive ones, the line under the active section, the one primary action of a view.

### Neutral

- **Deep Ink** (`foreground`, oklch(0.145 0 0)): text, icons, keyframes, the border of the selected ring or palette.
- **Sheet** (`background`, oklch(1 0 0)): the page the mark lies on, the ring rows, what floats over the page.
- **Table Edge** (`sidebar`, oklch(0.985 0 0)): the panel, one shade off the sheet so that the two never merge.
- **Pressed Paper** (`muted`, oklch(0.97 0 0)): hover, the rows of the timeline.
- **Pencil** (`muted-foreground`, oklch(0.556 0 0)): secondary text. 4.73:1 on Sheet, 4.53:1 on Table Edge, 4.34:1 on Pressed Paper.
- **Edge** (`input`, oklch(0.64 0 0)): the line around a control, the track of a slider. 3.36:1 on Sheet, 3.22:1 on Table Edge, 3.08:1 on Pressed Paper: the lightest grey a control may have.
- **Hairline** (`border`, oklch(0.922 0 0)): lines that separate. 1.26:1 on Sheet: it can divide two areas, it cannot be the only sign of a control.

### Signals

Each is at least 3:1 also on Pressed Paper. A `canvas` cannot read the tokens: what it draws takes the same values from `src/lib/color/canvas-colors.ts`.

- **Selection Blue** (`signal-selection`, oklch(0.588 0.158 241.966)): the selected keyframe, its time and its line; the chosen point or stretch of anything drawn; the outline of the ring in evidence. 4.02:1 on Sheet.
- **Trim Amber** (`signal-trim`, oklch(0.655 0.179 58.318)): the two handles that cut a track. 3.33:1 on Sheet.
- **Level Green** (`signal-level`, oklch(0.615 0.194 149.214)): the level of the sound coming in. 3.36:1 on Sheet.
- **Error Red** (`destructive`, oklch(0.577 0.245 27.325)): an error, and an action that removes something. 4.76:1 on Sheet; on its own 10% tint it falls to 4.01:1, so red text stays on Sheet or Table Edge.

### Named Rules

**The Ink Rule.** Solid black goes to the mark first. In the interface it says only that something is on (chosen, filled, checked) or that this is the one primary action of the view. Where you are is said by a line, not by a black block. Test: half close your eyes; if anything competes with the mark, it has too much ink.

**The Four Signals Rule.** Interface colour means selection, trim, audio level or error. One hue for one meaning, never as decoration, and never the only sign: a shape, a position or a word says the same thing.

**The Readable Grey Rule.** Text is at least 4.5:1 on the ground it sits on: on Pressed Paper, use Deep Ink. The edge of a control, a handle and the focus mark are at least 3:1: no grey lighter than Edge.

## Typography

**Every role:** JetBrains Mono Variable, with `monospace` as fallback.

A fixed-width face suits a tool made of values: columns stay aligned, a number changes without moving its neighbours, and names and measures read as one voice. The face is part of the product, so it is served with the app, not taken from the system.

### Hierarchy

- **Display** (600, 3rem, line height 1, -0.025em): the name of the app on About. Nowhere else.
- **Headline** (600, 1.25rem, line height 1.75rem): the titles of About.
- **Title** (500, 0.875rem, line height 1.25rem): the sections of the panel, the name of a ring.
- **Body** (400, 0.75rem, line height 1rem): everything in the tool: names of controls, values, notes, notices. Long texts on About use 0.875rem and stay under 75 characters a line.
- **Label** (500, 0.75rem, line height 1rem): buttons, the name of an effect.

### Named Rules

**The One Voice Rule.** One family, two sizes in the tool. Order comes from position and space first, then from weight. No second typeface, no capitals set as decoration, no wide tracking.

**The 12 Pixel Floor.** No text under 0.75rem, on any screen. If it does not fit, shorten the words or give it another line.

**The Weight Means Something Rule.** Titles and buttons are 500. In the tool, 600 is kept for a state: the section you are in, a value that is an Exception.

Numbers that change while you look at them use tabular figures (`tabular-nums`).

## Layout

Two parts: the panel, and what it works on. The panel is `clamp(20rem, 40vw, 28rem)` wide, on the left, as high as the window, and it scrolls on its own. The rest belongs to the mark, under a header with 1rem of padding and a line below it. Closed, the panel gives all its room to the mark.

On a phone (the `phone` variant: under 40rem, or under 48rem in portrait) the panel comes from below and takes 55% of the height; the mark stays in sight above it. It is the same tool, not a reduced one.

The rhythm is tight inside a group and open between groups: 0.25–0.375rem between a name and its control, 0.75rem between controls, 1rem above and below the title of a section. In a panel the side padding is 0.75rem. A section opens and closes on its title, with a caret in front. What the panel exists for, such as the export, stays in sight in a foot at its bottom: Table Edge, a Hairline above, 0.5rem of padding, at most a third of the panel. What has the focus is never under it.

A slider stands under its name and its value, at full width. Two or three choices that exclude each other are buttons in a row; more than that is a list.

### Named Rules

**The Mark Takes the Room Rule.** The mark is shown whole and as large as the free room allows. A new tool takes its place at the edge, never over the mark. What must appear over it is temporary and can be dismissed.

**The Reach Rule.** A target is at least 24 × 24 px with a mouse and 44 × 44 px with a finger. The drawing may be smaller than its target: a 12 px handle on a 44 px area is fine. What decides is the pointer, not the width of the screen (`touch:` in `layout.css`). Where handles are closer than that (keyframes, points of a curve or of the graph), the nearest one answers, each up to half the way to the next. What is taken off its centre does not jump to the pointer.

## Elevation & Depth

Flat. The page has one level, and areas are told apart by one shade of grey (Sheet, Table Edge, Pressed Paper) or by a Hairline.

A shadow means that something is over the page for a moment and will go away: a menu, a side panel, a notice.

### Shadow Vocabulary

- **Floating** (`shadow-md`, `0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): menus and notices.
- **Over the page** (`shadow-lg`, `0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): the side panels that choose a curve, and the enlarged preview beside them.

### Named Rules

**The Flat Sheet Rule.** Nothing that stays on the page has a shadow: no cards, no buttons, no active section, not the Tela.

## Shapes

The mark is made of curves, so the tools are plain rectangles with corners just softened. One radius, 0.25rem, for everything you can press, fill in or open.

Three shapes stand outside it because they mean something: the Tela is square, as the file will be; a keyframe is a square turned by 45°; a choice among exclusive items in a list is a round dot.

### Named Rules

**The Four Pixel Rule.** Buttons, fields, sliders, checkboxes, menus, rows, cards and notices all have 0.25rem corners. No second radius for larger things, no pills. Where parts touch in one bar, only the outer corners are softened.

**The Square Tela Rule.** The Tela is shown with the corners it is exported with: square, at every size. In Anelli the mark lies straight on the page, with no frame. In Composizione and Animazione a line marks the edge of the Tela, because there the edge is information: it says where the file ends.

**The Line Before Box Rule.** To separate, try a space, then a Hairline, then a box. A box is for a thing you can pick up, switch on or choose as a whole (a ring, an effect, a palette). Never a box in a box.

## Components

Quiet and exact. A component shows its value first and its edges second.

Three states are the same for every component:

- **Focus:** a 2 px outline in Deep Ink, 2 px away from the edge; where something around would cut it (an item of a menu, the title of a section) it is inside the edge. A point of a drawing has the same line around it. Always visible with the keyboard, never removed. When what has the focus goes away, the focus goes to what is nearest.
- **Disabled:** 50% opacity, and the reason in words nearby when it is not obvious.
- **Error:** a sentence in Error Red beside the control that says what is wrong and what to do.

### Buttons

Small, with a word that says what they do.

- **Shape:** 0.25rem corners, 1.75rem high in the panel, 2rem for the primary action, 1.5rem inside a notice; with a finger 2.75rem everywhere, and as wide for an icon alone. Side padding 0.625rem, icon and word 0.25rem apart.
- **Outline:** the usual button. Sheet with an Edge line around it; Pressed Paper on hover.
- **Default (Ink):** one in a view at most, for the action the view exists for. It also marks the chosen button in a row of exclusive ones.
- **Ghost:** icons and secondary actions in a row. Nothing at rest, Pressed Paper on hover.
- **Pressed:** 1 px down. An icon alone always has a name for screen readers and a tooltip.

### Sliders

The most used tool. The name on the left, the value in a field on the right, the slider below at full width.

- **Track:** a 2 px line in Edge; the filled part is Ink, 0.25rem high.
- **Thumb:** 0.75rem, Sheet with a Deep Ink line, 0.25rem corners.
- **Value:** it can be typed, and the field accepts what the slider does not reach. What is typed waits for Enter or for leaving the field; an arrow changes the mark at once. When a typed value cannot be kept, a notice says what was asked and what it is now.
- **Unit:** % or ° in Pencil inside the field, at the right, and said by the slider with its value. A number without a unit is one of the mark's own.
- **Exceptions:** in Marchio, a small Outline button before the value says how many rings do not follow it, and opens them.

### Fields and Choices

- **Field:** 1.75rem high, 2.75rem with a finger, 0.625rem of side padding, an Edge line all around. Lists of choices look the same as fields.
- **Checkbox:** Ink when checked. Its words are part of the target. **Radio:** the same, round. The browser's own blue never appears.
- **Swatch:** a small square with the colour and an edge that shows white on white. Beside one that can be changed there is a field for the hex code, in upper case.
- **Choice from the library:** a press chooses, and the foot of the sheet shows what it would make, with the button that applies it.

### Navigation

Four sections, always in the same order, in one row at the top of the panel, with no box around them. The one you are in is Deep Ink in weight 600, with a 2 px line in Ink under it; the others are Pencil. All four lie straight on Table Edge. The line slides to the new section in 300ms.

### Ring Row

The ring, picked up as a whole: a handle, a caret, the thumbnail of its curve, its name, `*n` when it has Exceptions, its colour, its menu. A ring without a name is told by its position, with its curve beside it in Pencil (Deep Ink on Pressed Paper): the number changes when rings move, the curve does not. Selected, its line becomes Deep Ink; under the pointer, the row is Pressed Paper. The ring selected or under the pointer is in evidence in the mark: a 2 px outline in Selection Blue, and the others fade. None of it reaches an exported file.

### Effect Card

One effect of Animazione. A checkbox and the name in weight 500, then the main controls, then the rest under "Avanzate". The controls stay in sight while the effect is off, so that it can be set up first.

### Timeline

A row for each Track, 2rem high, 2.75rem with a finger, on Pressed Paper. Before it a column of 12rem, 10rem on a phone, holds the name, its owner on a line over it, and the two buttons of the row; with a finger the owner has the whole line. Around the row there are 1.5rem for the trims and for the keyframes at its ends. Keyframes are 0.75rem diamonds in Deep Ink; the selected one has a Selection Blue ring, a line and its time. Two Trim Amber handles, 12 px out of the part they keep, cut the row, and the part left out fades. The ruler stays in sight while the rows scroll, and one line in Ink says where time is.

### Notice

The answer to an action, under the header and beside the panel, never on the controls. A short sentence, at most two buttons (the first is almost always Undo) and a cross. One line, `shadow-md`. It goes away by itself after 6 seconds, but not while the pointer or the focus is on it: then it has its 6 seconds again. An export that failed stays until it is dismissed.

### Motion

Movement explains where something went, nothing else. Colours change in 150ms, the panel opens in 200ms, the line of the navigation slides in 300ms (`cubic-bezier(0.4, 0, 0.2, 1)`). Nothing in the interface moves by itself: in this app, what is animated is the mark. With "reduce motion" on, things are simply in their new place.

## Do's and Don'ts

### Do:

- **Do** keep the mark the largest and darkest thing on the screen.
- **Do** use one radius, 0.25rem, and square corners for the Tela.
- **Do** separate with a space, then with a Hairline, and only then with a box.
- **Do** use Ink for what is on and for the one primary action of a view.
- **Do** show the value of a control beside its name, in tabular figures.
- **Do** check contrast on the real ground: 4.5:1 for text, 3:1 for edges, handles and focus.
- **Do** draw every icon from Phosphor, regular weight, 12 to 16 px beside text, one meaning each.
- **Do** give every control the words of `CONTEXT.md`, in both languages.

### Don't:

- **Don't** give the interface a brand colour, a tinted grey or a coloured button.
- **Don't** let the browser's blue through on sliders, checkboxes, radios or focus.
- **Don't** use Selection Blue, Trim Amber, Level Green or Error Red for anything but their meaning.
- **Don't** put a shadow on what stays on the page, or a box in a box.
- **Don't** turn a button into underlined text to make it quieter: a button keeps its edge, a ring keeps its box, so that they can be recognised as things to press and to pick up.
- **Don't** write under 0.75rem, or in Pencil on Pressed Paper.
- **Don't** use a character or an emoji as an icon.
- **Don't** use the `.dark` theme or the `chart-*` colours of `layout.css`: they came with the component library and are not part of this system.
- **Don't** put anything permanent over the mark.

## Open Drift

What the code does today against the rules above, as of 2027-01-01. Remove a row when it is fixed, and the section when it is empty. Numbers are defects of [`docs/reports/2026-12-29-critica-ui-ux.md`](docs/reports/2026-12-29-critica-ui-ux.md); the PRs are the ones it proposes.

| Today                                                                                                  | Rule                                    | Defect | PR  |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------- | ------ | --- |
| The Tela has a frame in Anelli too                                                                     | The Square Tela Rule                    |        | 7   |
| The sliders of Animazione are the browser's, in black: their shape changes from one browser to another | Sliders, in Components                  |        | 7   |
| The switches of Griglia and Aggancia are pills                                                         | The Four Pixel Rule                     |        | 7   |
| The active section is a black block with a shadow, in a box                                            | Navigation, in Components; the Ink Rule |        | 7   |
| Small headings in Tracciati and in the side panels are 600                                             | The Weight Means Something Rule         |        | 7   |
| ⏱, × and + are characters; an Exception is reset with the icon of Undo                                 | Icons from Phosphor, one meaning each   | 73     | 7   |
| Panels still slide with "reduce motion" on                                                             | Motion, in Components                   | 80     | 7   |
