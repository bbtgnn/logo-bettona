import { defineConfig } from '@playwright/test';

const CI = !!process.env.CI;

export default defineConfig({
	// The build alone takes over half a minute on GitHub: the default minute is too close.
	webServer: { command: 'npm run build && npm run preview', port: 4173, timeout: 180_000 },
	// On GitHub a test that fails by chance must not stop a publication: it is listed as flaky.
	retries: CI ? 2 : 0,
	forbidOnly: CI,
	// The longest test, a whole video, takes up to 26 s there.
	timeout: CI ? 60_000 : 30_000,
	// `github` writes the failures where they can be read without logging in.
	reporter: CI ? [['github'], ['list']] : 'list',
	// Scoped to src/ so nested git worktrees (.claude/worktrees, .worktrees), which carry
	// their own copies of every *.e2e.ts, are not collected. A testIgnore glob would not
	// work here: it matches absolute paths and would ignore every test when this
	// checkout itself lives inside .claude/worktrees.
	testDir: 'src',
	testMatch: '**/*.e2e.{ts,js}'
});
