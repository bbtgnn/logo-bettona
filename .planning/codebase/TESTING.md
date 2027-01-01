# Testing

**Analysis date:** 2027-01-01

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
- `bun run check` writes `src/lib/paraglide` again with rules that are not the app's (defect 81 of `docs/reports/2026-12-29-critica-ui-ux.md`): a dev server that is already running goes to English, and e2e tests run against it fail. Restart it. A build is not affected.
- The first client run in a fresh checkout may fail while Vite prepares the dependencies: run it again.
- One file: `bunx vitest --run --project client src/lib/state/history.svelte.spec.ts`. Playwright filters match the whole path, folder names included.
- Playwright builds the app and serves it on port 4173. If something already uses that port, it tests that instead.

## On GitHub

`.github/workflows/deploy.yml` runs types, server, client and e2e at every push, on any branch. On `main` the site is published only if all of them pass: otherwise the one before stays online.

- **Expected there:** 551 server; client 1311 passed and 1 skipped of 1312 (1314 on the Mac); e2e 261 passed and 2 skipped, in three parts. Chromium on Linux does not record MP4: the tests that need it are skipped, or do not exist. One more skipped is something to look into. Playwright writes its totals in the annotations; those of server and client are only in the log, which asks for a login.
- **An e2e that fails gets two more tries,** and is listed as "flaky" if it then passes. The others get none. If a run is red for no reason: "Re-run failed jobs", on its page. On `main` only the latest run can be published this way: an older one stops before publishing.
- **Reading a failure without logging in:** the logs ask for it, the annotations do not. `https://api.github.com/repos/bbtgnn/logo-bettona/actions/runs?branch=<branch>`, then `/actions/runs/<id>/jobs`, then `/check-runs/<job id>/annotations`. At most 60 requests an hour.
- The test jobs stay on Ubuntu 24.04 because Playwright 1.58 cannot install its Chromium on a newer one. When Playwright is updated, look at that line too.
- A `test.only` left behind fails the run (`forbidOnly`).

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
- `kaleidoscope-picture.svelte.spec.ts`: preview, PNG and SVG of the kaleidoscope are one picture: same background up to the corners, no line between the wedges, the same cut at any size.
- `persistence.e2e.ts`: an old project opens as it was, and playing writes nothing.
- `look.e2e.ts`: every control has 4 px corners, an edge of at least 3:1 and none of the browser's blue; the Tela has square corners.
- `screens.e2e.ts`: from 320 to 1280 px, lying down and at 400 % zoom too, nothing is cut or covered, and the mark stays in sight. Tailwind is not loaded in the client tests: anything about size or place is an e2e.
- `keyboard.e2e.ts`: everything can be done from the keyboard, the focus never falls on the page's body, and no two controls have the same name.
- `video.e2e.ts`: the recorded file has the right size, length, frames and sound.

## Not covered

Safari and Firefox (all tests use Chromium), a real microphone, and drawing programs that open the SVG. MP4 is tested on the Mac only, in the gate.
