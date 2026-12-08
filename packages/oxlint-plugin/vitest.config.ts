import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: ["src/**/*.test.ts"],
		// Why `isolate: false`: `vitest doctor` measured the run 31% faster when the files share a
		// worker. The setup file resets the modules before each file, so no module state leaks.
		isolate: false,
		setupFiles: ["./vitest.setup.ts"],
		// See `packages/mantle/vitest.config.ts`: an un-torn-down spy leaks into every later
		// test in the file, so restoring centrally means no test depends on an inline `mockRestore()`.
		// docs/testing.md § Determinism documents this as repo-wide.
		clearMocks: true,
		restoreMocks: true,
		unstubEnvs: true,
		unstubGlobals: true,
		// The timezone pin lives here rather than in the `test` script so it survives a
		// single-file run and an editor-driven run, per docs/testing.md § Determinism.
		env: {
			TZ: "UTC",
		},
	},
});
