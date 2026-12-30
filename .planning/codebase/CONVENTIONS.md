# Conventions

**Analysis date:** 2026-12-30

## Style

- Prettier decides the form: tabs, single quotes, no trailing commas, 100 columns.
- TypeScript strict. No `any` in the app's code; saved data comes in as `unknown` and goes through a `normalize…` function.
- Code, comments, tests, commits and documents for developers are in English. The interface is in Italian and English. Names of sections and features stay as the interface says them in Italian (Tela, Singolo, Anelli).

## Names

- Components `PascalCase.svelte`; other files `kebab-case.ts`; `.svelte.ts` only for files that use runes.
- `setX` changes state, `normalizeX` makes data valid, `createX` builds something with a life of its own, `buildX` returns a new value.
- Use the words of [`CONTEXT.md`](../../CONTEXT.md), and avoid the ones it says to avoid.

## State

- A store is one exported `$state` object plus the functions that change it. Components call the functions; only they and `normalize` know the limits of a value, so a saved value obeys the same rules as a slider.
- Always `createPersisted` for what must survive a reload. Never `localStorage` directly; the language (`locale-storage.ts`) is the one exception, with a raw read of the old Manual colours in `composition-persistence.svelte.ts`.
- Rings are followed by `id`, never by position, in anything saved or that lasts longer than one call.
- `null` or an absent field means "follows the mark". A default written into a ring is an **Exception** by mistake.
- A change made by the app and not by the person goes inside `withoutHistory`. Something that must be undone as one thing goes through `withUndoNotice` (`undo-toast.ts`).
- Actions that can be refused return the reason as a code (`RingCurveError`), and the interface translates it.

## Svelte

- Runes only. `$derived` for what follows from state, `$effect` only to reach outside Svelte (canvas, audio, storage).
- A small paper.js preview uses the `paperCanvas` attachment, which owns the scope's life. After drawing on another scope, the visible one must be active again.
- What changes on an upright phone is CSS, with the variant `phone:` (`routes/layout.css`); `phone.current` (`state/screen.svelte.ts`) is only for what CSS cannot do. No other width of ours decides what a phone is. A part that depends on its own room uses a container query (`@container`), because the panel is as narrow on a tablet as on a phone.
- Links and redirects use `resolve()` from `$app/paths`: the site lives under `/logo-bettona/`.
- `src/lib/state/animation.ts` re-exports `animation.svelte.ts`, and `composition.ts` re-exports the saved composition: import from these two.

## Texts

- Every visible text is `m.some_key()`; never a string in the component, never a key built from pieces.
- A key starts with its area: `animate_`, `editor_`, `tela_`, `layout_`, `export_`, `toast_`.
- Texts say what happened and what to do, without internal words (driver, layer, track).

## Errors

- What the person can act on becomes a notice (`showToast`) or a line beside the control.
- Blocked storage, a refused microphone, or a song that does not decode never stop the app.
- `render` throws `RenderPipelineError` for wrong input, and returns `warnings` for a ring it had to skip.

## Comments

- They say why, or what a reader cannot see from the code: a browser's habit, an order that matters, an old format.
- A decision with alternatives worth remembering is an ADR, not a comment.

## Commits

`type(area): sentence`, in English: `fix(z1): …`, `docs(a5): …`. One pull request per plan, merged into `main` as one commit.
