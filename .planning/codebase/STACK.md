# Stack

**Analysis date:** 2026-12-28. Versions as installed; `package.json` and `bun.lock` decide.

| What            | With                                                                               |
| --------------- | ---------------------------------------------------------------------------------- |
| Language        | TypeScript 5.9, strict                                                             |
| Interface       | Svelte 5.55, runes everywhere                                                      |
| App             | SvelteKit 2.55, `adapter-static`: no server, `ssr = false`, `404.html` as fallback |
| Build           | Vite 7.3                                                                           |
| Packages        | Bun                                                                                |
| Geometry        | paper.js 0.12, the only runtime dependency                                         |
| Style           | Tailwind CSS 4, theme in `src/routes/layout.css`, font JetBrains Mono              |
| Interface parts | shadcn-svelte (copied in `src/lib/shadcn/`) on bits-ui, icons from phosphor-svelte |
| Languages       | Paraglide JS 2 (inlang), from `messages/*.json`                                    |
| Tests           | Vitest 4 (Node and Chromium), Playwright 1.58                                      |

Everything but paper.js is a development dependency: the build bundles what the page needs.

## Commands

| Command             | Does                                                                         |
| ------------------- | ---------------------------------------------------------------------------- |
| `bun run dev`       | the app, with live reload                                                    |
| `bun run build`     | the site in `build/`                                                         |
| `bun run preview`   | serves the last build on port 4173 (from `.svelte-kit/output`, not `build/`) |
| `bun run check`     | compiles the texts, then checks the types                                    |
| `bun run test:unit` | vitest, watching; `--run` for once                                           |
| `bun run test:e2e`  | Playwright, on the built app                                                 |
| `bun run lint`      | Prettier and ESLint                                                          |
| `bun run format`    | Prettier, on **every** file                                                  |

`src/lib/paraglide/` is generated at install, build and check. If texts look missing in the editor, run `bun run paraglide`.

## Configuration

- `svelte.config.js`: static adapter, runes, `BASE_PATH` for the address under GitHub Pages.
- `vite.config.ts`: plugins, the two vitest projects, and the folders of other git worktrees left out of file watching.
- `playwright.config.ts`: builds, serves on 4173, looks for tests in `src/` only.
- `project.inlang/settings.json`: English is the base language.
- `eslint.config.js`, `.prettierrc`, `components.json` (shadcn-svelte), `.mcp.json` (Svelte documentation for coding assistants).
