# Testing

**Analysis date:** 2026-12-28

## Three kinds

| Kind       | Files              | Runs in             | Command                              |
| ---------- | ------------------ | ------------------- | ------------------------------------ |
| **server** | `*.spec.ts`        | Node                | `bunx vitest --run --project server` |
| **client** | `*.svelte.spec.ts` | Chromium, headless  | `bunx vitest --run --project client` |
| **e2e**    | `*.e2e.ts`         | Chromium, built app | `bunx playwright test`               |

- The name decides where a test runs: anything that touches the DOM, a canvas, `PointerEvent` or paper.js needs `.svelte.spec.ts`. One exception: `animation.svelte.spec.ts` runs in Node (see `vite.config.ts`).
- Tests sit beside the file they test. Shared data and helpers are in `fixtures/` folders.
- Every test must assert something (`requireAssertions`).

**The gate** before a pull request: `bun run check` with 0 errors, both vitest projects, `bun run build`, all e2e. `bun run lint` is not part of it: the repository has old errors (see [CONCERNS](CONCERNS.md)).

## Running them

- Server and client can run side by side. Never two client runs at once, nor client and e2e, nor `bun run check` beside vitest: they slow each other down until tests time out for no reason.
- The first client run in a fresh checkout may fail while Vite prepares the dependencies: run it again.
- One file: `bunx vitest --run --project client src/lib/state/history.svelte.spec.ts`. Playwright filters match the whole path, folder names included.
- Playwright builds the app and serves it on port 4173. If something already uses that port, it tests that instead.

## Writing them

- `localStorage` is emptied before each client file (`src/vitest-setup-client.ts`), because stores load when they are imported.
- Stores are single objects shared by the whole file: put back what a test changes.
- `vi.resetModules()` does nothing in the browser project. For a fresh copy of a module, import it with a different address each time: ``import(`./history.svelte.ts?fresh=${n}`)``.
- For a project with curves and rings use `project()`, `ring()` and `curve()` from `state/fixtures/curve-project.ts`; for old saves `state/fixtures/saved-projects.ts`; for a song `state/fixtures/wav.ts`.
- To compare pictures use `components/fixtures/pixels.ts` (`samePicture`, `movedBy`, `repeatsEvery`): real drawings, not mocks of paper.js.
- e2e tests write a saved project to `localStorage`, reload, and look at what the person sees. The newer ones also fail on any error in the page (`pageerror`): do the same in new files.
- Prefer `data-testid` or the visible name to a CSS class.

## Tests that guard a rule

- `messages-parity.spec.ts`: same keys in both languages, and no text without use.
- `curve-history.svelte.spec.ts`: random sessions of operations and undo; no ring may ever cite a missing curve.
- `persistence.e2e.ts`: an old project opens as it was, and playing writes nothing.
- `video.e2e.ts`: the recorded file has the right size, length, frames and sound.

## Not covered

Safari and Firefox (all tests use Chromium), a real microphone, and drawing programs that open the SVG. `audio.e2e.ts`, "the microphone survives Stop", fails about once in ten runs: the fake microphone beeps rarely.
