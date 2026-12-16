import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: { command: 'npm run build && npm run preview', port: 4173 },
	// Scoped to src/ so nested git worktrees (.claude/worktrees, .worktrees), which carry
	// their own copies of every *.e2e.ts, are not collected. A testIgnore glob would not
	// work here: it matches absolute paths and would ignore every test when this
	// checkout itself lives inside .claude/worktrees.
	testDir: 'src',
	testMatch: '**/*.e2e.{ts,js}'
});
