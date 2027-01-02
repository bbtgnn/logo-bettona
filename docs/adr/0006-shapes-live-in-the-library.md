# Shapes live in the library — a ring refers to its curves by id

**Context.** Until 2026-12 every ring carried its own shapes (`templatePath`, `secondaryTemplatePath`), and the library in Tracciati was a shelf to copy from. The same curve in three rings was three curves: changing it meant changing it three times, and nothing said where a shape came from. The redesign gives each section one job (Tracciati = where shapes are born, Anelli = where they become a mark), which needs one place where a shape is.

**Decision.** A shape is a **Curve** of the library (`pathLibrary`), and only that. A ring stores two ids, `curveId` and `arrivalCurveId`; `drawableComposition()` (`curve-links.ts`) puts shapes and rings together for whoever draws. The geometry still receives a `templatePath` and a `secondaryTemplatePath`: it does not know the library exists.

- **Editing** a curve reaches every ring that uses it.
- **Base curves** (`builtin`) are never edited, renamed or deleted. Editing one from a ring makes a copy, and only that use moves to the copy.
- **Deleting** a curve in use gives every use of it a copy of its own: no mark changes because of a deletion.
- **An arrival curve** has as many points as the starting one. A starting curve with another number of points takes the arrival away, and a notice says so.

## Considered options

- **A copy in each ring plus a "linked" flag (rejected).** Two truths for one shape: every edit has to decide which copies follow, and undo, other tabs and old saves can each leave them different. The flag would have to be repaired everywhere the shape is read.
- **References, with base curves editable like the others (rejected).** Editing a petal in one project would change the starting set for the next ring, and for the Bettona mark, with no way back.
- **References by id, base curves copied on edit (chosen).**

## Consequences

- **Writing order matters.** A ring must never be saved before the curve it cites, or a tab closed in between leaves a ring without a shape. `composition` is created with `savedAfter: [pathLibrary]`, and every write of the first writes the second before it.
- **A cited curve can still go missing** (undo of the step that made it, another tab). `restoreCitedCurves` (`curve-recovery.svelte.ts`) puts it back after each undo or redo and when playback ends.
- **Old saves are converted at load** (`linkRings` in `ring-curves.ts`, from version 2 of `composition`): each shape becomes the matching library curve or a new one. The page says so once.
- All changes to these links go through `curve-links.ts`; the notices that tell the consequences are in `curve-actions.ts`. Writing `curveId` by hand elsewhere skips the rules above.
- **A base curve taken off the list stays in the code** (`RETIRED_CURVES`, since 2027-01: curves 9, 10 and 11). A work that cites it gets it back at load as a custom curve, under the same id, so no ring changes; whoever does not use it does not see it.
