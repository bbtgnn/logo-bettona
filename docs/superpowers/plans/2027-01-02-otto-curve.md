# Eight Base Curves Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tracciati offers the eight base curves of the Bettona mark, not eleven, and no saved work changes.

**Architecture:** Curves 9, 10 and 11 move from `BUILTIN_CURVES` to `RETIRED_CURVES`, which no list shows. The library drops them when it loads; the composition, which loads after it and is the only one that knows what the rings cite, puts back those in use as custom curves (`linkToLibrary`, where old saves already get their curves). A stored id never changes.

**Tech Stack:** Svelte 5 runes, TypeScript, paraglide, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2027-01-02-percorso-intero-design.md`, 5.6 and 6 (PR 1 of its point 8); `docs/adr/0006-shapes-live-in-the-library.md`.

**Found before writing this plan** (read in the code of `main` = `3098521`):

| What                   | Found                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who uses the three     | No preset and no default. Only works where the designer chose them, and old ones that started from the arc (curve 11)                                   |
| A work that cites them | May have no saved library at all: it is written only when it changes, and today the code supplies the eleven. So the three shapes must stay in the code |
| A saved library        | Holds them with `builtin: true`. A base curve was never editable, so the copy in the code is the same shape                                             |
| `curveName`            | Goes by the id (`builtin-9`), not by the flag: a retired curve turned custom could be renamed and would still show "Curva 10"                           |
| Stored version         | Stays 2. Loading is idempotent, so no migration is needed, and a tab still on the old version can go on saving                                          |

## Decisions

1. **The custom curve keeps its id and its name** ("Curva 10"), in the language of the moment, and a number after it if another curve has that name. From then on it is renamed, edited and deleted like the others. (Other way: a new id, which would touch every ring, track and undo step that cites it.)
2. **Only curves in use are put back.** Who never used them sees eight and nothing else. (Other way: all three among the custom ones, for everybody.)
3. **No notice.** The mark is the same and the curve is where custom curves are. (Other way: the notice of old saves, "Le forme degli anelli ora sono curve".)
4. **The tests that start from `builtin-10` stay as they are** (`names`, `effects`, `timeline`): they become works saved before this change.
5. **The dashed outline stays** for a custom curve that is not in use; it goes with PR 2, which takes away the page that shows it. With the Bettona mark no base curve is dashed any more.
6. **Final review by me, without an agent:** one rule in one place, and tests on real saves. The `opus` agent is for PR 2, where the structure changes.

## Global Constraints

- Branch `feat/otto-curve` from `main`, in this folder. The user's server on port 5173 shows the changes live; do not stop it.
- **Saved data and exported files do not change,** nor their formats.
- Italian and English, same keys, none unused. No new text is needed.
- No `rm`. No agent without asking. A defect found on the way: report it, the user decides.
- Never two client runs at once, nor client with e2e, nor `bun run check` beside vitest or e2e. Server and client may run together.
- Commits in English with the `Co-Authored-By` line. PR text in Italian. The user opens and merges the PR.

## Review Focus

1. **A work on curve 10 and no saved library:** the ring has its shape, and the curve is among the custom ones. (Task 2)
2. **A curve put back, then no longer used:** it stays in the library at the next visit; it is the designer's now. (Task 2)
3. **A curve put back, then deleted while in use:** the ring gets its copy, as for any custom curve, and the deleted one does not come back at the next visit. (Task 2)
4. **The designer already has a curve called "Curva 10":** two names, never two equal ones. (Task 2)
5. **Another tab still on the old version writes the library:** the curve in use may be missing in this tab until it is reloaded; the reload puts it back. Accepted: it takes two versions open at once, and nothing is lost. (Task 2, the reload)

---

### Task 1: A curve has the name of a base curve only while it is one

**Files:**

- Modify: `src/lib/state/curve-name.ts`
- Test: `src/lib/state/curve-name.svelte.spec.ts`

**Interfaces:**

- Produces: `baseCurveName(id: string): string | null`, the translated name that goes with the id; `curveName(entry: PathLibraryEntry): string`, which uses it only when `entry.builtin`.

- [ ] **Step 1: Branch and documents.** `git switch -c feat/otto-curve`; commit the report of 1 January, the spec and this plan: `docs: second critique, whole-path proposal and plan of the eight curves`.
- [ ] **Step 2: Take the "before"** (`.superpowers/sdd/2027-01-02-otto-curve/same.mjs before`), while the folder still runs the old code: with the library empty and with the eleven saved, a mark of three rings on `builtin-8`, `builtin-9` and `builtin-10`; save the SVG exported from Composizione and a picture of the Tela.
- [ ] **Step 3: Write the failing test**

```ts
it('goes by the name of its own once it is no longer a base curve', () => {
	switchLocale('it');
	expect(curveName({ ...BUILTIN_CURVES[1], name: 'Onda', builtin: undefined })).toBe('Onda');
});
```

- [ ] **Step 4: Run it.** `RED=1 bash .superpowers/sdd/2026-12-30-tastiera-lettori/t.sh "" "src/lib/state/curve-name.svelte.spec.ts"`. Expected: FAIL, "Curva 2" instead of "Onda".
- [ ] **Step 5: Implement** the two functions.
- [ ] **Step 6: Run it, with `path-library.duplicate.svelte.spec.ts`.** Expected: PASS.
- [ ] **Step 7: Commit** `fix: a curve that is not a base one shows its own name`.

### Task 2: Eight base curves, and the others only for who uses them

**Files:**

- Modify: `src/lib/state/builtin-curves.ts`, `src/lib/state/composition-persistence.svelte.ts` (`linkToLibrary`), the comment in `src/lib/state/default.ts`
- Test: `src/lib/state/builtin-curves.spec.ts`, `default.spec.ts`, `ring-curves.spec.ts`, `curve-name.svelte.spec.ts`, `path-library.svelte.spec.ts`, `composition-persistence.svelte.spec.ts`, `src/routes/(app)/curves.e2e.ts`
- Follow the new number: `src/routes/paths/page.svelte.spec.ts`, `src/routes/paths/path-manager.e2e.ts`, `src/lib/components/RingEditor.svelte.spec.ts`, `src/lib/components/MarkSection.svelte.spec.ts`
- Docs: `docs/adr/0006-shapes-live-in-the-library.md`, `.planning/codebase/STRUCTURE.md`

**Interfaces:**

- Consumes: `baseCurveName` (Task 1); `linkRings`, `freeName`, `asConversion`, `withoutHistory` as they are.
- Produces: `BUILTIN_CURVES` (8), `RETIRED_CURVES: PathLibraryEntry[]` (`builtin-8`, `-9`, `-10`, without `builtin`), `withBuiltinCurves(entries)`, which now also drops what is marked as base and is not one of the eight.

- [ ] **Step 1: Write the failing tests, server.** In `builtin-curves.spec.ts`:

```ts
expect(BUILTIN_CURVES).toHaveLength(8);
expect(RETIRED_CURVES.map((c) => c.id)).toEqual(['builtin-8', 'builtin-9', 'builtin-10']);
expect(RETIRED_CURVES.some((c) => c.builtin)).toBe(false);
expect(RETIRED_CURVES[2].path).toEqual(DEFAULT_RING_PATH);

it('drops a retired base curve, and keeps it once it is a custom one', () => {
	const [nine, ten] = RETIRED_CURVES;
	const out = withBuiltinCurves([{ ...nine, builtin: true }, ten]);
	expect(out.map((c) => c.id)).toEqual([...BUILTIN_CURVES.map((c) => c.id), 'builtin-9']);
});
```

In `ring-curves.spec.ts` and `default.spec.ts` the arc is looked for in `[...BUILTIN_CURVES, ...RETIRED_CURVES]`; the expected results do not change.

- [ ] **Step 2: Write the failing tests, client.** In `composition-persistence.svelte.spec.ts`, a `describe('curves that are no longer base ones')`. `saved(...ids)` stores a version 4 composition with a ring for each id, before `createPersistedComposition(key, makeComposition())`:

```ts
it('a ring keeps its shape, and its curve becomes a custom one', () => {
	saved('builtin-9', 'builtin-0');
	const state = createPersistedComposition(key, makeComposition());
	expect(state.rings.map((r) => r.curveId)).toEqual(['builtin-9', 'builtin-0']);
	expect(userCurves()).toMatchObject([
		{ id: 'builtin-9', name: 'Curva 10', path: RETIRED_CURVES[1].path }
	]);
	flushSync();
	expect(storedData('path-library').entries.map((e: { id: string }) => e.id)).toContain(
		'builtin-9'
	);
});
```

and, each with its own assertions: an arrival on `builtin-8` is put back too; nothing is added when no ring cites them; with a custom curve already called "Curva 10" the name is "Curva 10 2"; loading again adds nothing and keeps a new name; once put back, it stays when no ring uses it; deleted with `removeEntry` and not cited, it does not come back; `history.commit()` is `null` after loading. In the test "names the new curves", the expected names become `['Petali', 'Petali · arrival', 'Ring 2', 'Curve 11', 'Curve 11 · arrival']`, in the order the library has them.

In `path-library.svelte.spec.ts`: `11` becomes `8`; a stored library with the eleven marked as base loads with eight, and the old value is in `bettona-backup:path-library:v2`.

- [ ] **Step 3: Run them.** `RED=1 bash …/t.sh "src/lib/state/builtin-curves.spec.ts src/lib/state/ring-curves.spec.ts src/lib/state/default.spec.ts" "src/lib/state/composition-persistence.svelte.spec.ts src/lib/state/path-library.svelte.spec.ts"`. Expected: FAIL (`RETIRED_CURVES` does not exist; then 11 instead of 8).
- [ ] **Step 4: Implement.** In `linkToLibrary`:

```ts
// The base curves of before come back, as the designer's own, only for the rings that use them.
const names = pathLibrary.entries.map(curveName);
const retired = RETIRED_CURVES.filter((c) => !pathLibrary.entries.some((e) => e.id === c.id)).map(
	(c) => {
		const name = baseCurveName(c.id)!;
		return {
			...structuredClone(c),
			name: freeName((n) => (n === 1 ? name : `${name} ${n}`), names)
		};
	}
);
const { rings, added } = linkRings(c.rings, [...pathLibrary.entries, ...retired] /* as today */);
const cited = rings.flatMap((r) => [r.curveId, r.arrivalCurveId]);
const entering = [...retired.filter((c) => cited.includes(c.id)), ...added];
```

`entering` takes the place of `added` in what follows.

- [ ] **Step 5: Run them again.** Expected: PASS.
- [ ] **Step 6: Follow the new number.** Where a test wants "a base curve that no ring uses", 9 becomes 8 (`builtin-7`) and 10 becomes 7 (`builtin-6`); in `RingEditor.svelte.spec.ts` "Curve 11" becomes "Curve 8"; in `MarkSection.svelte.spec.ts` `builtin-9` becomes `builtin-3`. `curve-name.svelte.spec.ts` looks at `BUILTIN_CURVES[7]`, "Curve 8".
- [ ] **Step 7: Write the e2e** in `curves.e2e.ts`, "a mark on a curve that is no longer a base one": a saved library with the eleven and one ring on `builtin-9`. In Tracciati the base list has 8 rows; `custom-name-builtin-9` says "Curva 10"; the header says "Curva 10 · curva personalizzata · usata da: Anello 1". Rename it "Mia", reload: still "Mia", still used by Anello 1. No page error.
- [ ] **Step 8: Run all.** `t.sh all all`, then `e.sh` on `curves`, `path-manager`, `names`, `effects`, `timeline`, `persistence`. Expected: PASS, with decision 4 untouched.
- [ ] **Step 9: Documents.** ADR 0006 gains one line under Consequences: a base curve taken off the list stays in the code, and becomes a custom one in the works that cite it. `STRUCTURE.md` names `RETIRED_CURVES`.
- [ ] **Step 10: Commit** `feat: eight base curves, those of the Bettona mark`.

### Task 3: Proof, gate and push

- [ ] **Step 1: Same image.** `same.mjs after`, then compare. Expected: the SVG files are byte for byte those of Task 1, Step 2, in both cases; the pictures are equal.
- [ ] **Step 2: Look at it,** at 1440×900 and 390×844, in Italian and English: eight rows; with the Bettona mark every base curve says ×1 and none is dashed; the saved work of Step 1 shows its three curves among the custom ones.
- [ ] **Step 3: Gate.** `caffeinate -is bash .superpowers/sdd/2027-01-01-chiarezza-e-rifiniture/gate.sh`. Expected: check 0 errors, server, client and e2e all passed. Put the new totals in the "Expected there" line of `.planning/codebase/TESTING.md`.
- [ ] **Step 4: Read the whole diff again** against the spec and the Review Focus, and look in it and in the commit messages for names that must not be on GitHub.
- [ ] **Step 5: Push** `feat/otto-curve`; give the user the compare link, the title and the text in Italian.
