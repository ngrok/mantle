import { defineConfig } from "tsdown";

// Why only the root entry: `scripts/generate.ts` writes the icon modules, which import this one.
export default defineConfig({
	dts: true,
	clean: true,
	minify: false,
	sourcemap: false,
	target: "ES2025",
	tsconfig: "tsconfig.json",
	fixedExtension: false,
	format: "esm",
	entry: {
		index: "./src/index.ts",
	},
});
