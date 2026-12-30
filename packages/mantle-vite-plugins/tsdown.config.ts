import { defineConfig } from "tsdown";

export default defineConfig({
	dts: true,
	clean: true,
	deps: {
		neverBundle: [
			"@ngrok/mantle",
			"@ngrok/mantle-server-syntax-highlighter",
			"magic-string",
			"oxc-parser",
			"vite",
		],
	},
	minify: false,
	sourcemap: true,
	target: "ES2025",
	tsconfig: "tsconfig.json",
	fixedExtension: false,
	format: "esm",
	entry: {
		index: "./src/index.ts",
		// Why its own entry: a markdown renderer runs on the server at request time and must not load the
		// build-time plugins' dependencies.
		audience: "./src/mantle-audience-remark-plugin.ts",
	},
});
