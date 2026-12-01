import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: ["src/**/*.test.ts?(x)"],
		// See `packages/mantle/vitest.config.ts` and docs/testing.md § Determinism.
		clearMocks: true,
		restoreMocks: true,
		unstubEnvs: true,
		unstubGlobals: true,
		env: {
			TZ: "UTC",
		},
	},
});
