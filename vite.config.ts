import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { sveltekit } from '@sveltejs/kit/vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit(),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			strategy: ['custom-safeLocalStorage', 'preferredLanguage', 'baseLocale']
		})
	],
	server: {
		watch: {
			// Git worktrees (Claude jobs, manual `.worktrees`) live inside the project root
			// and each carries its own svelte.config.js / tsconfig.json / messages/*.json.
			// SvelteKit restarts the dev server on ANY changed `svelte.config.js` under the
			// watched root, so activity in a worktree restarted the main dev server: the
			// open tab lost its server and route navigation failed with "500 Internal Error".
			ignored: ['**/.claude/**', '**/.worktrees/**']
		}
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**', 'src/lib/state/animation.svelte.spec.ts'],
					// Each browser test file starts from empty localStorage (see the file).
					setupFiles: ['./src/vitest-setup-client.ts']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: [
						'src/**/*.test.{js,ts}',
						'src/**/!(*.svelte).spec.{js,ts}',
						'src/lib/state/animation.svelte.spec.ts'
					]
				}
			}
		]
	}
});
