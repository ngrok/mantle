import { defineConfig } from "tsdown";

export default defineConfig({
	dts: true,
	clean: true,
	deps: {
		neverBundle: ["oxlint", "@tailwindcss/node"],
	},
	minify: false,
	sourcemap: true,
	target: "ES2025",
	tsconfig: "tsconfig.json",
	fixedExtension: false,
	format: "esm",
	entry: {
		index: "./src/index.ts",
		// Why a second entry: the rule starts this file as a worker thread by its URL.
		"tailwind-worker": "./src/tailwind-worker.ts",
	},
});
