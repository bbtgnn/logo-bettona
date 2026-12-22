# M3 · Lista anelli e selezione collegata — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each ring in the Anelli list becomes a compact row (thumbnail, name, `*N` exceptions, colour, `[...]` menu), and that list is linked to the canvas:
- clicking a row highlights the ring in the canvas;
- clicking a ring in the canvas selects it and opens its card;
- hovering gives a temporary highlight;
- the selection stays out of exports and out of Annulla.

**Architecture:**
- **Selection state:** a new runes module `lib/state/selection.svelte.ts` holds the selected and the hovered ring id. It is plain `$state`: not persisted and not registered with the history.
- **Hit-test:** a pure paper helper `lib/geometry/ring-hit.ts` maps a point to the ring under it, using the `ringItems` that the render pipeline already returns.
- **Presenter:**
  - In the `mark` view only, `preview-presenter.svelte.ts` dims the rings that are not highlighted, reusing `highlightRings` from S2.
  - It keeps the last `ringItems`.
  - It wires the canvas pointer events (move, leave, click) to the selection.
- **Exports:** they already render off screen in the `layout` pose, so highlights never reach them; a test pins this.
- **Row:** `RingEditor.svelte` gets the new row, and Duplica / Elimina move into a shadcn `dropdown-menu`.

**Tech Stack:** SvelteKit (ssr=false), Svelte 5 runes, TypeScript, paper.js, paraglide-js, vitest (browser `*.svelte.spec.ts`, node `*.spec.ts`), Playwright, bun, shadcn-svelte (bits-ui), phosphor-svelte.

**Spec:** `docs/superpowers/specs/2026-12-16-redesign-ux-4-sezioni-design.md` (§ "#2 Anelli — sidebar"); roadmap `docs/superpowers/plans/2026-12-16-redesign-ux-roadmap.md` (M3).

## Global Constraints

- Every string goes in both `messages/it.json` and `messages/en.json`, with the same keys; the app text is Italian ("tutto in italiano").
- Lexicon: "Anello N" is the default name and `ringLabel(ring, index)` is used everywhere, with the ring's own name wherever it appears.
- Row as in the spec: `:: [~] Nome  *2  [#]  [...]`.
  - `::` drag to reorder;
  - `*2` = 2 exceptions;
  - `[...]` = Duplica, Elimina.
- Spec text to implement: "Clic su riga → anello evidenziato nel canvas (altri attenuati); clic sul canvas → seleziona e apre la scheda; hover = evidenza temporanea."
- Roadmap: "selezione fuori da export e Annulla". Check: "clic su anello nel canvas → scheda aperta; PNG senza evidenze."
- Section header: "Anelli (dall'interno all'esterno)". The list ends with "[+ Aggiungi anello → Tracciati]".
- Paper types: write `paper.PaperScope` / `paper.Item` via `import paper from 'paper'`. Never use `import('paper').X`, which fails tsc (memory `paper-paperscope-type-import`).
- Tests:
  - DOM and paper tests are named `*.svelte.spec.ts` (browser);
  - component tests are in English, with no CSS assertions;
  - SidebarCollapsible starts open, so never click its trigger in tests.
- Gate:
  - `bun run check` gives 0 errors;
  - `bunx vitest --run` is green;
  - `bun run test:e2e` is green, never run together with the unit run;
  - every touched `.svelte` file is clean under `bunx @sveltejs/mcp svelte-autofixer "$PWD/<file>" --svelte-version 5`;
  - eslint and prettier must be clean on touched files only.

## Decisions

1. **What the highlight is:**
   - `highlightedRingId()` is the hovered id if there is one, otherwise the selected id;
   - it is `null` if that id is not a ring of `composition.rings`, so a deleted selected ring never dims the whole mark;
   - in the presenter it is applied only if the id is among the rendered `ringItems`, so a skipped ring dims nothing either.
2. **Where the highlight shows:** only in the `mark` view (route `/editor`). In the Composizione and Animazione views pointer events do nothing and nothing is dimmed, so the WebM capture is clean.
3. **Row click** (the collapsible trigger) selects that ring and still toggles the card. Selecting the same ring again keeps it selected.
4. **Canvas click on a ring:**
   - calls `selectRing(id)`;
   - opens the card with `setRingExpanded(index, true)`. That store is already `undoable: false`;
   - the row scrolls into view (`block: 'nearest'`).
   Clicking the canvas where there is no ring deselects (`selectRing(null)`).
5. **Hover:**
   - mouse or pen hover on the canvas or on a row sets the hovered id;
   - `pointerleave` clears it;
   - `pointerType === 'touch'` never sets hover;
   - the cursor is `pointer` over a ring in the `mark` view.
6. **Hit-test:**
   - check from the topmost drawn item down (the innermost ring is drawn last);
   - use `item.hitTest(point, { fill: true, stroke: true, tolerance: 4 })`;
   - the point is `scope.view.viewToProject([offsetX, offsetY])`. This works because the view size equals the canvas CSS size.
7. **Exceptions `*N`:**
   - each of `copiesOverride`, `ringHeightOverride` and `colorOverride` counts when it is not null;
   - `incrementOverride` counts only for `index > 0`, matching the card, which hides Spaziatura on the innermost ring;
   - no badge when the count is 0.
8. **Menu:**
   - Duplica and Elimina move into a `[...]` DropdownMenu, added with the shadcn-svelte CLI;
   - the trigger has testid `ring-menu-{i}` and aria-label `editor_ring_actions`;
   - the items keep their testids `ring-duplicate-{i}` / `ring-delete-{i}`, so existing tests only add a step that opens the menu.
9. **Thumbnail:** `PathThumbnail` of `findCurve(ring.curveId)?.path` at size 20. When there is no curve, draw a dashed 20 px box (`ring-thumb-empty-{i}`).
10. **Colour swatch:** a 12 px square in `resolveRingColor(ring)`, `aria-hidden`, testid `ring-swatch-{i}`. It is a display only; the picker stays in the card.
11. **The selection id survives client navigation** (module state) and resets on reload. No persistence.

## Review Focus

1. **Selected ring deleted** (Elimina, then before or after Annulla): no dimming while it is gone, and the highlight comes back after Annulla (same id). Tests: Task 1 `ignores an id that is no longer a ring`, Task 2 `dims nothing when the highlighted ring is not drawn`.
2. **Pointer leaves the canvas** while hovering a ring: the temporary highlight goes, and the selection stays. Test: Task 2 `pointerleave clears the hover only`.
3. **Canvas clicks in the Composizione or Animazione view** must not select or open cards. Test: Task 2 `ignores pointer events outside the mark view`.
4. **Hi-DPI canvas**: on a Retina screen a click must hit the ring under the cursor. Test: Task 2 `selects the ring under the click`, which uses `projectToView` coordinates and CSS offsets.
5. **Touch**: a tap selects, and no sticky hover is left behind. Test: Task 2 `touch pointers never hover`.

---

### Task 1: Selection state and exception count

**Files:**
- Create: `src/lib/state/selection.svelte.ts`
- Create: `src/lib/state/selection.svelte.spec.ts`
- Create: `src/lib/state/ring-exceptions.ts`
- Create: `src/lib/state/ring-exceptions.spec.ts`

**Interfaces:**
- Produces:
  - `selection: { selectedId: string | null; hoveredId: string | null }`, a reactive `$state` object exported read-only by convention;
  - `selectRing(id: string | null): void`;
  - `hoverRing(id: string | null): void`;
  - `highlightedRingId(): string | null`;
  - `openRingFromCanvas(id: string | null): void`, which selects; for a ring id it also calls `setRingExpanded(index, true)`, and `null` deselects;
  - `ringExceptionCount(ring: RingBase, index: number): number`.

- [ ] **Step 1: Write the failing tests**

`selection.svelte.spec.ts`. In `beforeEach`:
- `composition.rings = [ring('a'), ring('b')]`, with `ring(id)` like RingEditor.spec's `plainRing`;
- `selectRing(null)`, `hoverRing(null)`;
- `setRingExpanded(0,false)`, `setRingExpanded(1,false)`.

```ts
it('highlights the selected ring', () => {
	selectRing('b');
	expect(highlightedRingId()).toBe('b');
});
it('prefers the hovered ring over the selected one', () => {
	selectRing('a');
	hoverRing('b');
	expect(highlightedRingId()).toBe('b');
	hoverRing(null);
	expect(highlightedRingId()).toBe('a');
});
it('ignores an id that is no longer a ring', () => {
	selectRing('b');
	composition.rings = [composition.rings[0]];
	expect(highlightedRingId()).toBeNull();
});
it('opening from the canvas selects the ring and opens its card', () => {
	openRingFromCanvas('b');
	expect(selection.selectedId).toBe('b');
	expect(isRingExpanded(1)).toBe(true);
	expect(isRingExpanded(0)).toBe(false);
});
it('opening nothing from the canvas deselects', () => {
	selectRing('a');
	openRingFromCanvas(null);
	expect(selection.selectedId).toBeNull();
});
it('selecting and hovering add no undo step', () => {
	history.commit();
	const before = history.latestStepId;
	selectRing('a');
	hoverRing('b');
	openRingFromCanvas('b');
	flushSync();
	history.commit();
	expect(history.latestStepId).toBe(before);
});
```

`ring-exceptions.spec.ts` (node):

```ts
const base = { id: 'r', color: '#000', curveId: null, arrivalCurveId: null, morphT: 0 };
it('counts nothing on a plain ring', () => expect(ringExceptionCount(base, 1)).toBe(0));
it('counts each override that is set', () =>
	expect(
		ringExceptionCount(
			{ ...base, copiesOverride: 6, ringHeightOverride: 0.3, colorOverride: '#f00', incrementOverride: 2 },
			1
		)
	).toBe(4));
it('ignores spacing on the innermost ring', () =>
	expect(ringExceptionCount({ ...base, incrementOverride: 2 }, 0)).toBe(0));
it('treats null as inherited', () =>
	expect(ringExceptionCount({ ...base, copiesOverride: null, colorOverride: null }, 2)).toBe(0));
```

`history` is the export of `src/lib/state/history.svelte.ts` (`commit`, `latestStepId`).

- [ ] **Step 2: Run them to verify they fail**

Run: `bunx vitest --run src/lib/state/selection.svelte.spec.ts src/lib/state/ring-exceptions.spec.ts`
Expected: FAIL, with modules not found.

- [ ] **Step 3: Implement both modules**

- `selection.svelte.ts` imports `composition` and `setRingExpanded` from `./composition`.
- `highlightedRingId` reads `selection.hoveredId ?? selection.selectedId` and checks it against `composition.rings.some(r => r.id === id)`.
- `selectRing` and `hoverRing` assign only when the value changes, so renders don't run for nothing.

- [ ] **Step 4: Run them to verify they pass**

Run: same command.
Expected: PASS (10 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/state/selection.svelte.ts src/lib/state/selection.svelte.spec.ts src/lib/state/ring-exceptions.ts src/lib/state/ring-exceptions.spec.ts
git commit -m "feat(m3): ring selection state and exception count"
```

---

### Task 2: Canvas highlight and hit-test

**Files:**
- Create: `src/lib/geometry/ring-hit.ts`
- Create: `src/lib/geometry/ring-hit.svelte.spec.ts`
- Modify: `src/lib/components/preview-presenter.svelte.ts`, in `attach` (render `$effect` and listeners) and the teardown
- Create: `src/lib/components/preview-presenter.selection.svelte.spec.ts`
- Modify: `src/lib/components/preview-presenter.export.svelte.spec.ts`, adding one test

**Interfaces:**
- Consumes: Task 1's `selection`, `highlightedRingId`, `hoverRing`, `openRingFromCanvas`; `highlightRings` from `$lib/geometry/mark-highlight`; `RenderResult['ringItems']`.
- Produces: `ringAtPoint(rings: readonly { ringId: string; item: paper.Item }[], point: paper.Point, tolerance?: number): string | null`, with a default tolerance of 4.

- [ ] **Step 1: Write the failing hit-test tests** (`ring-hit.svelte.spec.ts`)

Set up a `new paper.PaperScope()` on a 200×200 canvas. Use an outer ring `'out'`: a `CompoundPath` from a circle of radius 80 minus a circle of radius 60, both centred at (100,100). Use an inner ring `'in'`: a circle of radius 30, listed after `'out'` (drawn last).

```ts
it('finds the ring under the point', () => expect(ringAtPoint(rings, new paper.Point(100, 30))).toBe('out'));
it('prefers the ring drawn last', () => expect(ringAtPoint(rings, new paper.Point(100, 100))).toBe('in'));
it('finds nothing in the gap between rings', () => expect(ringAtPoint(rings, new paper.Point(100, 55))).toBeNull());
it('finds nothing outside the mark', () => expect(ringAtPoint(rings, new paper.Point(5, 5))).toBeNull());
it('accepts a point just outside the edge', () => expect(ringAtPoint(rings, new paper.Point(100, 18))).toBe('out'));
```

The gap point (100,55) sits 45 from the centre: outside 'in' (30) and inside the hole of 'out' (60).

- [ ] **Step 2: Run them and watch them fail**

Run: `bunx vitest --run src/lib/geometry/ring-hit.svelte.spec.ts`
Expected: FAIL, with the module not found.

- [ ] **Step 3: Implement `ringAtPoint`** in `ring-hit.ts` (decision 6). Then run Step 2's command. Expected: PASS.

- [ ] **Step 4: Write the failing presenter tests** (`preview-presenter.selection.svelte.spec.ts`)

**Setup:**
- Wrap `createRenderPipeline` as `preview-presenter.views.svelte.spec.ts` does, but record the **results**: `results.push(r)` with `r = pipeline.render(input)`. The last result's `ringItems` gives the drawn items.
- The composition is two rings `'a'` and `'b'` on a closed curve, as in the views spec's `SHAPE`, with different `baseRadius`/`ringIncrement` so they don't overlap.
- Mount with a `$state` view, as `mountWithView` does.
- Helper `clientPointOf(ringId)`:
  - takes `item.interiorPoint` from the last result;
  - converts it with `scope`'s `projectToView`. The presenter doesn't expose its scope, so use `item.project.view.projectToView(p)`;
  - adds `canvas.getBoundingClientRect()` left/top.
- Helper `pointer(type, ringId | null, pointerType = 'mouse')`:
  - dispatches `new PointerEvent(type, { clientX, clientY, pointerType, bubbles: true })` on the canvas;
  - for `null`, aims at the canvas corner (2,2);
  - then calls `flushSync()`.

**Before each test:** `selectRing(null)`, `hoverRing(null)` and `setKaleidoscopeEnabled(false)`.

```ts
it('dims the other rings around the selected one in the mark view', () => {
	mount('mark'); selectRing('a'); flushSync();
	expect(opacityOf('a')).toBe(1);
	expect(opacityOf('b')).toBe(0.25);
});
it('dims nothing in the layout view', () => {
	mount('layout'); selectRing('a'); flushSync();
	expect(opacityOf('b')).toBe(1);
});
it('dims nothing when the highlighted ring is not drawn', () => {
	mount('mark'); selectRing('gone'); flushSync();
	expect([opacityOf('a'), opacityOf('b')]).toEqual([1, 1]);
});
it('selects the ring under the click and opens its card', () => {
	mount('mark'); pointer('click', 'b');
	expect(selection.selectedId).toBe('b');
	expect(isRingExpanded(1)).toBe(true);
});
it('a click outside the rings deselects', () => {
	mount('mark'); selectRing('a'); pointer('click', null);
	expect(selection.selectedId).toBeNull();
});
it('hovering a ring highlights it over the selection', () => {
	mount('mark'); selectRing('a'); pointer('pointermove', 'b');
	expect(selection.hoveredId).toBe('b');
	expect(opacityOf('a')).toBe(0.25);
});
it('pointerleave clears the hover only', () => {
	mount('mark'); selectRing('a'); pointer('pointermove', 'b'); pointer('pointerleave', null);
	expect(selection.hoveredId).toBeNull();
	expect(selection.selectedId).toBe('a');
});
it('touch pointers never hover', () => {
	mount('mark'); pointer('pointermove', 'b', 'touch');
	expect(selection.hoveredId).toBeNull();
});
it('ignores pointer events outside the mark view', () => {
	mount('layout'); pointer('click', 'b'); pointer('pointermove', 'b');
	expect(selection.selectedId).toBeNull();
	expect(selection.hoveredId).toBeNull();
});
```

`opacityOf(id)` reads `.item.opacity` from the last result's `ringItems`.

Add to `preview-presenter.export.svelte.spec.ts`:

```ts
it('exports no highlight: PNG and SVG match the unselected mark', async () => {
	// mount in the 'mark' view, export PNG + SVG with selection null, then selectRing('test-ring')
	// with a second ring present so dimming would show; export again.
	// expect PNG data URLs equal and SVG texts equal; expect SVG text not to contain 'opacity'.
});
```

Write the body with `withCapturedDownloads`, add a second ring to `composition.rings`, and read the SVG text via `await blobs[i].text()`.

- [ ] **Step 5: Run them and watch them fail**

Run: `bunx vitest --run src/lib/components/preview-presenter.selection.svelte.spec.ts src/lib/components/preview-presenter.export.svelte.spec.ts`
Expected:
- the highlight, click, hover and leave tests FAIL, because the presenter has no listeners and no dimming;
- the export test may already PASS, since exports render off screen. That is acceptable: it pins decision 2 and stays as a regression guard. Note it in the ledger.

- [ ] **Step 6: Implement in `preview-presenter.svelte.ts`**

- Keep `let shownRings: RenderResult['ringItems'] = []`, set from the visible render's result.
- In the render `$effect`, after `pipeline.render`:
  - when `getView() === 'mark'`, read `highlightedRingId()`;
  - if the id is in the result's `ringItems`, call `highlightRings(ringItems, new Set([id]))`;
  - do this before `paintBackground`.
- Listeners on `canvas` in `attach`, removed in the teardown:
  - `pointermove`: ignore unless the view is `mark`; ignore `touch`; `hoverRing(ringAtPoint(...))`; set `canvas.style.cursor` to `pointer` or `''`;
  - `pointerleave`: `hoverRing(null)` and clear the cursor;
  - `click`: ignore unless the view is `mark`; `openRingFromCanvas(ringAtPoint(...))`.
- Each point is `scope.view.viewToProject(new paper.Point(e.offsetX, e.offsetY))`.

- [ ] **Step 7: Run Step 5's command and the existing presenter specs.** Expected: all PASS.

Run: `bunx vitest --run src/lib/components/preview-presenter src/lib/geometry/ring-hit.svelte.spec.ts`

- [ ] **Step 8: Commit**

```bash
git add src/lib/geometry/ring-hit.ts src/lib/geometry/ring-hit.svelte.spec.ts src/lib/components/preview-presenter.svelte.ts src/lib/components/preview-presenter.selection.svelte.spec.ts src/lib/components/preview-presenter.export.svelte.spec.ts
git commit -m "feat(m3): highlight the selected ring in the canvas and pick rings by click"
```

---

### Task 3: Ring row and list

**Files:**
- Create: `src/lib/shadcn/ui/dropdown-menu/**`, via the CLI
- Modify: `src/lib/components/RingEditor.svelte`, the header row
- Modify: `src/lib/components/RingEditor.svelte.spec.ts`
- Modify: `src/routes/(app)/editor/+page.svelte`, the header hint and the add button
- Modify: `src/routes/(app)/editor/page.svelte.spec.ts`, if it uses the delete or duplicate testids
- Modify: `messages/it.json`, `messages/en.json`
- Modify: the e2e files that click `ring-duplicate-*` / `ring-delete-*`. Today these are `empty-start`, `views`, `history`, `curves`, `colors` and `mark` `.e2e.ts`: add a click on `ring-menu-{i}` before each.

**Interfaces:**
- Consumes:
  - from Task 1: `selection`, `selectRing`, `hoverRing`, `ringExceptionCount`;
  - `resolveRingColor` from `$lib/color/ring-color`;
  - `findCurve` from `$lib/state/curve-links`;
  - `PathThumbnail`.
- Produces testids:
  - `ring-row-{i}`, the listitem, carrying `aria-current="true"` when selected and `data-hovered` when hovered;
  - `ring-thumb-{i}`, or `ring-thumb-empty-{i}` when there is no curve;
  - `ring-exceptions-{i}`, with text `*N`;
  - `ring-swatch-{i}`;
  - `ring-menu-{i}`, plus the existing `ring-duplicate-{i}` and `ring-delete-{i}`;
  - `rings-add`.

**Messages (IT / EN):**

| key | it | en |
| --- | --- | --- |
| `editor_rings_order` | dall'interno all'esterno | inside out |
| `editor_ring_actions` | Azioni anello | Ring actions |
| `editor_ring_exceptions` | {count} eccezioni | {count} exceptions |
| `editor_ring_add` | Aggiungi anello → Tracciati | Add ring → Paths |

Check the EN tab name for Tracciati in `en.json` (for example the `nav_*` key) and use the same word.

- [ ] **Step 1: Add the dropdown menu**

Run: `bunx shadcn-svelte@latest add dropdown-menu -y`
Expected: the files are written under `src/lib/shadcn/ui/dropdown-menu/` and no dependency is added (bits-ui ^2.16.3 is already present). If the CLI cannot run, ledger a ruling and write the minimal wrapper over `bits-ui`'s `DropdownMenu` (Root, Trigger, Content, Item) in the same folder.

- [ ] **Step 2: Write the failing RingEditor tests** (append to `RingEditor.svelte.spec.ts`)

```ts
it('shows the exception count only when the ring has exceptions', async () => {
	composition.rings = [{ ...plainRing('r'), copiesOverride: 6, colorOverride: '#ff0000' }];
	render(RingEditor, { ring: composition.rings[0], index: 0 });
	await expect.element(page.getByTestId('ring-exceptions-0')).toHaveTextContent('*2');
	await expect.element(page.getByTestId('ring-exceptions-0')).toHaveAccessibleName('2 exceptions');
});
it('hides the exception count on a plain ring', ...)  // queryByTestId → not in document
it('shows the thumbnail of the ring curve', ...)        // ring-thumb-0 present (builtin-0)
it('shows an empty thumbnail when the ring has no curve', ...) // curveId: null → ring-thumb-empty-0
it('duplicates and deletes from the actions menu', async () => {
	// click ring-menu-0 → ring-duplicate-0 → expect composition.rings length 2;
	// click ring-menu-0 → ring-delete-0 → expect the deleted toast as the existing delete test does
});
it('selects the ring when its row is clicked', async () => {
	// click the trigger (the ring name text) → selection.selectedId === 'r'
	// and ring-row-0 has aria-current="true"
});
it('hovering the row highlights the ring', async () => {
	// userEvent.hover(ring-row-0) → selection.hoveredId === 'r'; userEvent.unhover → null
});
```

Also update every existing test in this file that clicks `ring-duplicate-0` or `ring-delete-0` so that it opens `ring-menu-0` first. In `beforeEach`, add `selectRing(null); hoverRing(null)`.

- [ ] **Step 3: Run them and watch them fail**

Run: `bunx vitest --run src/lib/components/RingEditor.svelte.spec.ts`
Expected: FAIL, with the new testids missing.

- [ ] **Step 4: Implement the row in `RingEditor.svelte`**

- Header order:
  1. drag handle;
  2. trigger (caret, thumbnail, truncated name; `onclick={() => selectRing(ring.id)}`);
  3. `*N` badge;
  4. swatch;
  5. `[...]` DropdownMenu with Duplica (`Copy` icon) and Elimina (`Trash`, destructive), using the existing handlers.
- The listitem gets:
  - `data-testid="ring-row-{index}"`;
  - `aria-current` when `selection.selectedId === ring.id`, with a visible ring or border style;
  - `data-hovered` when `selection.hoveredId === ring.id`, with a muted background;
  - `onpointerenter` → `hoverRing(ring.id)` unless the pointer is touch, and `onpointerleave` → `hoverRing(null)`.
- Bind the row element. Add an `$effect` that calls `el.scrollIntoView({ block: 'nearest' })` when the ring becomes selected and `open` is true (decision 4).
- Run the autofixer until it is clean, ignoring the pre-existing `$effect` suggestion on `open`.

- [ ] **Step 5: Run Step 3's command.** Expected: PASS.

- [ ] **Step 6: Editor page**

In `editor/+page.svelte`:
- the trigger snippet becomes `{m.editor_rings()} <span class="text-xs text-muted-foreground">({m.editor_rings_order()})</span>`;
- after the list, add a `rings-add` button (variant ghost, `Plus` icon) that calls `goto(resolve('/paths'))`.

Test in `src/routes/(app)/editor/page.svelte.spec.ts`: `it('links the add-ring button to Tracciati')`. Mock `$app/navigation`'s `goto` (check how `layout.svelte.spec.ts` does it), click `rings-add`, and expect `goto` to have been called with a path ending in `/paths`. Watch it fail before Step 6, then pass after.

Run: `bunx vitest --run "src/routes/(app)/editor/page.svelte.spec.ts"`
Expected: PASS.

- [ ] **Step 7: Update the e2e files**

In each e2e that clicks `ring-duplicate-{i}` / `ring-delete-{i}`, insert `await page.getByTestId('ring-menu-{i}').click();` first. List them with `grep -rln "ring-duplicate-\|ring-delete-" src/routes`.

Run: `bun run test:e2e`
Expected: all pass, with the same count as main (55) at this point.

- [ ] **Step 8: Commit**

```bash
git add -A src/lib/shadcn/ui/dropdown-menu src/lib/components/RingEditor.svelte src/lib/components/RingEditor.svelte.spec.ts "src/routes/(app)/editor" messages src/routes
git commit -m "feat(m3): ring rows with thumbnail, exceptions, colour and actions menu"
```

---

### Task 4: End-to-end selection and the final gate

**Files:**
- Create: `src/routes/(app)/rings-selection.e2e.ts`

**Interfaces:**
- Consumes: everything above, via testids.

- [ ] **Step 1: Write the e2e** (it runs against the built app; the code already exists, so the expected first run is PASS and any failure is a real bug)

Helpers:
- `inkPoint(page)`: `page.evaluate` on the `app-canvas` `canvas`. Scan the row through the vertical centre, from the left edge to the centre, with `getImageData(x, h/2, 1, 1)`, and return the first CSS-pixel `x` whose pixel differs from the corner pixel (the background).
- Convert it to a page position with the canvas bounding box. Because `getImageData` works in buffer pixels, divide by `canvas.width / rect.width`.

Tests:
- `clicking a ring in the canvas opens its card`:
  1. Start from "Parti dal marchio Bettona" (testid from `empty-start.e2e.ts`), then go to `/editor`.
  2. Close every card first: for each `ring-name-{i}` that is visible, click its row trigger.
  3. Click `inkPoint`. That is the outermost ring, which is the last index.
  4. Expect `ring-name-3` to be visible and `ring-row-3` to have `aria-current="true"`.
- `clicking a row dims the other rings`:
  1. Take a canvas `toDataURL()`.
  2. Click the row trigger of `ring-row-0`.
  3. Take another snapshot and expect it to differ.
  4. Click the canvas corner (no ring), and expect the snapshot to equal the first one again.
- `the PNG export has no highlight`:
  1. On `/composition`, export the PNG through ExportSection with `page.waitForEvent('download')`, and read the bytes.
  2. Go to `/editor`, select ring 0 through its row, and go back to `/composition`.
  3. Export again and expect identical bytes.
- `selecting does not add an undo step`: after the start, wait 500 ms and click `history-undo` until it is disabled. Then select through a row and through a canvas click, wait 500 ms, and expect `history-undo` to still be disabled.

Selectors: the Bettona start door is `empty-mark-bettona`. ExportSection's PNG button has no testid: select it by its role and name, as the existing export e2e (if any) does, or add `data-testid="export-png"` in this task.

- [ ] **Step 2: Run it**

Run: `bunx playwright test rings-selection`
Expected: 4 passed. On a failure, use systematic-debugging; never loosen the assertion.

- [ ] **Step 3: Commit**

```bash
git add "src/routes/(app)/rings-selection.e2e.ts"
git commit -m "test(m3): e2e for ring selection between list and canvas"
```

- [ ] **Step 4: Full gate**

Run, in order and never in parallel:
1. `bun run check`. Expected: 0 errors.
2. `bunx vitest --run`. Expected: all green. If the first run fails with "Failed to fetch dynamically imported module", rerun once.
3. `bun run test:e2e`. Expected: 59 passed (55 + 4).
4. The autofixer on `RingEditor.svelte` and `editor/+page.svelte`.
5. `bunx eslint` and `bunx prettier --check` on the touched files.

- [ ] **Step 5: Browser check (IT and EN)** with the dev server:
- the row shows its parts;
- clicking a row dims the others;
- hovering the canvas highlights the ring and sets the pointer cursor;
- clicking a ring opens its card and scrolls to it;
- clicking the empty canvas deselects;
- the Composizione view has no dimming;
- the console is clean.
