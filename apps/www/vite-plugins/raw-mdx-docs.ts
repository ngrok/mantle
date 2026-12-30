import { readFileSync } from "node:fs";
import path from "node:path";
import { globSync } from "tinyglobby";
import { normalizePath, type Plugin } from "vite";
import { fillDosAndDonts, mantleSourceDir } from "./mdx-dos-and-donts.ts";
import { fillGeneratedCode } from "./mdx-generated-code.ts";
import { fillPropsTables } from "./props-tables.ts";

/**
 * Vite plugin that bundles raw MDX source files as a virtual module.
 * This makes raw markdown content available at runtime without filesystem access.
 * The server image does not hold the MDX source files.
 */
function rawMdxDocs(docsDir: string): Plugin {
	const virtualModuleId = "virtual:raw-mdx-docs";
	const resolvedId = "\0" + virtualModuleId;

	return {
		name: "raw-mdx-docs",
		resolveId(id) {
			if (id === virtualModuleId) {
				return resolvedId;
			}
			return null;
		},
		async load(id) {
			if (id !== resolvedId) {
				return;
			}

			const files = globSync("**/*.mdx", { cwd: docsDir });
			const entries: Record<string, string> = {};

			for (const file of files) {
				// Why fill here too: `.md`, `llms-full.txt`, and the `Accept: text/markdown`
				// twin all read this module, and a reader of those has no other way to
				// get the script or the rules.
				const content = await fillPropsTables(
					fillDosAndDonts(
						await fillGeneratedCode(readFileSync(path.join(docsDir, file), "utf-8")),
						file.replace(/\.mdx$/, ""),
					),
				);
				// Use the same key format as docModules ("../docs/...")
				entries[`../docs/${file}`] = content;
			}

			return `export default ${JSON.stringify(entries)};`;
		},
		hotUpdate({ file }) {
			// Why the mantle source: its `@do` and `@dont` tags and its props types fill the pages.
			// Why normalize: Vite reports `file` with `/` on every OS.
			const isDoc = file.startsWith(normalizePath(docsDir)) && file.endsWith(".mdx");
			const isMantleSource =
				file.startsWith(normalizePath(mantleSourceDir)) && /\.tsx?$/.test(file);
			if (!(isDoc || isMantleSource)) {
				return;
			}
			// Only the SSR graph imports the virtual module (docs.ts is loader and
			// server code). Bust it quietly: the next request re-imports it fresh.
			// Returning it as a client update would drag modules with no accepting
			// boundary into the update and demote the edit to a full page reload.
			if (this.environment.name !== "ssr") {
				return;
			}
			const moduleGraph = this.environment.moduleGraph;
			const mod = moduleGraph.getModuleById(resolvedId);
			if (mod) {
				moduleGraph.invalidateModule(mod);
			}
		},
	};
}

export { rawMdxDocs };
