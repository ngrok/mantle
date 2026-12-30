/**
 * A rolldown and Vite plugin that precompiles the regexes of each code block
 * grammar. It replaces `src/components/code-block/precompiled-regexes.ts` with
 * one lazy chunk for each grammar: a table of the JavaScript regex that each
 * Oniguruma pattern translates to. The highlight worker then builds each regex
 * from the table, and skips most of the translation, which was about 40% of
 * the time to color the first lines of a TypeScript block.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import type { LanguageRegistration } from "@shikijs/core";

/** The source module that the plugin replaces. */
const PRECOMPILED_REGEXES_RE =
	/[\\/]src[\\/]components[\\/]code-block[\\/]precompiled-regexes\.ts$/;

/** The import specifier of one grammar's table. */
const TABLE_PREFIX = "virtual:mantle-grammar-regexes/";

/** Each loader of `grammars.ts`: the grammar ID and its Shiki module. */
const GRAMMAR_LOADER_RE = /(\w+): \(\) => import\("(@shikijs\/langs\/[\w-]+)"\)/g;

const codeBlockDir = path.join(import.meta.dirname, "../src/components/code-block");

/**
 * Resolves a grammar module from mantle's own dependencies. Why not a bare `import()`: an app's Vite config
 * bundles this file into its own directory, which does not depend on `@shikijs/langs`.
 */
const resolveFromMantle = createRequire(path.join(import.meta.dirname, "../package.json")).resolve;

/**
 * The Shiki module of each grammar that `grammars.ts` loads. Why read the source
 * text: a runtime import of `grammars.ts` would also import its relative imports,
 * which Node does not resolve from `.js` to `.ts`.
 */
export function readGrammarModules(): Map<string, string> {
	const source = readFileSync(path.join(codeBlockDir, "grammars.ts"), "utf8");
	const modules = new Map<string, string>();
	for (const [, grammar, module] of source.matchAll(GRAMMAR_LOADER_RE)) {
		if (grammar !== undefined && module !== undefined) {
			modules.set(grammar, module);
		}
	}
	if (modules.size === 0) {
		throw new Error("precompile-grammar-regexes: found no grammar loader in grammars.ts.");
	}
	return modules;
}

type PrecompileRegexes = (registrations: readonly LanguageRegistration[]) => string;

/** Whether `module` exports a `precompileRegexes` function. */
const hasPrecompileRegexes = (
	module: unknown,
): module is { precompileRegexes: PrecompileRegexes } =>
	typeof module === "object" &&
	module != null &&
	"precompileRegexes" in module &&
	typeof module.precompileRegexes === "function";

/** Whether `module` has a default export that is a list of grammars. */
const hasRegistrations = (module: unknown): module is { default: LanguageRegistration[] } =>
	typeof module === "object" &&
	module != null &&
	"default" in module &&
	Array.isArray(module.default) &&
	module.default.every(
		(grammar: unknown) =>
			typeof grammar === "object" &&
			grammar != null &&
			"scopeName" in grammar &&
			typeof grammar.scopeName === "string",
	);

const loadPrecompileRegexes = async (): Promise<PrecompileRegexes> => {
	// Why a runtime import: the node tsconfig must not include `src` modules (see `scripts/fold-cx.ts`).
	const module: unknown = await import(
		pathToFileURL(path.join(codeBlockDir, "grammar-regexes.ts")).href
	);
	if (!hasPrecompileRegexes(module)) {
		throw new Error("precompile-grammar-regexes: grammar-regexes.ts exports no precompileRegexes.");
	}
	return module.precompileRegexes;
};

export const precompileGrammarRegexesPlugin = () => {
	const modules = readGrammarModules();
	let precompile: Promise<PrecompileRegexes> | undefined;
	return {
		name: "precompile-grammar-regexes",
		resolveId: {
			filter: { id: /^virtual:mantle-grammar-regexes\// },
			handler: (id: string) => `\0${id}`,
		},
		load: {
			filter: { id: [PRECOMPILED_REGEXES_RE, /^\0virtual:mantle-grammar-regexes\//] },
			handler: async (id: string) => {
				if (PRECOMPILED_REGEXES_RE.test(id)) {
					const loaders = [...modules.keys()]
						.map((grammar) => `${grammar}: () => import("${TABLE_PREFIX}${grammar}")`)
						.join(",\n\t");
					return [
						`const loaders = {\n\t${loaders},\n};`,
						"export async function loadPrecompiledRegexes(grammar) {",
						"\treturn (await loaders[grammar]()).default;",
						"}",
					].join("\n");
				}
				const grammar = id.slice(`\0${TABLE_PREFIX}`.length);
				const module = modules.get(grammar);
				if (module == null) {
					throw new Error(`precompile-grammar-regexes: no grammar "${grammar}".`);
				}
				precompile ??= loadPrecompileRegexes();
				const grammarModule: unknown = await import(pathToFileURL(resolveFromMantle(module)).href);
				if (!hasRegistrations(grammarModule)) {
					throw new Error(`precompile-grammar-regexes: "${grammar}" has no default grammar list.`);
				}
				const registrations = grammarModule.default;
				return `export default ${JSON.stringify((await precompile)(registrations))};`;
			},
		},
	};
};
