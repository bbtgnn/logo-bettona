# Tests before publishing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (native mode, the user's choice for every PR). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A push on `main` goes online only if type check, unit, component and e2e tests pass on GitHub; the same tests run on every branch, before the PR is merged.

**Architecture:** One workflow, the one that exists. Two test jobs run beside the build, `deploy` waits for all of them and exists only on `main`. The suites have never run on Linux, so the order is: remove what is known to break there, run everything five times on a branch, fix what fails, and only then call it a gate.

**Tech Stack:** GitHub Actions (`ubuntu-latest`), bun, vitest (node + Chromium), Playwright. No new dependency.

**Spec:** none in the repo. The request is "tests before publishing", offered at the end of Z1; the facts are in the table below.

**Found before writing this plan** (main `33da594`; a throwaway clone on the user's Mac, with `CI=true GITHUB_ACTIONS=true`):

| What                                    | Found                                                                                                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh checkout, first run ever          | check 0 errors, 508 server, 1041 client, 117 e2e: all pass                                                                                                                                                          |
| Browser in English, UTC (as on GitHub)  | client 1041 pass: language is not a risk                                                                                                                                                                            |
| **Browser without MP4** (likely, Linux) | 2 client tests fail for certain, and **3 e2e are skipped, the WebM one too**: with a single format there is no menu, and `choose()` reads that as "not offered". Nobody would count the frames of a video on GitHub |
| A defect of the app, found on the way   | WebM, microphone lost in the first tenth of a second: a file of 110 bytes that does not open is saved as good. Lost later: fine. MP4: always fine                                                                   |
| e2e with 2 workers, in 3 parts          | 43, 44 and 47 s. Alone, 2 workers would need about 135 s                                                                                                                                                            |
| Slowest e2e                             | the two whole videos, 10 and 12 s, with a limit of 30 s per test                                                                                                                                                    |
| Build                                   | 18 s here, 34 s on GitHub: about twice as slow there. Playwright gives build and server 60 s in all                                                                                                                 |
| Logs without login                      | refused (403). **Annotations are readable**, and vitest and Playwright can write failures there (10 per step at most)                                                                                               |
| Who may publish                         | the `github-pages` environment accepts `main` only: a branch cannot go online, even by mistake                                                                                                                      |
| Warning on every run today              | `actions/checkout@v4` and the uploader target Node 20, deprecated; they still work                                                                                                                                  |

## Decisions (for the user)

1. **When the tests run:** at every push, on every branch. Only `main` is published. The agent reads the result before giving the PR link, and the PR shows the same tick. (Other way: only on PRs, so the first answer comes after the PR is open.)
2. **What blocks publishing:** all of it, e2e included, once it has passed 5 times out of 5 on GitHub. If the tests that record video or play sound in real time cannot get there, they go in a job of their own that reports and does not block; the user is told which. (Other way: only check, server and client block.)
3. **A test that fails by chance:** on GitHub an e2e gets two more tries, and is listed as "flaky" if it needs them. The others get none. If a publication is blocked for no reason, "Re-run failed jobs" on GitHub starts it again; meanwhile the site stays as it was.
4. **Time:** e2e in three parallel jobs. Publishing takes about 3 or 4 minutes instead of a bit more than one. This is an estimate, Task 2 measures it. (Other way: a single e2e job, simpler, 6 or 7 minutes.)
5. **MP4 on Linux:** accepted if missing. WebM is tested on GitHub, MP4 on the Mac in the gate before each PR, as today. The expected number of skipped tests is written in `TESTING.md`, so that one more is noticed. (Other way: a macOS job for the videos.)
6. **The WebM defect:** not fixed here, a line in `CONCERNS.md`. The test loses the microphone later, when both formats have sound.
7. **The e2e keep their own build,** without `BASE_PATH`: 33 addresses in the tests start with `/`. What only breaks under `/logo-bettona/` is still found by the look at the live site after the merge. A line in `CONCERNS.md`.
8. **Versions:** `checkout` goes to v7, which a branch can try. `upload-pages-artifact` and `deploy-pages` stay: the second can only be tried by publishing.

**Out of scope, on purpose:** protecting `main` on GitHub (a setting of the owner's, `bbtgnn`; a red `main` does not go online anyway); lint; Safari and Firefox; caches; the song late in Safari; `stash@{0}`.

## Global Constraints

- **Nothing changes in the app:** no file of `src` outside specs, e2e and fixtures.
- **No test is loosened to turn green.** A tolerance changes only with the numbers measured on both systems beside it, and only if the test still fails when the thing it guards is broken on purpose.
- **A failure that is a defect of the app** stops the work: the user decides.
- Locally the commands and their results stay the same: 508 server, 1041 client, 117 e2e, no retries.
- Pushes go to `feat/ci-test` only. The user opens and merges the PR.
- The public API allows 60 requests an hour: one for all the jobs of a run, annotations only where needed.
- Code, plan and commits in English; PR text and `README.md` in Italian.

## Changed while doing it

- **The app does change, in one point:** the tests on GitHub found that a WebM loses its last frames on a busy computer (26 recordings of 100, up to 9 frames of 15). The user chose to fix it here: `finish` in `video-recorder.ts` waits 0.4 s before it stops, for MP4 too (1 of 50 lost 2 frames). It resumes just before the stop, or Safari's engine makes the file twice as long: found by the final review. "Interrompi" during that wait drops the file (`export-video.ts`).
- **The test jobs run on `ubuntu-24.04`:** `ubuntu-latest` is 26.04 by now, and Playwright 1.58 does not install its Chromium there.
- **On GitHub an e2e has 60 s,** not 30: the longest took 26.
- **An old run of `main` started again does not publish,** and the build has a limit of time: from the final review.
- **Numbers:** client 1043 on the Mac, and 1040 passed + 1 skipped on GitHub.

## Review Focus

1. **Two merges a minute apart:** the older one must not finish last and put the old site back online. On `main` runs wait for each other. This cannot be tried on a branch: the final reviewer reads those lines with this case in mind.
2. **A red test on `main`:** `deploy` is skipped and the site stays as it was; it is not enough that the run is red.
3. **A forgotten `test.only`:** the run fails, it does not pass with one test.
4. **A green that tests less than it seems:** passed and skipped are compared with the expected numbers, not only the colour.
5. **A slow machine:** a build of more than 60 s does not make all e2e fail together.

---

### Task 1: Tests that take MP4 for granted

**Files:**

- Modify: `src/lib/export/video-recorder.svelte.spec.ts:171`, `src/lib/export/export-video.svelte.spec.ts` ("a microphone that goes away half way leaves nothing locked"), `src/routes/(app)/video.e2e.ts` (`choose`)

- [ ] **Step 1: See them fail.** Without committing it, make the browser refuse MP4, in `src/vitest-setup-client.ts` and in an `addInitScript` of `video.e2e.ts`:

```ts
const native = MediaRecorder.isTypeSupported.bind(MediaRecorder);
MediaRecorder.isTypeSupported = (type: string) => !type.startsWith('video/mp4') && native(type);
```

Run: `bunx vitest --run --project client src/lib/export`, then `bunx playwright test video.e2e`
Expected: 2 failed ("expected any number of assertion", "DEMUXER_ERROR_COULD_NOT_OPEN"); e2e 5 passed, 3 skipped.

- [ ] **Step 2:** The MP4 header test uses `it.skipIf(!supportedVideoFormats().includes('mp4'))` instead of `return`.
- [ ] **Step 3:** The microphone test clicks on the page first (without a click the browser holds the sound back, and a WebM that waits for it stays empty: this is why it fails), lasts 2 s (`setAnimationDurationSec(2)`) and loses the microphone when `progress > 0.7` (`vi.waitFor` with `timeout: 6000`); the file opens and lasts more than 1.5 s.
- [ ] **Step 4:** `choose(page, format)`: with no menu on the page the only format is WebM, so it skips for `'mp4'` and goes on for `'webm'`.
- [ ] **Step 5:** Same commands → client: no failure, 1 skipped; e2e: 6 passed, 2 skipped. Remove the block of Step 1, run them again → nothing skipped.
- [ ] **Step 6: Commit** `test: the video tests hold in a browser without MP4`

### Task 2: The workflow, tried on a branch

**Files:**

- Modify: `playwright.config.ts`, `.github/workflows/deploy.yml`

- [ ] **Step 1: `playwright.config.ts`,** with `const CI = !!process.env.CI`: `retries: CI ? 2 : 0`, `forbidOnly: CI`, `reporter: CI ? [['github'], ['list']] : 'list'`, `webServer.timeout: 180_000`.
- [ ] **Step 2: `deploy.yml`.** `build_site` and `deploy` keep their steps, with `checkout@v7` and `bun install --frozen-lockfile`. New:

```yaml
name: Test and deploy

on:
  push:
    branches: ['**'] # only main is published: see deploy

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  # On a branch a new push replaces the run before it. On main they wait for each other:
  # an older run that ends last would put the old site back.
  cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}

jobs:
  unit:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: oven-sh/setup-bun@v2
      - run: bun install --frozen-lockfile
      - run: bun run check
      - run: bunx vitest --run --project server
      - run: bunx playwright install --with-deps chromium
      - run: bunx vitest --run --project client

  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      fail-fast: false
      matrix:
        part: [1, 2, 3]
    steps:
      - uses: actions/checkout@v7
      - uses: oven-sh/setup-bun@v2
      - run: bun install --frozen-lockfile
      - run: bunx playwright install --with-deps chromium
      - run: bunx playwright test --shard=${{ matrix.part }}/3

  deploy:
    if: github.ref == 'refs/heads/main' # and, as always, only if all of these passed
    needs: [unit, e2e, build_site]
```

- [ ] **Step 3: Commit** `ci: run the tests before publishing`
- [ ] **Step 4: Measure.** A temporary commit, `ci: measure on Linux (temporary)`: `repeat: [1, 2, 3, 4, 5]` in the matrix of both jobs, `--retries=0` for the e2e, a last step that writes as `::notice::` whether Chromium there records MP4. Push `feat/ci-test`.
- [ ] **Step 5: Read** `actions/runs?branch=feat/ci-test`, then its `/jobs?per_page=100`, then `check-runs/<id>/annotations` of the failed jobs and of one e2e job per part. Write in the ledger: time of each job, failures by test and how many times out of 5, passed and skipped. `deploy` must be "skipped".
      Expected without MP4: client 1038 passed and 1 skipped of 1039 (two tests exist once per format); e2e 115 passed, 2 skipped. With MP4: 1041 and 117.

### Task 3: Green on Linux

Only if Task 2 finds failures. One at a time, with superpowers:systematic-debugging.

- [ ] **Step 1: Sort** each failure:

| Kind                                             | What to do                                                                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The app is wrong on Linux                        | Stop, tell the user                                                                                                                                          |
| The test depends on the Mac (pixels, font, keys) | Fix the test, within the constraint on tolerances                                                                                                            |
| Too slow, always or sometimes                    | First more time (`timeout` only on GitHub), then fewer workers. For the frames of the video (50 of 60 at 1080 × 1920) see how many arrive before touching 50 |
| Real time, and still not 5 out of 5              | Decision 2: tag `@realtime`, a job of its own with `continue-on-error: true`, out of `needs` of `deploy`                                                     |

- [ ] **Step 2:** Push again with the five repetitions, until a whole run is 5 out of 5 with no retry. After the third push without progress on the same test, stop and tell the user what is known.
- [ ] **Step 3: Commit** each fix apart, `test: …`, with the cause in the message.

### Task 4: The gate holds

- [ ] **Step 1:** Remove the temporary commit's changes. In a new temporary commit add a server test that fails, and a job `would_deploy` with the same `needs` as `deploy` and no `if`. Push.
      Expected: `unit` red, its annotation names the test, `would_deploy` "skipped".
- [ ] **Step 2:** Same with a `test.only` in an e2e file → `e2e` red, `would_deploy` "skipped".
- [ ] **Step 3:** Take both out. `git diff main -- .github playwright.config.ts` shows only what Task 2 describes.

### Task 5: Documents

**Files:**

- Modify: `README.md`, `.planning/codebase/TESTING.md`, `.planning/codebase/CONCERNS.md`, `.planning/codebase/INTEGRATIONS.md`

- [ ] **Step 1: `README.md`:** "Ogni push, su qualunque branch, fa girare i test su GitHub. Da `main`, se passano, il sito va online su GitHub Pages (`.github/workflows/`); se uno fallisce, resta online la versione di prima."
- [ ] **Step 2: `TESTING.md`:** a section "On GitHub": what runs, the numbers expected there, passed and skipped, retries, how to read a failure without login (annotations), "Re-run failed jobs". Line 45: the sentence on "the microphone survives Stop" goes, it was false: corrected in A4, 48 out of 48 under load.
- [ ] **Step 3: `INTEGRATIONS.md`:** "It runs no tests" becomes what the workflow does.
- [ ] **Step 4: `CONCERNS.md`:** "Publishing runs no tests" goes. New lines: the WebM file without content (decision 6); the e2e do not try the address the site has online (decision 7); MP4 not tested on GitHub, if so; every fresh build downloads two inlang plugins from a CDN at `@latest` (`project.inlang/settings.json`), so a bad day there blocks publishing.
- [ ] **Step 5: Commit** `docs: the tests run before publishing`

### Task 6: Gate and delivery

- [ ] **Step 1:** Locally: `bun run check` 0 errors, 508 server, 1041 client, `bunx vite build`, 117 e2e. No new lint error in the files touched.
- [ ] **Step 2:** Final whole-branch review by one fresh reviewer (opus), then one pass of fixes.
- [ ] **Step 3:** Push. The run on GitHub is green with the expected numbers; note its real time for the PR text.
- [ ] **Step 4:** Give the user the link and the PR text in Italian. After "fatto, controlla e pulisci": on the run of `main` `deploy` starts after the tests, the site answers with the new build, then clean up.
