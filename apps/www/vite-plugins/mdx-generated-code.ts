import path from "node:path";
import { format } from "oxfmt";
import { normalizePath, type Plugin } from "vite";
import { fillDosAndDonts, mantleSourceDir } from "./mdx-dos-and-donts.ts";
import { fillPropsTables, mantleSourceHash, resetPropsData } from "./props-tables.ts";

/** Returns the raw script string that one marker inlines. */
type GeneratedCodeSource = () => Promise<string>;

/**
 * The scripts a docs page can inline by name. Each key is the function a
 * marker names. Each value runs that export from the built `@ngrok/mantle`
 * package, so the docs show the string a consumer gets from npm.
 */
const defaultGeneratedCodeSources: Record<string, GeneratedCodeSource> = {
	preventWrongThemeFlashScriptContent: async () => {
		const { preventWrongThemeFlashScriptContent } = await import("@ngrok/mantle/theme");
		return preventWrongThemeFlashScriptContent();
	},
};

/**
 * One marker line: optional indentation, a `//` comment, the tag, and a
 * bare call such as `preventWrongThemeFlashScriptContent()`.
 */
const markerPattern = /^([ \t]*)\/\/ @mantle-generated ([A-Za-z_$][\w$]*)\(\)[ \t]*$/;

const markerTag = "@mantle-generated";

/**
 * Formats a generated script for a docs code fence. The generators return
 * one minified line, which no reader can follow and which forces a
 * horizontal scroll in the code block.
 */
async function formatGeneratedCode(code: string): Promise<string> {
	const result = await format("generated.js", code, {
		printWidth: 100,
		tabWidth: 2,
		useTabs: true,
	});
	if (result.errors.length > 0) {
		const messages = result.errors.map((error) => error.message).join("\n");
		throw new Error(`oxfmt could not format the generated code:\n${messages}`);
	}
	return result.code.trimEnd();
}

/** Prefixes every non-empty line of `code` with `indent`. */
function indentLines(code: string, indent: string): string {
	return code
		.split("\n")
		.map((line) => (line.length === 0 ? line : `${indent}${line}`))
		.join("\n");
}

/**
 * Replaces every `// @mantle-generated <name>()` line in an MDX source with
 * the formatted output of that generator, indented like the marker.
 *
 * When the source has no marker, it returns the source unchanged. When a
 * marker names a generator the map does not have, it throws, so a typo
 * fails the build instead of shipping the marker.
 *
 * @example
 * ```ts
 * await fillGeneratedCode("<script>\n\t// @mantle-generated preventWrongThemeFlashScriptContent()\n</script>");
 * // "<script>\n\t(function O(e) {\n\t\t…\n\t})({ … });\n</script>"
 * ```
 */
export async function fillGeneratedCode(
	source: string,
	sources: Record<string, GeneratedCodeSource> = defaultGeneratedCodeSources,
): Promise<string> {
	if (!source.includes(markerTag)) {
		return source;
	}

	const lines = await Promise.all(
		source.split("\n").map(async (line) => {
			const match = markerPattern.exec(line);
			if (match == null) {
				return line;
			}
			const indent = match[1] ?? "";
			const name = match[2] ?? "";
			// Why hasOwn: a bracket lookup reads inherited members, so a marker such as
			// `toString()` would call `Object.prototype.toString` instead of failing.
			const generate = Object.hasOwn(sources, name) ? sources[name] : undefined;
			if (generate == null) {
				const known = Object.keys(sources).join(", ");
				throw new Error(
					`Unknown ${markerTag} source "${name}()". Known sources: ${known}. Line: ${line.trim()}`,
				);
			}
			return indentLines(await formatGeneratedCode(await generate()), indent);
		}),
	);

	return lines.join("\n");
}

/** Whether a file that Vite reports, with `/` on every OS, is mantle TypeScript source. */
const isMantleSource = (file: string) =>
	file.startsWith(normalizePath(mantleSourceDir)) && /\.tsx?$/.test(file);
/**
 * Vite plugin that fills `@mantle-generated` markers, the `<DosAndDonts />`
 * line, and the `<PropsTable />` markers in the docs MDX before
 * `@mdx-js/rollup` parses the file. The rehype highlighter then sees the
 * script, not the marker, so the fence renders highlighted and the copy
 * button copies the script.
 *
 * @example
 * ```ts
 * // in vite.config.ts, before `rawMdxDocs`:
 * mdxGeneratedCode(path.resolve(import.meta.dirname, "app/docs"))
 * ```
 */
export function mdxGeneratedCode(docsDir: string): Plugin {
	// Why normalize: Vite module IDs use `/` on every OS, and the slug must too.
	const root = normalizePath(docsDir);
	/** The pages with a props table, which a mantle source edit must rebuild. */
	const tablePages = new Set<string>();
	let sourceHash: string | undefined;
	return {
		name: "mdx-generated-code",
		// Why pre: `@mdx-js/rollup` compiles the fence into pre-rendered HTML in
		// its own transform, so the marker must be gone before that runs.
		enforce: "pre",
		async transform(code, id) {
			if (!(id.startsWith(`${root}/`) && id.endsWith(".mdx"))) {
				return;
			}
			const slug = path.posix.relative(root, id).replace(/\.mdx$/, "");
			// Why watch: a `@do` or `@dont` edit in the mantle source must refresh the page in dev.
			const filled = await fillPropsTables(
				fillDosAndDonts(await fillGeneratedCode(code), slug, {
					onRead: (filePath) => this.addWatchFile(filePath),
				}),
			);
			if (code.includes("<PropsTable")) {
				tablePages.add(id);
			} else {
				tablePages.delete(id);
			}
			if (filled === code) {
				return;
			}
			return { code: filled, map: null };
		},
		configureServer(server) {
			// Why: a type-only file, such as `types/as-child.ts`, is in no module graph, and its props still fill the tables.
			server.watcher.add(mantleSourceDir);
		},
		// Why here and not only in `hotUpdate`: Vitest turns HMR off, and a watch run must still read the edit.
		watchChange(file) {
			if (isMantleSource(normalizePath(file))) {
				resetPropsData();
				sourceHash = undefined;
			}
		},
		hotUpdate({ file, modules }) {
			if (!isMantleSource(file)) {
				return;
			}
			const pages = [...tablePages].flatMap((id) => {
				const page = this.environment.moduleGraph.getModuleById(id);
				return page == null ? [] : [page];
			});
			for (const page of pages) {
				this.environment.moduleGraph.invalidateModule(page);
			}
			return [...modules, ...pages];
		},
		configureVitest(context) {
			// Why: the cache keys a page by its own source, and its props tables come from the mantle source.
			// Why lazy: a watch run must see a mantle edit, so `hotUpdate` clears the hash.
			context.defineCacheKeyGenerator(({ id }) => {
				if (!id.endsWith(".mdx")) {
					return;
				}
				sourceHash ??= mantleSourceHash();
				return sourceHash;
			});
		},
	};
}
